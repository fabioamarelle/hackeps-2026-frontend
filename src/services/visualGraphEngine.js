/**
 * Unity / Unreal-style Visual Scripting Graph Engine
 *
 * Flow model:
 * Nodes have explicit Execution Out ports:
 * - standard nodes: 'out'
 * - 'for' loop node: 'body' (each item iteration) and 'completed' (when loop finishes)
 * - 'branch' (if) node: 'true' (condition met) and 'false' (condition not met)
 *
 * Connections:
 * Array of { id, fromNode, fromPort, toNode, toPort }
 *
 * Evaluation:
 * Traverses from Start/Input node through connected execution ports,
 * accurately handling integer loop ranges (e.g., iterations = 54 -> loops 54 times)
 * and collections (e.g., [1, 2, 3]), and returns the final value emitted by the Output node.
 */

export function executeGraph(nodes, connections, initialInput = [1, 2, 3]) {
  if (!nodes || !nodes.length) {
    return {
      success: false,
      error: 'Graph has no nodes.',
      executionTrace: [],
      finalVariables: {},
    }
  }

  // Memory environment - support both single array input and multi-variable object input (e.g. { nums: [2, 7, 11, 15], target: 9 })
  const isInputObject = initialInput && typeof initialInput === 'object' && !Array.isArray(initialInput)
  const itemsVal = isInputObject ? (initialInput.items || initialInput.nums || initialInput.list || initialInput.arr || Object.values(initialInput)[0]) : initialInput

  const env = {
    input: initialInput,
    items: itemsVal,
    list: itemsVal,
    arr: itemsVal,
    nums: isInputObject && initialInput.nums !== undefined ? initialInput.nums : itemsVal,
    output: null,
  }

  if (isInputObject) {
    Object.assign(env, initialInput)
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  // Helper safe evaluator
  function evalExpr(expr, state) {
    if (expr === undefined || expr === null || expr === '') return null
    const str = String(expr).trim()

    // Fast path: direct numeric literal
    if (!isNaN(Number(str))) return Number(str)

    // Fast path: direct variable lookup
    if (str in state) return state[str]

    try {
      const keys = Object.keys(state)
      const values = Object.values(state)
      // eslint-disable-next-line no-new-func
      const fn = new Function(...keys, `return (${str});`)
      return fn(...values)
    } catch {
      return str
    }
  }

  // Find start node
  const startNode = nodes.find((n) => n.isStart || n.type === 'start') || nodes[0]

  // Track connection lookups: fromNode + fromPort -> target node ID
  function getNextNodeId(fromNodeId, portName = 'out') {
    const conn = connections.find(
      (c) => c.fromNode === fromNodeId && (c.fromPort === portName || (!c.fromPort && portName === 'out'))
    )
    return conn ? conn.toNode : null
  }

  const executionTrace = []
  let steps = 0
  const maxSteps = 500
  let currentNodeId = startNode.id

  // Loop execution stack: tracks active loops { nodeId, index, total, collection, iterVar }
  const loopStack = []

  while (currentNodeId && steps < maxSteps) {
    steps++
    const node = nodeMap.get(currentNodeId)
    if (!node) break

    let stepLog = ''
    let nextNodeId = null

    switch (node.type) {
      case 'start': {
        // If start node has custom user-defined start variables, initialize them
        if (Array.isArray(node.startVars)) {
          for (const sv of node.startVars) {
            if (sv.name && sv.name.trim()) {
              const val = evalExpr(sv.value ?? '0', env)
              env[sv.name.trim()] = val
            }
          }
        }
        stepLog = 'Start execution'
        nextNodeId = getNextNodeId(node.id, 'out')
        break
      }

      case 'variable': {
        const varName = node.varName || 'count'
        const val = evalExpr(node.initialValue ?? node.expression ?? '0', env)
        env[varName] = val
        stepLog = `Set ${varName} = ${JSON.stringify(val)}`
        nextNodeId = getNextNodeId(node.id, 'out')
        break
      }

      case 'loop': {
        const rawTarget = evalExpr(node.collection || 'items', env)
        const iterVar = node.iteratorVar || 'item'

        let itemsArray = []
        if (typeof rawTarget === 'number') {
          // Unity/Leetcode style: for i in 54 -> range 0..54
          const count = Math.min(Math.max(0, Math.floor(rawTarget)), 500)
          itemsArray = Array.from({ length: count }, (_, i) => i)
        } else if (Array.isArray(rawTarget)) {
          itemsArray = rawTarget
        } else if (rawTarget && typeof rawTarget === 'object' && Array.isArray(rawTarget.items)) {
          itemsArray = rawTarget.items
        }

        // Check if this loop is already on top of stack
        let topLoop = loopStack.length > 0 ? loopStack[loopStack.length - 1] : null
        if (!topLoop || topLoop.nodeId !== node.id) {
          // Initialize loop frame
          topLoop = {
            nodeId: node.id,
            index: 0,
            items: itemsArray,
            iterVar,
          }
          loopStack.push(topLoop)
        }

        if (topLoop.index < topLoop.items.length) {
          env[topLoop.iterVar] = topLoop.items[topLoop.index]
          stepLog = `Loop iteration ${topLoop.index + 1}/${topLoop.items.length}: ${topLoop.iterVar} = ${JSON.stringify(env[topLoop.iterVar])}`
          topLoop.index++
          // Route through 'body' port
          nextNodeId = getNextNodeId(node.id, 'body')
        } else {
          // Loop complete: pop frame and route through 'completed' port
          loopStack.pop()
          stepLog = `Loop completed (${topLoop.items.length} iterations)`
          nextNodeId = getNextNodeId(node.id, 'completed')
        }
        break
      }

      case 'condition': {
        const result = Boolean(evalExpr(node.condition || 'true', env))
        stepLog = `Branch [${node.condition || 'true'}] -> ${result ? 'TRUE' : 'FALSE'}`
        // Route through 'true' or 'false' port
        nextNodeId = getNextNodeId(node.id, result ? 'true' : 'false')
        break
      }

      case 'operation': {
        const target = node.targetVar || 'count'
        const op = node.op || '+='
        const operand = evalExpr(node.expression ?? '1', env)

        if (op === '+=') env[target] = (Number(env[target]) || 0) + (Number(operand) || 0)
        else if (op === '-=') env[target] = (Number(env[target]) || 0) - (Number(operand) || 0)
        else if (op === '*=') env[target] = (Number(env[target]) || 0) * (Number(operand) || 0)
        else if (op === '=') env[target] = operand

        stepLog = `${target} ${op} ${operand} -> ${env[target]}`
        nextNodeId = getNextNodeId(node.id, 'out')
        break
      }

      case 'output': {
        const outVal = evalExpr(node.expression || 'count', env)
        env.output = outVal
        stepLog = `Output [${node.expression || 'count'}] = ${JSON.stringify(outVal)}`
        currentNodeId = null
        break
      }

      default: {
        stepLog = `Visited ${node.id}`
        nextNodeId = getNextNodeId(node.id, 'out')
      }
    }

    executionTrace.push({
      step: steps,
      nodeId: node.id,
      nodeType: node.type,
      log: stepLog,
      state: { ...env },
    })

    if (!currentNodeId) break

    // If a node in a loop body has no outgoing next, loop back to the loop header
    if (!nextNodeId && loopStack.length > 0) {
      nextNodeId = loopStack[loopStack.length - 1].nodeId
    }

    currentNodeId = nextNodeId
  }

  if (steps >= maxSteps) {
    return {
      success: false,
      error: 'Infinite loop detected (exceeded 500 execution steps).',
      executionTrace,
      finalVariables: env,
    }
  }

  const hasOutput = env.output !== undefined && env.output !== null

  return {
    success: hasOutput,
    result: env.output,
    executionTrace,
    finalVariables: env,
  }
}

/**
 * Runs the graph against test cases
 */
export function runTestSuite(nodes, connections, testCases = []) {
  if (!testCases || !testCases.length) {
    const exec = executeGraph(nodes, connections, [1, 2, 3])
    return {
      allPassed: exec.success,
      results: [{ input: [1, 2, 3], expected: 'N/A', actual: exec.result, passed: exec.success, executionTrace: exec.executionTrace, finalVariables: exec.finalVariables }],
      summary: exec.success ? `Program returned: ${JSON.stringify(exec.result)}` : (exec.error || 'Output was null. Connect to an Output node.'),
      latestTrace: exec.executionTrace,
      finalVariables: exec.finalVariables,
    }
  }

  const results = []
  let allPassed = true
  let firstErrorMessage = ''
  let firstFailTrace = null
  let firstFailVars = null
  let firstTrace = null
  let firstVars = null

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i]
    // If tc.input is an object with multiple keys or not just "items", pass the entire input object
    const inputVal = (tc.input && typeof tc.input === 'object' && !Array.isArray(tc.input) && Object.keys(tc.input).length > 1)
      ? tc.input
      : (tc.input?.items ?? tc.input)
    const expected = tc.expected_output ?? tc.expected

    const exec = executeGraph(nodes, connections, inputVal)
    if (i === 0) {
      firstTrace = exec.executionTrace
      firstVars = exec.finalVariables
    }

    if (!exec.success && exec.error) {
      allPassed = false
      if (!firstErrorMessage) {
        firstErrorMessage = exec.error
        firstFailTrace = exec.executionTrace
        firstFailVars = exec.finalVariables
      }
      results.push({
        input: inputVal,
        expected,
        actual: null,
        error: exec.error,
        passed: false,
        executionTrace: exec.executionTrace,
        finalVariables: exec.finalVariables,
      })
      continue
    }

    const passed = JSON.stringify(exec.result) === JSON.stringify(expected)
    if (!passed) {
      allPassed = false
      if (!firstErrorMessage) {
        firstErrorMessage = `Test #${i + 1} failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(exec.result)}`
        firstFailTrace = exec.executionTrace
        firstFailVars = exec.finalVariables
      }
    }

    results.push({
      input: inputVal,
      expected,
      actual: exec.result,
      passed,
      executionTrace: exec.executionTrace,
      finalVariables: exec.finalVariables,
    })
  }

  // If a test failed, default debugger trace to the failing test case so student sees why it failed
  // Otherwise use first test case (Test #1)
  const defaultTrace = firstFailTrace || firstTrace || []
  const defaultVars = firstFailVars || firstVars || {}

  return {
    allPassed,
    results,
    summary: allPassed
      ? `All ${testCases.length} test cases passed!`
      : firstErrorMessage || 'Some test cases failed.',
    latestTrace: defaultTrace,
    finalVariables: defaultVars,
  }
}
