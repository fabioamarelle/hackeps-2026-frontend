/**
 * Standard Educational Algorithm Templates
 * Available as explicit, labeled one-click presets for teachers.
 */
export const TASK_TEMPLATES = [
  {
    title: 'Count Items in a List',
    concept_tag: 'loops',
    description: 'Construct a visual pseudocode algorithm that iterates through an array of items and returns the total count.',
    theory: 'A loop visits each element in an iterable collection one at a time. A counter variable stores the accumulated sum and increments on each step.',
    starter_graph: {
      nodes: [
        { id: 'b1', type: 'variable', label: 'Initialize Counter', varName: 'count', initialValue: '0', isStart: true, x: 80, y: 80 },
        { id: 'b2', type: 'loop', label: 'For each item in items', iteratorVar: 'item', collection: 'items', x: 80, y: 200, bodyNext: 'b3', afterLoop: 'b4' },
        { id: 'b3', type: 'operation', label: 'Increment Counter', targetVar: 'count', op: '+=', expression: '1', x: 340, y: 200, next: 'b2' },
        { id: 'b4', type: 'output', label: 'Return Count', expression: 'count', x: 80, y: 340 },
      ],
      edges: [
        { id: 'e1', from: 'b1', to: 'b2' },
        { id: 'e2', from: 'b2', to: 'b3', label: 'loop body' },
        { id: 'e3', from: 'b3', to: 'b2', label: 'repeat' },
        { id: 'e4', from: 'b2', to: 'b4', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [1, 2, 3] }, expected_output: 3 },
      { input: { items: [10, 20, 30, 40, 50] }, expected_output: 5 },
      { input: { items: [] }, expected_output: 0 },
    ],
  },
  {
    title: 'Sum of Array Elements',
    concept_tag: 'accumulation',
    description: 'Calculate the total sum of all numerical values contained in an array.',
    theory: 'Accumulation initializes an accumulator variable to 0. During each pass, the current element is added to the running sum.',
    starter_graph: {
      nodes: [
        { id: 'b1', type: 'variable', label: 'Initialize Sum', varName: 'total', initialValue: '0', isStart: true, x: 80, y: 80 },
        { id: 'b2', type: 'loop', label: 'For each item in items', iteratorVar: 'item', collection: 'items', x: 80, y: 200, bodyNext: 'b3', afterLoop: 'b4' },
        { id: 'b3', type: 'operation', label: 'Add item to total', targetVar: 'total', op: '+=', expression: 'item', x: 340, y: 200, next: 'b2' },
        { id: 'b4', type: 'output', label: 'Return Total', expression: 'total', x: 80, y: 340 },
      ],
      edges: [
        { id: 'e1', from: 'b1', to: 'b2' },
        { id: 'e2', from: 'b2', to: 'b3', label: 'loop body' },
        { id: 'e3', from: 'b3', to: 'b2', label: 'repeat' },
        { id: 'e4', from: 'b2', to: 'b4', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [1, 2, 3] }, expected_output: 6 },
      { input: { items: [10, 5, 15] }, expected_output: 30 },
      { input: { items: [0] }, expected_output: 0 },
    ],
  },
  {
    title: 'Find Maximum Element',
    concept_tag: 'search',
    description: 'Find and return the highest numerical value in a list of numbers.',
    theory: 'To find a maximum, track the largest number seen so far. For each number in the list, if it exceeds the current maximum, update the tracker.',
    starter_graph: {
      nodes: [
        { id: 'b1', type: 'variable', label: 'Set initial max', varName: 'maxVal', initialValue: 'items[0] || 0', isStart: true, x: 80, y: 80 },
        { id: 'b2', type: 'loop', label: 'For item in items', iteratorVar: 'item', collection: 'items', x: 80, y: 200, bodyNext: 'b3', afterLoop: 'b4' },
        { id: 'b3', type: 'branch', label: 'If item > maxVal', condition: 'item > maxVal', x: 340, y: 200, trueNext: 'b3_update', falseNext: 'b2' },
        { id: 'b3_update', type: 'operation', label: 'maxVal = item', targetVar: 'maxVal', op: '=', expression: 'item', x: 560, y: 200, next: 'b2' },
        { id: 'b4', type: 'output', label: 'Return maxVal', expression: 'maxVal', x: 80, y: 340 },
      ],
      edges: [
        { id: 'e1', from: 'b1', to: 'b2' },
        { id: 'e2', from: 'b2', to: 'b3', label: 'loop body' },
        { id: 'e3', from: 'b3', to: 'b3_update', label: 'true' },
        { id: 'e4', from: 'b3_update', to: 'b2', label: 'repeat' },
        { id: 'e5', from: 'b2', to: 'b4', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [4, 12, 8, 3] }, expected_output: 12 },
      { input: { items: [99, 100, 2] }, expected_output: 100 },
      { input: { items: [7] }, expected_output: 7 },
    ],
  },
]

/**
 * Live AI Generation via OpenAI
 * Generates structured tasks strictly from prompt, surfacing errors honestly.
 */
export async function generateAITask(topic) {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY

  if (!apiKey || apiKey.trim() === '' || apiKey.includes('...')) {
    throw new Error('VITE_OPENAI_API_KEY is not configured in .env. Please provide a valid OpenAI API key.')
  }

  const systemPrompt = `You are an expert computer science pedagogy assistant for Nudge, a visual pseudocode educational platform.
Given an algorithmic prompt from an instructor, generate a structured educational programming assignment in strict JSON.

Supported Node Types:
1. "variable": { id: "b1", type: "variable", label: "Init X", varName: "val", initialValue: "0", isStart: true, x: 80, y: 80 }
2. "loop": { id: "b2", type: "loop", label: "For each x in items", iteratorVar: "x", collection: "items", x: 80, y: 200, bodyNext: "b3", afterLoop: "b4" }
3. "branch": { id: "b3", type: "branch", label: "Check Condition", condition: "x % 2 === 0", x: 340, y: 200, trueNext: "b4", falseNext: "b2" }
4. "operation": { id: "b4", type: "operation", label: "Assign/Mutate", targetVar: "val", op: "+=", expression: "x", x: 540, y: 200, next: "b2" }
5. "output": { id: "b5", type: "output", label: "Return Final Result", expression: "val", x: 80, y: 380 }

Return only JSON matching this schema:
{
  "title": string,
  "concept_tag": string,
  "description": string,
  "theory": string,
  "starter_graph": {
    "nodes": Array<Node>,
    "edges": Array<{ id: string, from: string, to: string, label?: string }>
  },
  "test_cases": Array<{
    "input": { "items": Array<any> },
    "expected_output": any
  }>
}`

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Create an educational task for students based on: "${topic}"` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    }),
  })

  if (!response.ok) {
    let detail = `OpenAI API error (${response.status})`
    try {
      const errJson = await response.json()
      if (errJson?.error?.message) {
        detail = errJson.error.message
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('OpenAI returned an empty response.')
  }

  const parsed = JSON.parse(content)
  if (!parsed.title || !parsed.starter_graph || !Array.isArray(parsed.test_cases)) {
    throw new Error('Generated response was missing required task structure.')
  }

  // Ensure all generated nodes have reasonable spaced positions so they don't stack at 0,0
  if (Array.isArray(parsed.starter_graph.nodes)) {
    parsed.starter_graph.nodes = parsed.starter_graph.nodes.map((node, idx) => {
      let x = typeof node.x === 'number' && Number.isFinite(node.x) && node.x > 0 ? node.x : (80 + (idx % 2) * 260)
      let y = typeof node.y === 'number' && Number.isFinite(node.y) && node.y > 0 ? node.y : (80 + Math.floor(idx / 2) * 140)
      return { ...node, x, y }
    })
  }

  return parsed
}
