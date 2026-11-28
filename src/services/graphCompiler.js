/**
 * Client-Side Graph Interpreter / Runner
 * Evaluates node-based visual programs against test cases.
 *
 * Supported Node Types:
 * - input: provides an input value (array or number)
 * - count: counts items from an incoming array
 * - math: performs arithmetic operations (+, -, *, /)
 * - repeat: loop over items and aggregate
 * - condition: branch based on boolean check
 * - output: produces final output
 */

export function executeGraph(graph, testInput) {
  const nodes = graph?.nodes || []
  const edges = graph?.edges || []

  if (!nodes.length) {
    return { success: false, error: 'Graph has no nodes to execute.' }
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  const nodeOutputs = new Map()

  // Track incoming connections
  const incoming = new Map()
  for (const n of nodes) {
    incoming.set(n.id, [])
  }
  for (const e of edges) {
    if (incoming.has(e.to)) {
      incoming.get(e.to).push({ from: e.from, fromPort: e.fromPort, toPort: e.toPort })
    }
  }

  // Find start / input node
  const inputNode = nodes.find((n) => n.type === 'input')
  if (inputNode) {
    const rawVal = inputNode.data?.value
    nodeOutputs.set(inputNode.id, testInput !== undefined ? testInput : rawVal)
  }

  // Topological / dependency evaluation
  const visited = new Set()
  let hasProgress = true
  let iterations = 0
  const maxIterations = nodes.length * 3

  while (visited.size < nodes.length && hasProgress && iterations < maxIterations) {
    hasProgress = false
    iterations++

    for (const node of nodes) {
      if (visited.has(node.id)) continue

      const inEdges = incoming.get(node.id) || []
      const allDependenciesMet = inEdges.every((edge) => nodeOutputs.has(edge.from))

      if (inEdges.length === 0 && node.type !== 'input') {
        // Standalone or constant
        nodeOutputs.set(node.id, node.data?.value ?? 0)
        visited.add(node.id)
        hasProgress = true
        continue
      }

      if (inEdges.length === 0 && node.type === 'input') {
        visited.add(node.id)
        hasProgress = true
        continue
      }

      if (allDependenciesMet) {
        // Collect inputs from incoming connections
        const inputs = inEdges.map((e) => nodeOutputs.get(e.from))
        let result = null

        switch (node.type) {
          case 'count': {
            const arr = Array.isArray(inputs[0]) ? inputs[0] : (inputs[0]?.items || [])
            result = Array.isArray(arr) ? arr.length : 0
            break
          }
          case 'math': {
            const op = node.data?.op || '+'
            const valA = Number(inputs[0] ?? 0)
            const valB = Number(inputs[1] ?? (node.data?.operand ?? 1))
            if (op === '+') result = valA + valB
            else if (op === '-') result = valA - valB
            else if (op === '*') result = valA * valB
            else if (op === '/') result = valB !== 0 ? valA / valB : 0
            break
          }
          case 'repeat': {
            // Loop aggregator: applies an operation over every item in the array
            const arr = Array.isArray(inputs[0]) ? inputs[0] : (inputs[0]?.items || [])
            let accumulator = Number(node.data?.initial ?? 0)
            for (let i = 0; i < arr.length; i++) {
              accumulator += 1
            }
            result = accumulator
            break
          }
          case 'condition': {
            const val = inputs[0]
            const threshold = Number(node.data?.threshold ?? 0)
            result = val > threshold
            break
          }
          case 'output': {
            result = inputs[0]
            break
          }
          default:
            result = inputs[0] ?? node.data?.value
        }

        nodeOutputs.set(node.id, result)
        visited.add(node.id)
        hasProgress = true
      }
    }
  }

  const outputNode = nodes.find((n) => n.type === 'output')
  if (!outputNode) {
    return {
      success: false,
      error: 'Missing output node in the graph.',
      nodeOutputs: Object.fromEntries(nodeOutputs),
    }
  }

  if (!nodeOutputs.has(outputNode.id)) {
    return {
      success: false,
      error: 'Output node is disconnected or could not be evaluated.',
      nodeOutputs: Object.fromEntries(nodeOutputs),
    }
  }

  return {
    success: true,
    result: nodeOutputs.get(outputNode.id),
    nodeOutputs: Object.fromEntries(nodeOutputs),
  }
}

/**
 * Runs a graph against a suite of test cases.
 */
export function runTestSuite(graph, testCases = []) {
  if (!testCases.length) {
    // Single execution with dummy input
    const exec = executeGraph(graph, [1, 2, 3])
    return {
      allPassed: exec.success,
      results: [{ input: [1, 2, 3], expected: 'N/A', actual: exec.result, passed: exec.success }],
      summary: exec.success ? 'Graph ran without errors.' : exec.error,
    }
  }

  const results = []
  let allPassed = true
  let firstErrorMessage = ''

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i]
    const inputVal = tc.input?.items ?? tc.input
    const expected = tc.expected_output ?? tc.expected

    const exec = executeGraph(graph, inputVal)
    if (!exec.success) {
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
        firstErrorMessage = `Test case ${i + 1} failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(exec.result)}`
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
  }
}
