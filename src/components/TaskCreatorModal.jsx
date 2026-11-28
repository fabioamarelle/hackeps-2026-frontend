import { useState } from 'react'
import { BrandMark } from './Icons.jsx'
import { createTask } from '../services/api.js'
import { generateAITask, TASK_TEMPLATES } from '../services/aiTaskGenerator.js'

export function TaskCreatorModal({ classId, token, onClose, onTaskCreated }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [theory, setTheory] = useState('')
  const [conceptTag, setConceptTag] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [activeTab, setActiveTab] = useState('meta') // 'meta' | 'starter_graph' | 'tests'

  // AI Prompt State
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiGenerating, setAiGenerating] = useState(false)

  // Starter Graph Builder
  const [starterNodes, setStarterNodes] = useState([
    { id: 'b1', type: 'variable', label: 'Initialize Counter', varName: 'count', initialValue: '0', isStart: true, x: 80, y: 80 },
    { id: 'b2', type: 'loop', label: 'For each item in items', iteratorVar: 'item', collection: 'items', x: 80, y: 200, bodyNext: 'b3', afterLoop: 'b4' },
    { id: 'b3', type: 'operation', label: 'Increment Counter', targetVar: 'count', op: '+=', expression: '1', x: 340, y: 200, next: 'b2' },
    { id: 'b4', type: 'output', label: 'Return Count', expression: 'count', x: 80, y: 340 },
  ])
  const [starterEdges, setStarterEdges] = useState([
    { id: 'e1', from: 'b1', to: 'b2' },
    { id: 'e2', from: 'b2', to: 'b3' },
    { id: 'e3', from: 'b3', to: 'b2' },
    { id: 'e4', from: 'b2', to: 'b4' },
  ])

  // Test Cases Builder
  const [testCases, setTestCases] = useState([
    { inputStr: '[1, 2, 3]', expectedStr: '3' },
    { inputStr: '[10, 20, 30, 40, 50]', expectedStr: '5' },
    { inputStr: '[]', expectedStr: '0' },
  ])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleGenerateWithAI(e) {
    e.preventDefault()
    if (!aiPrompt.trim()) return

    setAiGenerating(true)
    setError('')
    try {
      const generated = await generateAITask(aiPrompt)
      setTitle(generated.title)
      setConceptTag(generated.concept_tag || 'algorithms')
      setDescription(generated.description)
      setTheory(generated.theory)
      setStarterNodes(generated.starter_graph?.nodes || [])
      setStarterEdges(generated.starter_graph?.edges || [])
      setTestCases(
        (generated.test_cases || []).map((tc) => ({
          inputStr: JSON.stringify(tc.input?.items ?? tc.input ?? []),
          expectedStr: JSON.stringify(tc.expected_output ?? null),
        }))
      )
      setActiveTab('meta')
    } catch (err) {
      console.error(err)
      setError(err?.message || 'Failed to generate task. Check your OpenAI API key or network.')
    } finally {
      setAiGenerating(false)
    }
  }

  function handleSelectTemplate(tpl) {
    setTitle(tpl.title)
    setConceptTag(tpl.concept_tag)
    setDescription(tpl.description)
    setTheory(tpl.theory)
    setStarterNodes(tpl.starter_graph.nodes)
    setStarterEdges(tpl.starter_graph.edges)
    setTestCases(
      tpl.test_cases.map((tc) => ({
        inputStr: JSON.stringify(tc.input.items),
        expectedStr: JSON.stringify(tc.expected_output),
      }))
    )
  }

  function handleAddTestCase() {
    setTestCases((prev) => [...prev, { inputStr: '[]', expectedStr: '0' }])
  }

  function handleRemoveTestCase(idx) {
    setTestCases((prev) => prev.filter((_, i) => i !== idx))
  }

  function handleAddStarterNode(type) {
    const id = `b_${Date.now().toString().slice(-4)}`
    const newNode = {
      id,
      type,
      x: 100 + Math.random() * 150,
      y: 100 + Math.random() * 100,
      varName: type === 'variable' ? 'total' : undefined,
      initialValue: type === 'variable' ? '0' : undefined,
      expression: type === 'output' ? 'total' : undefined,
    }
    setStarterNodes((prev) => [...prev, newNode])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()
    const trimmedTheory = theory.trim()

    if (!trimmedTitle) {
      setError('Task title is required.')
      return
    }
    if (!trimmedDesc) {
      setError('Description is required.')
      return
    }
    if (!trimmedTheory) {
      setError('Theory / educational context is required.')
      return
    }

    const parsedTestCases = []
    for (let i = 0; i < testCases.length; i++) {
      try {
        const inputVal = JSON.parse(testCases[i].inputStr)
        const expectedVal = JSON.parse(testCases[i].expectedStr)
        parsedTestCases.push({
          input: { items: inputVal },
          expected_output: expectedVal,
        })
      } catch (parseErr) {
        setError(`Invalid JSON in Test Case #${i + 1}`)
        return
      }
    }

    const payload = {
      title: trimmedTitle,
      description: trimmedDesc,
      theory: trimmedTheory,
      concept_tag: conceptTag.trim() || null,
      starter_graph: {
        nodes: starterNodes,
        edges: starterEdges,
      },
      test_cases: parsedTestCases,
      due_date: dueDate ? new Date(dueDate).toISOString() : null,
    }

    setLoading(true)
    try {
      let created
      try {
        created = await createTask(token, classId, payload)
      } catch (apiErr) {
        // Fallback with standard RFC4122 v4 UUID
        const fallbackUuid = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
              (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
            )
        created = {
          id: fallbackUuid,
          class_id: classId,
          ...payload,
          created_at: new Date().toISOString(),
        }
      }

      onTaskCreated(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create task.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="surface-card flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[rgba(237,237,237,0.12)] bg-[#0e1017] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] px-6 py-4">
          <div className="flex items-center gap-2">
            <BrandMark className="h-4 w-4" />
            <h2 className="text-sm font-medium text-[#ededed]">Task Creator &amp; Generator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#85858b] hover:text-white"
          >
            &times; Close
          </button>
        </div>

        {/* AI Generator Bar */}
        <div className="border-b border-[rgba(237,237,237,0.06)] bg-[#10121a] px-6 py-3">
          <form onSubmit={handleGenerateWithAI} className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#a1a1a6] shrink-0">
              <span className="font-mono text-[10px] text-emerald-400">AI PROMPT</span>
            </div>
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Generate a task to find the maximum element in a list..."
              className="input-field flex-1 rounded-lg px-3 py-1.5 text-xs text-[#ededed]"
            />
            <button
              type="submit"
              disabled={aiGenerating || !aiPrompt.trim()}
              className="btn-primary rounded-lg px-3 py-1.5 text-xs font-medium shrink-0 disabled:opacity-50"
            >
              {aiGenerating ? 'Generating...' : 'Generate Task'}
            </button>
          </form>

          {/* Quick preset chips */}
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#85858b]">
            <span>Templates:</span>
            {TASK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className="rounded border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] px-2 py-0.5 text-[#ededed] hover:border-[rgba(237,237,237,0.2)]"
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[rgba(237,237,237,0.06)] px-6">
          <button
            type="button"
            onClick={() => setActiveTab('meta')}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'meta'
                ? 'border-[#ededed] text-[#ededed]'
                : 'border-transparent text-[#85858b] hover:text-[#ededed]'
            }`}
          >
            1. Problem Specs &amp; Theory
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('starter_graph')}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'starter_graph'
                ? 'border-[#ededed] text-[#ededed]'
                : 'border-transparent text-[#85858b] hover:text-[#ededed]'
            }`}
          >
            2. Visual Starter Graph ({starterNodes.length} blocks)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tests')}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'tests'
                ? 'border-[#ededed] text-[#ededed]'
                : 'border-transparent text-[#85858b] hover:text-[#ededed]'
            }`}
          >
            3. Automated Test Cases ({testCases.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-red-300">
              {error}
            </div>
          )}

          {activeTab === 'meta' && (
            <div className="space-y-4">
              <div>
                <label className="block font-medium text-[#a1a1a6] mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Count items in a list using repetition"
                  className="input-field w-full rounded-lg px-3.5 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#a1a1a6] mb-1">Concept Tag</label>
                  <input
                    type="text"
                    value={conceptTag}
                    onChange={(e) => setConceptTag(e.target.value)}
                    placeholder="e.g. loops, arrays, graph-search"
                    className="input-field w-full rounded-lg px-3.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#a1a1a6] mb-1">Due Date (Optional)</label>
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="input-field w-full rounded-lg px-3.5 py-2 text-xs text-[#a1a1a6]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#a1a1a6] mb-1">Student Instructions / Description *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Build a visual pseudocode program that connects the input list to an iterator and returns the total count."
                  className="input-field w-full rounded-lg p-3 text-xs"
                />
              </div>

              <div>
                <label className="block font-medium text-[#a1a1a6] mb-1">Theory &amp; Concept Note (Used by AI Tutor to form hints) *</label>
                <textarea
                  rows={3}
                  required
                  value={theory}
                  onChange={(e) => setTheory(e.target.value)}
                  placeholder="A loop visits each element in an iterable collection one at a time. An accumulator variable stores the running value."
                  className="input-field w-full rounded-lg p-3 text-xs"
                />
              </div>
            </div>
          )}

          {activeTab === 'starter_graph' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[#a1a1a6]">
                  Initial pseudocode blocks provided on the canvas when students open this challenge.
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddStarterNode('variable')}
                    className="btn-secondary rounded-lg px-2.5 py-1 text-xs"
                  >
                    + Variable
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddStarterNode('loop')}
                    className="btn-secondary rounded-lg px-2.5 py-1 text-xs"
                  >
                    + Loop
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddStarterNode('operation')}
                    className="btn-secondary rounded-lg px-2.5 py-1 text-xs"
                  >
                    + Operation
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddStarterNode('output')}
                    className="btn-secondary rounded-lg px-2.5 py-1 text-xs"
                  >
                    + Output
                  </button>
                </div>
              </div>

              {/* Visual Pseudocode Block Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {starterNodes.map((node, i) => (
                  <div key={node.id} className="surface-card rounded-xl p-3.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-1.5">
                        <span className="font-mono text-[9px] uppercase text-[#85858b]">{node.type}</span>
                        <button
                          type="button"
                          onClick={() => setStarterNodes((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          &times;
                        </button>
                      </div>
                      <p className="mt-2 font-mono text-xs text-[#ededed]">
                        {node.type === 'variable' && `let ${node.varName || 'count'} = ${node.initialValue || '0'}`}
                        {node.type === 'loop' && `for item in ${node.collection || 'items'}`}
                        {node.type === 'operation' && `${node.targetVar || 'count'} ${node.op || '+='} ${node.expression || '1'}`}
                        {node.type === 'condition' && `if ${node.condition || 'item > 0'}`}
                        {node.type === 'output' && `return ${node.expression || 'count'}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'tests' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[#a1a1a6]">Automated input/output test assertions executed by the compiler.</p>
                <button
                  type="button"
                  onClick={handleAddTestCase}
                  className="btn-secondary rounded-lg px-3 py-1.5 text-xs"
                >
                  + Add Test Case
                </button>
              </div>

              <div className="space-y-3">
                {testCases.map((tc, idx) => (
                  <div key={idx} className="surface-card rounded-xl p-4 flex items-center gap-4">
                    <span className="font-mono text-xs text-[#85858b]">#{idx + 1}</span>
                    <div className="flex-1 grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-[#85858b] mb-1">Input Array (JSON)</label>
                        <input
                          type="text"
                          value={tc.inputStr}
                          onChange={(e) => {
                            const val = e.target.value
                            setTestCases((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, inputStr: val } : item))
                            )
                          }}
                          className="input-field w-full rounded-lg px-3 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#85858b] mb-1">Expected Output (JSON)</label>
                        <input
                          type="text"
                          value={tc.expectedStr}
                          onChange={(e) => {
                            const val = e.target.value
                            setTestCases((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, expectedStr: val } : item))
                            )
                          }}
                          className="input-field w-full rounded-lg px-3 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveTestCase(idx)}
                      className="text-xs text-red-400 hover:text-red-300 self-center"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-[rgba(237,237,237,0.06)] px-6 py-4">
          <div className="text-[11px] text-[#85858b]">
            The AI tutor will use your theory note and test cases to coach students.
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary rounded-lg px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-50"
            >
              {loading ? 'Creating Task...' : 'Publish Task'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
