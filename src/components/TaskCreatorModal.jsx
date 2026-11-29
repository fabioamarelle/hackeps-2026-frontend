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
  const [activeTab, setActiveTab] = useState('meta')

  const [aiPrompt, setAiPrompt] = useState('')
  const [aiGenerating, setAiGenerating] = useState(false)

  const [starterNodes, setStarterNodes] = useState([
    { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
  ])
  const [starterEdges, setStarterEdges] = useState([])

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
        (generated.test_cases || []).map((tc) => {
          let str = ''
          if (tc.input && typeof tc.input === 'object' && !Array.isArray(tc.input)) {
            // If it's a single { items: [...] } object, show the array directly for clean editing, otherwise show full object
            const keys = Object.keys(tc.input)
            if (keys.length === 1 && keys[0] === 'items') {
              str = JSON.stringify(tc.input.items)
            } else {
              str = JSON.stringify(tc.input)
            }
          } else {
            str = JSON.stringify(tc.input ?? [])
          }
          return {
            inputStr: str,
            expectedStr: JSON.stringify(tc.expected_output ?? null),
          }
        })
      )
      setActiveTab('meta')
    } catch (err) {
      setError(err?.message || 'Could not generate task')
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
      tpl.test_cases.map((tc) => {
        let str = ''
        if (tc.input && typeof tc.input === 'object' && !Array.isArray(tc.input)) {
          const keys = Object.keys(tc.input)
          if (keys.length === 1 && keys[0] === 'items') {
            str = JSON.stringify(tc.input.items)
          } else {
            str = JSON.stringify(tc.input)
          }
        } else {
          str = JSON.stringify(tc.input ?? [])
        }
        return {
          inputStr: str,
          expectedStr: JSON.stringify(tc.expected_output ?? null),
        }
      })
    )
  }

  function handleAddTestCase() {
    setTestCases((prev) => [...prev, { inputStr: '[]', expectedStr: '0' }])
  }

  function handleRemoveTestCase(idx) {
    setTestCases((prev) => prev.filter((_, i) => i !== idx))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()
    const trimmedTheory = theory.trim()

    if (!trimmedTitle) {
      setError('Title is required')
      return
    }
    if (!trimmedDesc) {
      setError('Description is required')
      return
    }
    if (!trimmedTheory) {
      setError('Concept note is required')
      return
    }

    const parsedTestCases = []
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i]
      try {
        const inp = JSON.parse(tc.inputStr)
        const exp = JSON.parse(tc.expectedStr)
        parsedTestCases.push({
          input: Array.isArray(inp) ? { items: inp } : (inp && typeof inp === 'object' ? inp : { items: [inp] }),
          expected_output: exp,
        })
      } catch {
        setError(`Test case #${i + 1} has invalid JSON syntax`)
        return
      }
    }

    const payload = {
      title: trimmedTitle,
      description: trimmedDesc,
      theory: trimmedTheory,
      concept_tag: conceptTag.trim() || 'algorithms',
      starter_graph: {
        nodes: starterNodes,
        edges: starterEdges,
      },
      test_cases: parsedTestCases,
      due_date: dueDate ? new Date(dueDate).toISOString() : null,
    }

    setLoading(true)
    try {
      const created = await createTask(token, classId, payload)
      onTaskCreated(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create task')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="surface-card flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BrandMark className="h-4 w-4" />
            <h2 className="text-xs font-medium text-[#eef0f5]">Task creator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close modal"
            className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-sm font-semibold"
          >
            &times;
          </button>
        </div>

        {/* AI Generator Bar */}
        <div className="border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] px-5 py-3">
          <form onSubmit={handleGenerateWithAI} className="flex items-center gap-2.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Generate task prompt (e.g. Find smallest element in list)..."
              className="input-field flex-1 rounded-lg px-3 py-1.5 text-xs text-[#eef0f5]"
            />
            <button
              type="submit"
              disabled={aiGenerating || !aiPrompt.trim()}
              className="btn-primary rounded-lg px-3.5 py-1.5 text-xs shrink-0 disabled:opacity-50"
            >
              {aiGenerating ? 'Generating...' : 'Generate with AI'}
            </button>
          </form>

          {/* Quick templates */}
          <div className="mt-2.5 flex items-center gap-2 text-xs text-[#7a8296]">
            <span>Templates:</span>
            {TASK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2 py-0.5 text-[#eef0f5] hover:border-[rgba(238,240,245,0.2)]"
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[rgba(238,240,245,0.08)] px-5 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('meta')}
            className={`border-b-2 px-3 py-2.5 font-medium transition-colors ${
              activeTab === 'meta'
                ? 'border-[#eef0f5] text-[#eef0f5]'
                : 'border-transparent text-[#7a8296] hover:text-[#eef0f5]'
            }`}
          >
            Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tests')}
            className={`border-b-2 px-3 py-2.5 font-medium transition-colors ${
              activeTab === 'tests'
                ? 'border-[#eef0f5] text-[#eef0f5]'
                : 'border-transparent text-[#7a8296] hover:text-[#eef0f5]'
            }`}
          >
            Test cases ({testCases.length})
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="mb-4 rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {activeTab === 'meta' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[#a3a9b8] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                  className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#eef0f5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#a3a9b8] mb-1">Topic tag</label>
                  <input
                    type="text"
                    value={conceptTag}
                    onChange={(e) => setConceptTag(e.target.value)}
                    placeholder="loops, conditionals, math"
                    className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#eef0f5]"
                  />
                </div>
                <div>
                  <label className="block text-[#a3a9b8] mb-1">Due date (optional)</label>
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#eef0f5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#a3a9b8] mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain what the student should construct..."
                  className="input-field w-full rounded-lg p-2.5 text-xs text-[#eef0f5]"
                />
              </div>

              <div>
                <label className="block text-[#a3a9b8] mb-1">Concept note (used by tutor)</label>
                <textarea
                  rows={2}
                  required
                  value={theory}
                  onChange={(e) => setTheory(e.target.value)}
                  placeholder="Educational background on the concept..."
                  className="input-field w-full rounded-lg p-2.5 text-xs text-[#eef0f5]"
                />
              </div>
            </div>
          )}

          {activeTab === 'tests' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#7a8296]">Inputs must be valid JSON.</p>
                <button
                  type="button"
                  onClick={handleAddTestCase}
                  className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2.5 py-1 text-xs text-[#a3a9b8] hover:text-[#eef0f5]"
                >
                  + Add test case
                </button>
              </div>

              <div className="space-y-2">
                {testCases.map((tc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07080d] p-2.5"
                  >
                    <span className="font-mono text-xs text-[#7a8296] w-6 shrink-0">#{idx + 1}</span>
                    <div className="flex-1">
                      <label className="block text-[10px] text-[#7a8296]">Input (e.g. [1, 2, 3] or &#123;"nums": [2, 7, 11, 15], "target": 9&#125;)</label>
                      <input
                        type="text"
                        value={tc.inputStr}
                        onChange={(e) => {
                          const val = e.target.value
                          setTestCases((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, inputStr: val } : item))
                          )
                        }}
                        className="input-field mt-0.5 w-full rounded px-2 py-1 text-xs font-mono text-[#eef0f5]"
                      />
                    </div>
                    <div className="w-28 shrink-0">
                      <label className="block text-[10px] text-[#7a8296]">Expected</label>
                      <input
                        type="text"
                        value={tc.expectedStr}
                        onChange={(e) => {
                          const val = e.target.value
                          setTestCases((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, expectedStr: val } : item))
                          )
                        }}
                        className="input-field mt-0.5 w-full rounded px-2 py-1 text-xs font-mono text-[#eef0f5]"
                      />
                    </div>
                    {testCases.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTestCase(idx)}
                        className="text-xs text-[#7a8296] hover:text-[#fda4af] px-1"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[rgba(238,240,245,0.08)] px-5 py-3 bg-[#07080d]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#a3a9b8] hover:text-[#eef0f5]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="btn-primary rounded-lg px-4 py-1.5 text-xs disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create task'}
          </button>
        </div>
      </div>
    </div>
  )
}
