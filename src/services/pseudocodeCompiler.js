/**
 * Visual Pseudocode Graph Compiler & State Machine
 *
 * Each block has:
 * - id: unique string
 * - type: 'variable' | 'loop' | 'condition' | 'operation' | 'output' | 'input'
 * - label: concise title
 * - code: real pseudocode statement (e.g., "let count = 0", "for item in list", "count += 1")
 * - variable: target variable name
 * - expression: expression to evaluate
 * - next: next block ID
 * - nextTrue: branch if condition is true
 * - nextFalse: branch if condition is false
 */

export function executePseudocodeGraph(blocks, initialInput = [1, 2, 3]) {
  if (!blocks || !blocks.length) {
    return {
      success: false,
      error: 'Graph has no blocks to execute.',
      executionTrace: [],
      finalVariables: {},
    }
  }

  // Memory environment / state
  const env = {
    input: initialInput,
    items: initialInput,
    list: initialInput,
    arr: initialInput,
    output: null,
  }

  const blockMap = new Map(blocks.map((b) => [b.id, b]))
  const startBlock = blocks.find((b) => b.isStart) || blocks[0]

  const executionTrace = []
  let currentBlockId = startBlock.id
  let steps = 0
  const maxSteps = 150

  // Helper safe evaluator
  function evaluateExpression(expr, state) {
    if (expr === undefined || expr === null || expr === '') return null
    try {
      const keys = Object.keys(state)
      const values = Object.values(state)
      // eslint-disable-next-line no-new-func
      const fn = new Function(...keys, `return (${expr});`)
      return fn(...values)
    } catch (e) {
      // Simple fallback matching
      if (expr in state) return state[expr]
      return expr
    }
  }

  while (currentBlockId && steps < maxSteps) {
    steps++
    const block = blockMap.get(currentBlockId)
    if (!block) break

    // Snapshot state before step
    const stateSnapshot = { ...env }
    let stepLog = ''
    let nextId = block.next

    switch (block.type) {
      case 'variable': {
        const val = evaluateExpression(block.expression || block.initialValue, env)
        env[block.varName || 'count'] = val
        stepLog = `Set ${block.varName || 'count'} = ${JSON.stringify(val)}`
        break
      }

      case 'loop': {
        // Iterate over collection
        const coll = evaluateExpression(block.collection || 'items', env) || []
        const iterVar = block.iteratorVar || 'item'
        const idxVar = `__idx_${block.id}`

        if (!(idxVar in env)) {
          env[idxVar] = 0
        }

        if (env[idxVar] < coll.length) {
          env[iterVar] = coll[env[idxVar]]
          env[idxVar]++
          stepLog = `Loop iteration ${env[idxVar]}/${coll.length}: ${iterVar} = ${JSON.stringify(env[iterVar])}`
          nextId = block.bodyNext || block.next
        } else {
          // Loop finished
          delete env[idxVar]
          stepLog = `Loop completed over ${coll.length} items`
          nextId = block.afterLoop || block.nextFalse || null
        }
        break
      }

      case 'condition': {
        const testResult = Boolean(evaluateExpression(block.condition || 'true', env))
        stepLog = `Check condition (${block.condition}): ${testResult ? 'TRUE' : 'FALSE'}`
        nextId = testResult ? (block.nextTrue || block.next) : (block.nextFalse || null)
        break
      }

      case 'operation': {
        const target = block.targetVar || 'count'
        const op = block.op || '+='
        const operand = evaluateExpression(block.expression || '1', env)

        if (op === '+=') env[target] = (env[target] ?? 0) + Number(operand)
        else if (op === '-=') env[target] = (env[target] ?? 0) - Number(operand)
        else if (op === '*=') env[target] = (env[target] ?? 0) * Number(operand)
        else if (op === '=') env[target] = operand

        stepLog = `${target} ${op} ${operand} -> ${env[target]}`
        break
      }

      case 'output': {
        const outVal = evaluateExpression(block.expression || 'count', env)
        env.output = outVal
        stepLog = `Return output = ${JSON.stringify(outVal)}`
        currentBlockId = null // Terminate
        break
      }

      default: {
        stepLog = `Execute block: ${block.label || block.type}`
      }
    }

    executionTrace.push({
      step: steps,
      blockId: block.id,
      blockLabel: block.label || block.type,
      log: stepLog,
      state: { ...env },
    })

    if (!currentBlockId) break
    currentBlockId = nextId
  }

  if (steps >= maxSteps) {
    return {
      success: false,
      error: 'Infinite loop detected (exceeded maximum 150 steps).',
      executionTrace,
      finalVariables: env,
    }
  }

  return {
    success: env.output !== undefined && env.output !== null,
    result: env.output,
    executionTrace,
    finalVariables: env,
  }
}

/**
 * Runs a pseudocode graph against task test cases
 */
export function runPseudocodeTestSuite(blocks, testCases = []) {
  if (!testCases || !testCases.length) {
    const exec = executePseudocodeGraph(blocks, [1, 2, 3])
    return {
      allPassed: exec.success,
      results: [{ input: [1, 2, 3], expected: 'N/A', actual: exec.result, passed: exec.success }],
      summary: exec.success ? 'Program executed cleanly.' : (exec.error || 'Execution incomplete.'),
      latestTrace: exec.executionTrace,
      finalVariables: exec.finalVariables,
    }
  }

  const results = []
  let allPassed = true
  let firstErrorMessage = ''
  let latestTrace = []
  let finalVariables = {}

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i]
    const inputVal = tc.input?.items ?? tc.input
    const expected = tc.expected_output ?? tc.expected

    const exec = executePseudocodeGraph(blocks, inputVal)
    latestTrace = exec.executionTrace
    finalVariables = exec.finalVariables

    if (!exec.success && exec.error) {
      allPassed = false
      if (!firstErrorMessage) firstErrorMessage = exec.error
      results.push({
        input: inputVal,
        expected,
        actual: null,
        error: exec.error,
        passed: false,
      })
      continue
    }

    const passed = JSON.stringify(exec.result) === JSON.stringify(expected)
    if (!passed) {
      allPassed = false
      if (!firstErrorMessage) {
        firstErrorMessage = `Test case #${i + 1} failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(exec.result)}`
      }
    }

    results.push({
      input: inputVal,
      expected,
      actual: exec.result,
      passed,
    })
  }

  return {
    allPassed,
    results,
    summary: allPassed
      ? `All ${testCases.length} test cases passed!`
      : firstErrorMessage || 'Some tests failed.',
    latestTrace,
    finalVariables,
  }
}
