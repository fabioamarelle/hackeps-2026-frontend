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
        { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
      ],
      edges: [],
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
        { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
      ],
      edges: [],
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
        { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
      ],
      edges: [],
    },
    test_cases: [
      { input: { items: [4, 12, 8, 3] }, expected_output: 12 },
      { input: { items: [99, 100, 2] }, expected_output: 100 },
      { input: { items: [7] }, expected_output: 7 },
    ],
  },
  {
    title: 'Two Sum Target Matcher',
    concept_tag: 'hash_and_search',
    description: 'Given an array of numbers `nums` and an integer `target`, return true if any two distinct numbers sum up to `target`.',
    theory: 'Two sum requires searching for complementary pairs (x + y == target). Both the array of numbers `nums` and the goal integer `target` are provided as starting task inputs.',
    starter_graph: {
      nodes: [
        { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
      ],
      edges: [],
    },
    test_cases: [
      { input: { nums: [2, 7, 11, 15], target: 9 }, expected_output: true },
      { input: { nums: [3, 2, 4], target: 6 }, expected_output: true },
      { input: { nums: [3, 3], target: 7 }, expected_output: false },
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

IMPORTANT PEDAGOGICAL RULE:
Students must solve the problem themselves! Therefore:
1. "starter_graph" MUST ONLY contain the initial entry/start node:
   { "nodes": [{ "id": "node_start", "type": "start", "isStart": true, "x": 80, "y": 120 }], "edges": [] }
   DO NOT put the solution, loop blocks, or calculation blocks in starter_graph!
2. Put the full working model solution into "reference_graph" so the instructor and AI tutor can use it for verification and hint guidance.

Supported Node Types for reference_graph:
1. "start": { id: "node_start", type: "start", isStart: true, x: 80, y: 120 }
2. "variable": { id: "b1", type: "variable", varName: "total", initialValue: "0", x: 80, y: 260 }
3. "loop": { id: "b2", type: "loop", iteratorVar: "item", collection: "items", x: 80, y: 420 }
4. "branch": { id: "b3", type: "branch", condition: "item % 2 === 0", x: 380, y: 320 }
5. "operation": { id: "b4", type: "operation", targetVar: "total", op: "+=", expression: "item", x: 380, y: 440 }
6. "output": { id: "b5", type: "output", expression: "total", x: 380, y: 580 }

Multi-variable Inputs Support:
If the problem requires multiple inputs (for example, Two Sum needs both an array of numbers and a target value), "input" MUST be an object with multiple keys, e.g.:
{ "nums": [2, 7, 11, 15], "target": 9 }
If it only requires a single collection/array, use:
{ "items": [1, 2, 3] }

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
  "reference_graph": {
    "nodes": Array<Node>,
    "edges": Array<{ id: string, from: string, to: string, label?: string }>
  },
  "test_cases": Array<{
    "input": Record<string, any>,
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
  if (!parsed.title || !Array.isArray(parsed.test_cases)) {
    throw new Error('Generated response was missing required task structure.')
  }

  // Ensure reference_graph preserves the complete solution for teachers/AI tutor
  if (!parsed.reference_graph && parsed.starter_graph) {
    parsed.reference_graph = parsed.starter_graph
  }

  // Ensure starter_graph gives students a clean workspace with just the Start block
  parsed.starter_graph = {
    nodes: [{ id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 }],
    edges: [],
  }

  return parsed
}
