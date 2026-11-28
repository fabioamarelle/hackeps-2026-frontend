/**
 * Curated Problem Library for Nudge
 * Ready-to-play algorithmic challenges with starter graphs, theory hints, and test cases.
 */

export const CURATED_CHALLENGES = [
  {
    id: 'challenge_min_element',
    title: 'Find Minimum Element',
    concept_tag: 'search',
    description: 'Construct a visual algorithm that finds and returns the lowest numerical value in a list of numbers.',
    theory: 'Initialize a tracker to the first element. Loop through each item, comparing it to the tracker. If strictly smaller, update the tracker.',
    starter_graph: {
      nodes: [
        { id: 'b_start', type: 'start', isStart: true, x: 60, y: 80 },
        { id: 'b_var', type: 'variable', label: 'Init min', varName: 'minVal', initialValue: 'items[0] || 0', x: 60, y: 220 },
        { id: 'b_loop', type: 'loop', label: 'For each item', iteratorVar: 'item', collection: 'items', x: 60, y: 380 },
        { id: 'b_cond', type: 'condition', label: 'If item < minVal', condition: 'item < minVal', x: 380, y: 300 },
        { id: 'b_update', type: 'operation', label: 'minVal = item', targetVar: 'minVal', op: '=', expression: 'item', x: 640, y: 300 },
        { id: 'b_out', type: 'output', label: 'Return minVal', expression: 'minVal', x: 380, y: 500 },
      ],
      edges: [
        { id: 'e1', from: 'b_start', to: 'b_var' },
        { id: 'e2', from: 'b_var', to: 'b_loop' },
        { id: 'e3', from: 'b_loop', to: 'b_cond', label: 'body' },
        { id: 'e4', from: 'b_cond', to: 'b_update', label: 'true' },
        { id: 'e5', from: 'b_update', to: 'b_loop', label: 'repeat' },
        { id: 'e6', from: 'b_cond', to: 'b_loop', label: 'false' },
        { id: 'e7', from: 'b_loop', to: 'b_out', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [14, 5, 28, 2, 9] }, expected_output: 2 },
      { input: { items: [100, 50, 20] }, expected_output: 20 },
      { input: { items: [-5, 0, 15] }, expected_output: -5 },
    ],
  },
  {
    id: 'challenge_count_evens',
    title: 'Count Even Numbers',
    concept_tag: 'conditionals',
    description: 'Count how many even numbers (divisible by 2) exist in the given array.',
    theory: 'A number is even if (item % 2 === 0). When the condition evaluates to true, increment your counter variable by 1.',
    starter_graph: {
      nodes: [
        { id: 'b_start', type: 'start', isStart: true, x: 60, y: 80 },
        { id: 'b_var', type: 'variable', label: 'Init evens', varName: 'evens', initialValue: '0', x: 60, y: 220 },
        { id: 'b_loop', type: 'loop', label: 'For each item', iteratorVar: 'item', collection: 'items', x: 60, y: 380 },
        { id: 'b_cond', type: 'condition', label: 'If item % 2 === 0', condition: 'item % 2 === 0', x: 380, y: 300 },
        { id: 'b_inc', type: 'operation', label: 'evens += 1', targetVar: 'evens', op: '+=', expression: '1', x: 640, y: 300 },
        { id: 'b_out', type: 'output', label: 'Return evens', expression: 'evens', x: 380, y: 500 },
      ],
      edges: [
        { id: 'e1', from: 'b_start', to: 'b_var' },
        { id: 'e2', from: 'b_var', to: 'b_loop' },
        { id: 'e3', from: 'b_loop', to: 'b_cond', label: 'body' },
        { id: 'e4', from: 'b_cond', to: 'b_inc', label: 'true' },
        { id: 'e5', from: 'b_inc', to: 'b_loop', label: 'repeat' },
        { id: 'e6', from: 'b_cond', to: 'b_loop', label: 'false' },
        { id: 'e7', from: 'b_loop', to: 'b_out', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [1, 2, 3, 4, 5, 6] }, expected_output: 3 },
      { input: { items: [1, 3, 5] }, expected_output: 0 },
      { input: { items: [2, 4, 8, 10] }, expected_output: 4 },
    ],
  },
  {
    id: 'challenge_running_sum',
    title: 'Running Sum of Array',
    concept_tag: 'accumulation',
    description: 'Calculate the total accumulated sum of all numerical values in an array.',
    theory: 'Accumulation initializes a running total to 0. During each pass of the loop, add the current element into the total.',
    starter_graph: {
      nodes: [
        { id: 'b_start', type: 'start', isStart: true, x: 60, y: 80 },
        { id: 'b_var', type: 'variable', label: 'Init total', varName: 'total', initialValue: '0', x: 60, y: 220 },
        { id: 'b_loop', type: 'loop', label: 'For each item', iteratorVar: 'item', collection: 'items', x: 60, y: 380 },
        { id: 'b_add', type: 'operation', label: 'total += item', targetVar: 'total', op: '+=', expression: 'item', x: 380, y: 300 },
        { id: 'b_out', type: 'output', label: 'Return total', expression: 'total', x: 380, y: 500 },
      ],
      edges: [
        { id: 'e1', from: 'b_start', to: 'b_var' },
        { id: 'e2', from: 'b_var', to: 'b_loop' },
        { id: 'e3', from: 'b_loop', to: 'b_add', label: 'body' },
        { id: 'e4', from: 'b_add', to: 'b_loop', label: 'repeat' },
        { id: 'e5', from: 'b_loop', to: 'b_out', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [1, 2, 3, 4] }, expected_output: 10 },
      { input: { items: [10, -5, 15] }, expected_output: 20 },
      { input: { items: [] }, expected_output: 0 },
    ],
  },
  {
    id: 'challenge_count_greater_ten',
    title: 'Elements Greater Than Ten',
    concept_tag: 'search',
    description: 'Count how many elements in the given list are strictly greater than 10.',
    theory: 'Iterate through all items. Compare if item > 10. When true, increment the count accumulator.',
    starter_graph: {
      nodes: [
        { id: 'b_start', type: 'start', isStart: true, x: 60, y: 80 },
        { id: 'b_var', type: 'variable', label: 'Init count', varName: 'count', initialValue: '0', x: 60, y: 220 },
        { id: 'b_loop', type: 'loop', label: 'For each item', iteratorVar: 'item', collection: 'items', x: 60, y: 380 },
        { id: 'b_cond', type: 'condition', label: 'If item > 10', condition: 'item > 10', x: 380, y: 300 },
        { id: 'b_inc', type: 'operation', label: 'count += 1', targetVar: 'count', op: '+=', expression: '1', x: 640, y: 300 },
        { id: 'b_out', type: 'output', label: 'Return count', expression: 'count', x: 380, y: 500 },
      ],
      edges: [
        { id: 'e1', from: 'b_start', to: 'b_var' },
        { id: 'e2', from: 'b_var', to: 'b_loop' },
        { id: 'e3', from: 'b_loop', to: 'b_cond', label: 'body' },
        { id: 'e4', from: 'b_cond', to: 'b_inc', label: 'true' },
        { id: 'e5', from: 'b_inc', to: 'b_loop', label: 'repeat' },
        { id: 'e6', from: 'b_cond', to: 'b_loop', label: 'false' },
        { id: 'e7', from: 'b_loop', to: 'b_out', label: 'completed' },
      ],
    },
    test_cases: [
      { input: { items: [5, 12, 3, 19, 8, 25] }, expected_output: 3 },
      { input: { items: [1, 2, 3] }, expected_output: 0 },
      { input: { items: [15, 20] }, expected_output: 2 },
    ],
  },
]
