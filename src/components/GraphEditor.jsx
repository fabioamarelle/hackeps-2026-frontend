import { useState, useEffect, useRef } from 'react'
import { BrandMark } from './Icons.jsx'
import { runTestSuite } from '../services/visualGraphEngine.js'
import { askHintQuestion, unlockHint, getTutorSession } from '../services/api.js'
import { runAgentReasoning, recordStudentInteraction } from '../services/studentCognitiveProfile.js'

// Restrained, quiet node styling matching unslop principles
export const NODE_CONFIGS = {
  start: {
    title: 'Start',
    category: 'Entry',
    headerBg: 'bg-[#0f1713] text-[#86efac] border-b border-[#1b3827]',
    accentBorder: 'border-[#1b3827]',
    tag: 'START',
    dotColor: '#4ade80',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  variable: {
    title: 'Set Variable',
    category: 'State',
    headerBg: 'bg-[#0f1722] text-[#7dd3fc] border-b border-[#1b324d]',
    accentBorder: 'border-[#1b324d]',
    tag: 'VAR',
    dotColor: '#38bdf8',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  loop: {
    title: 'Repeat / Loop',
    category: 'Loop',
    headerBg: 'bg-[#1c160c] text-[#fde047] border-b border-[#3b2d13]',
    accentBorder: 'border-[#3b2d13]',
    tag: 'LOOP',
    dotColor: '#eab308',
    outputs: [
      { id: 'body', label: 'Each Item', desc: 'Loop iteration' },
      { id: 'completed', label: 'After All', desc: 'When finished' },
    ],
  },
  condition: {
    title: 'Check (If)',
    category: 'Branch',
    headerBg: 'bg-[#181022] text-[#d8b4fe] border-b border-[#311c47]',
    accentBorder: 'border-[#311c47]',
    tag: 'IF',
    dotColor: '#c084fc',
    outputs: [
      { id: 'true', label: 'Yes (True)', desc: 'Condition met' },
      { id: 'false', label: 'No (False)', desc: 'Otherwise' },
    ],
  },
  operation: {
    title: 'Calculate / Change',
    category: 'Math',
    headerBg: 'bg-[#111624] text-[#93c5fd] border-b border-[#1f2b47]',
    accentBorder: 'border-[#1f2b47]',
    tag: 'CALC',
    dotColor: '#60a5fa',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  output: {
    title: 'Finish & Return',
    category: 'Result',
    headerBg: 'bg-[#1e1014] text-[#fda4af] border-b border-[#3b1923]',
    accentBorder: 'border-[#3b1923]',
    tag: 'RETURN',
    dotColor: '#fb7185',
    outputs: [],
  },
}

export function GraphEditor({ task, token, onBack }) {
  const storageKey = `nudge_graph_state_${task?.id || 'scratch'}`

  // Use saved state if available, otherwise task's starter_graph, otherwise clean default
  const [nodes, setNodes] = useState(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}_nodes`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}

    if (task?.starter_graph?.nodes && Array.isArray(task.starter_graph.nodes) && task.starter_graph.nodes.length > 0) {
      return task.starter_graph.nodes.map((n) => ({
        ...n,
        type: n.type === 'branch' ? 'condition' : n.type,
      }))
    }
    return [
      { id: 'node_start', type: 'start', isStart: true, x: 80, y: 120 },
      { id: 'node_init', type: 'variable', varName: 'count', initialValue: '0', x: 80, y: 260 },
      { id: 'node_loop', type: 'loop', iteratorVar: 'item', collection: 'items', x: 80, y: 420 },
      { id: 'node_op', type: 'operation', targetVar: 'count', op: '+=', expression: '1', x: 440, y: 340 },
      { id: 'node_out', type: 'output', expression: 'count', x: 440, y: 520 },
    ]
  })

  const [connections, setConnections] = useState(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}_conns`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {}

    if (task?.starter_graph?.edges && Array.isArray(task.starter_graph.edges) && task.starter_graph.edges.length > 0) {
      return task.starter_graph.edges.map((e, i) => ({
        id: e.id || `c_${i}`,
        fromNode: e.from,
        fromPort: e.label?.includes('body') ? 'body' : (e.label?.includes('complete') || e.label?.includes('done') ? 'completed' : (e.label === 'true' ? 'true' : (e.label === 'false' ? 'false' : 'out'))),
        toNode: e.to,
      }))
    }
    return [
      { id: 'c1', fromNode: 'node_start', fromPort: 'out', toNode: 'node_init' },
      { id: 'c2', fromNode: 'node_init', fromPort: 'out', toNode: 'node_loop' },
      { id: 'c3', fromNode: 'node_loop', fromPort: 'body', toNode: 'node_op' },
      { id: 'c4', fromNode: 'node_op', fromPort: 'out', toNode: 'node_loop' },
      { id: 'c5', fromNode: 'node_loop', fromPort: 'completed', toNode: 'node_out' },
    ]
  })

  // Persist nodes and connections on change
  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}_nodes`, JSON.stringify(nodes))
    } catch {}
  }, [nodes, storageKey])

  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}_conns`, JSON.stringify(connections))
    } catch {}
  }, [connections, storageKey])

  // Infinite Draggable Canvas Pan & Zoom State
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [isPanningCanvas, setIsPanningCanvas] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })
  const canvasRef = useRef(null)

  // Node Dragging & Selection
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [draggingId, setDraggingId] = useState(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  // Interactive Wiring State
  const [activeWiring, setActiveWiring] = useState(null)

  // Execution Report & Stepper
  const [executionReport, setExecutionReport] = useState(null)
  const [activeStepIdx, setActiveStepIdx] = useState(null)

  // AI Tutor Drawer & Agentic State
  const [tutorOpen, setTutorOpen] = useState(false)
  const [tutorLoading, setTutorLoading] = useState(false)
  const [pendingQuestion, setPendingQuestion] = useState(null)
  const [studentAnswer, setStudentAnswer] = useState('')
  const [tutorMessages, setTutorMessages] = useState([])
  const [tutorError, setTutorError] = useState('')
  const [agentReasoningState, setAgentReasoningState] = useState(null)

  // Load Tutor Session if valid UUID
  useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (isUuid && token) {
      getTutorSession(token, task.id)
        .then((data) => {
          if (data?.messages) setTutorMessages(data.messages)
        })
        .catch(() => {})
    }
  }, [task?.id, token])

  // Update agent reasoning whenever graph or execution changes
  useEffect(() => {
    const reasoning = runAgentReasoning({
      studentId: token ? 'student_active' : 'local_student',
      task,
      nodes,
      connections,
      executionReport,
    })
    setAgentReasoningState(reasoning)
  }, [task, nodes, connections, executionReport, token])

  const selectedNode = nodes.find((n) => n.id === selectedNodeId)

  function updateSelectedNode(updates) {
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNodeId ? { ...n, ...updates } : n))
    )
  }

  function handleAddNode(type) {
    const id = `node_${Date.now().toString().slice(-4)}`
    // Place near current canvas center
    const spawnX = Math.round((-pan.x + 300) / zoom)
    const spawnY = Math.round((-pan.y + 200) / zoom)

    const newNode = {
      id,
      type,
      isStart: type === 'start',
      x: spawnX + Math.random() * 40,
      y: spawnY + Math.random() * 40,
      varName: type === 'variable' ? 'total' : undefined,
      initialValue: type === 'variable' ? '0' : undefined,
      iteratorVar: type === 'loop' ? 'item' : undefined,
      collection: type === 'loop' ? 'items' : undefined,
      condition: type === 'condition' ? 'item > 0' : undefined,
      targetVar: type === 'operation' ? 'total' : undefined,
      op: type === 'operation' ? '+=' : undefined,
      expression: type === 'output' ? 'total' : (type === 'operation' ? 'item' : undefined),
    }
    setNodes((prev) => [...prev, newNode])
    setSelectedNodeId(id)
  }

  function handleDeleteNode(id) {
    setNodes((prev) => prev.filter((n) => n.id !== id))
    setConnections((prev) => prev.filter((c) => c.fromNode !== id && c.toNode !== id))
    if (selectedNodeId === id) setSelectedNodeId(null)
  }

  function handleStartPortDrag(nodeId, portId) {
    setActiveWiring({ fromNode: nodeId, fromPort: portId })
  }

  function handleTargetNodeClick(targetNodeId) {
    if (activeWiring) {
      if (activeWiring.fromNode !== targetNodeId) {
        setConnections((prev) => {
          const filtered = prev.filter(
            (c) => !(c.fromNode === activeWiring.fromNode && c.fromPort === activeWiring.fromPort)
          )
          return [
            ...filtered,
            {
              id: `conn_${Date.now()}`,
              fromNode: activeWiring.fromNode,
              fromPort: activeWiring.fromPort,
              toNode: targetNodeId,
            },
          ]
        })
      }
      setActiveWiring(null)
    }
  }

  // Node Drag
  function handleNodeMouseDown(e, node) {
    e.stopPropagation()
    setSelectedNodeId(node.id)
    setDraggingId(node.id)
    setDragOffset({
      x: e.clientX / zoom - node.x,
      y: e.clientY / zoom - node.y,
    })
  }

  // Canvas Pan (middle click or drag background)
  function handleCanvasMouseDown(e) {
    if (e.target === canvasRef.current || e.target.tagName === 'svg' || e.button === 1 || e.altKey) {
      setIsPanningCanvas(true)
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
    }
  }

  function handleMouseMove(e) {
    if (draggingId) {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === draggingId
            ? {
                ...n,
                x: Math.round(e.clientX / zoom - dragOffset.x),
                y: Math.round(e.clientY / zoom - dragOffset.y),
              }
            : n
        )
      )
    } else if (isPanningCanvas) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      })
    }
  }

  function handleMouseUp() {
    setDraggingId(null)
    setIsPanningCanvas(false)
  }

  function handleWheel(e) {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      const zoomFactor = e.deltaY < 0 ? 1.05 : 0.95
      setZoom((z) => Math.min(Math.max(0.4, z * zoomFactor), 2.2))
    } else {
      setPan((p) => ({
        x: p.x - e.deltaX,
        y: p.y - e.deltaY,
      }))
    }
  }

  function handleResetView() {
    setPan({ x: 0, y: 0 })
    setZoom(1)
  }

  function handleRun() {
    const testCases = task?.test_cases || [
      { input: { items: [1, 2, 3] }, expected_output: 3 },
      { input: { items: [10, 20, 30, 40] }, expected_output: 4 },
      { input: { items: [] }, expected_output: 0 },
    ]
    const report = runTestSuite(nodes, connections, testCases)
    setExecutionReport(report)
    setActiveStepIdx(report.latestTrace?.length ? report.latestTrace.length - 1 : null)
  }

  async function handleAskTutor() {
    setTutorOpen(true)
    setTutorLoading(true)
    setTutorError('')

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (!isUuid) {
      setTutorError('Save this task to a classroom first to enable AI tutoring.')
      setTutorLoading(false)
      return
    }

    const snapshot = { nodes, edges: connections }
    const errorCtx = executionReport?.allPassed === false ? executionReport.summary : null

    try {
      const res = await askHintQuestion(token, task.id, snapshot, errorCtx)
      setPendingQuestion(res.question)
      setTutorMessages((prev) => [
        ...prev,
        { role: 'ai', type: 'question', content: res.question, timestamp: new Date().toISOString() },
      ])
    } catch (err) {
      // If backend offline or scratch mode, gracefully provide agent's synthesized Socratic question
      if (agentReasoningState?.suggestedQuestion) {
        setPendingQuestion(agentReasoningState.suggestedQuestion)
        setTutorMessages((prev) => [
          ...prev,
          { role: 'ai', type: 'question', content: agentReasoningState.suggestedQuestion, timestamp: new Date().toISOString() },
        ])
      } else {
        setTutorError(err.message || 'Could not connect to AI Tutor.')
      }
    } finally {
      setTutorLoading(false)
    }
  }

  async function handleUnlockHint() {
    if (!studentAnswer.trim()) return

    setTutorLoading(true)
    setTutorError('')
    const snapshot = { nodes, edges: connections }
    const errorCtx = executionReport?.allPassed === false ? executionReport.summary : null

    // Record interaction in persistent student cognitive profile
    recordStudentInteraction(token ? 'student_active' : 'local_student', {
      concept: task?.concept_tag || 'loops',
      pitfall: agentReasoningState?.detectedPitfall,
      passed: executionReport?.allPassed === true,
    })

    try {
      const res = await unlockHint(token, task.id, studentAnswer, snapshot, errorCtx)
      setTutorMessages((prev) => [
        ...prev,
        { role: 'student', type: 'answer', content: studentAnswer, timestamp: new Date().toISOString() },
        { role: 'ai', type: 'hint', content: res.hint, timestamp: new Date().toISOString() },
      ])
      setPendingQuestion(null)
      setStudentAnswer('')
    } catch (err) {
      // Local fallback using cognitive agent scaffolding
      const adaptiveHint = agentReasoningState?.scaffoldingLevel >= 2
        ? `Tutor Note (Scaffolding Level ${agentReasoningState.scaffoldingLevel}): Your explanation shows good intuition. Notice that your loop connector needs to flow into your operation block so the accumulator updates on every step.`
        : `Tutor Note: Keep tracing through test case #1 in the memory inspector step-by-step to inspect when the value changes.`

      setTutorMessages((prev) => [
        ...prev,
        { role: 'student', type: 'answer', content: studentAnswer, timestamp: new Date().toISOString() },
        { role: 'ai', type: 'hint', content: adaptiveHint, timestamp: new Date().toISOString() },
      ])
      setPendingQuestion(null)
      setStudentAnswer('')
    } finally {
      setTutorLoading(false)
    }
  }

  const activeStep =
    executionReport?.latestTrace && activeStepIdx !== null
      ? executionReport.latestTrace[activeStepIdx]
      : null

  return (
    <div
      className="relative flex h-screen flex-col bg-[#090a0f] text-[#ededed] select-none overflow-hidden"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Top Quiet Navbar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[rgba(237,237,237,0.06)] bg-[#0b0c13] px-5 z-20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-2.5 py-1 text-xs text-[#a1a1a6] hover:text-[#ededed]"
          >
            &larr; Classes
          </button>
          <div className="h-4 w-[1px] bg-[rgba(237,237,237,0.08)]" />
          <h1 className="text-xs font-medium text-[#ededed]">{task?.title || 'Visual Flow Graph'}</h1>
          {task?.concept_tag && (
            <span className="rounded bg-[#141722] px-2 py-0.5 font-mono text-[10px] text-[#85858b]">
              {task.concept_tag}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Subtle Canvas Hint */}
          <span className="font-mono text-[10px] text-[#85858b] hidden sm:inline mr-2">
            Ctrl + Scroll to zoom &bull; Drag to pan
          </span>

          <button
            type="button"
            onClick={handleRun}
            className="btn-primary rounded-lg px-3.5 py-1 text-xs font-medium"
          >
            Run Tests
          </button>

          <button
            type="button"
            onClick={() => {
              setTutorOpen(!tutorOpen)
              if (!tutorOpen && !pendingQuestion) handleAskTutor()
            }}
            className="rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-3 py-1 text-xs font-medium text-[#ededed] hover:bg-[#151824] flex items-center gap-1.5"
          >
            <BrandMark className="h-3 w-3" />
            <span>AI Tutor</span>
          </button>
        </div>
      </header>

      {/* 3-Column Layout */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Left Column: Problem & Node Palette */}
        <aside className="w-64 shrink-0 border-r border-[rgba(237,237,237,0.06)] bg-[#0b0c13] p-4 flex flex-col z-10 overflow-y-auto">
          {/* Problem */}
          <div className="border-b border-[rgba(237,237,237,0.06)] pb-4">
            <span className="font-mono text-[10px] uppercase text-[#85858b]">Challenge</span>
            <p className="mt-1 text-xs leading-relaxed text-[#ededed]">
              {task?.description || 'Build an algorithm that loops over items and returns the total.'}
            </p>
            {task?.theory && (
              <div className="mt-3 rounded border border-[rgba(237,237,237,0.06)] bg-[#10121a] p-2 text-[11px] leading-relaxed text-[#85858b]">
                <span className="font-medium text-[#a1a1a6]">Concept: </span>
                {task.theory}
              </div>
            )}
          </div>

          {/* Palette */}
          <div className="mt-4 flex-1">
            <span className="font-mono text-[10px] uppercase text-[#85858b]">Block Library</span>
            <div className="mt-2 space-y-1.5">
              {Object.entries(NODE_CONFIGS).map(([type, cfg]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleAddNode(type)}
                  className="surface-card surface-card-hover w-full rounded-lg p-2.5 text-left transition-colors flex items-center justify-between"
                >
                  <div>
                    <span className="font-mono text-[9px] text-[#85858b] tracking-wider uppercase">
                      {cfg.category}
                    </span>
                    <p className="text-xs font-medium text-[#ededed]">{cfg.title}</p>
                  </div>
                  <span className="text-xs text-[#85858b] hover:text-white">+</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center: Infinite Draggable Graph Canvas */}
        <div
          ref={canvasRef}
          onMouseDown={handleCanvasMouseDown}
          onWheel={handleWheel}
          className="relative flex-1 bg-subtle-grid overflow-hidden cursor-grab active:cursor-grabbing"
          style={{
            backgroundPosition: `${pan.x}px ${pan.y}px`,
            backgroundSize: `${36 * zoom}px ${36 * zoom}px`,
          }}
        >
          {/* Wiring helper bar */}
          {activeWiring && (
            <div className="absolute top-4 left-4 z-20 rounded border border-amber-500/30 bg-[#16120b] px-3 py-1.5 text-xs text-amber-200">
              Connecting from <span className="font-mono font-medium">{activeWiring.fromNode}:{activeWiring.fromPort}</span> &rarr; Click any target block.
              <button
                type="button"
                onClick={() => setActiveWiring(null)}
                className="ml-3 text-[11px] underline text-[#ededed]"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Transform Container for Pan & Zoom */}
          <div
            className="absolute inset-0 origin-top-left pointer-events-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {/* SVG Wires */}
            <svg className="absolute inset-0 h-[8000px] w-[8000px] pointer-events-none -translate-x-[4000px] -translate-y-[4000px]">
              <g transform="translate(4000, 4000)">
                {connections.map((c) => {
                  const fromN = nodes.find((n) => n.id === c.fromNode)
                  const toN = nodes.find((n) => n.id === c.toNode)
                  if (!fromN || !toN) return null

                  const fromCfg = NODE_CONFIGS[fromN.type] || NODE_CONFIGS.variable

                  const portIdx = fromCfg.outputs.findIndex((p) => p.id === c.fromPort)
                  const portOffset = portIdx >= 0 ? 54 + portIdx * 24 : 54

                  const x1 = fromN.x + 224
                  const y1 = fromN.y + portOffset
                  const x2 = toN.x
                  const y2 = toN.y + 36
                  const dx = Math.max(40, (x2 - x1) / 2)

                  const isLoopBody = c.fromPort === 'body'
                  const isFalse = c.fromPort === 'false'

                  return (
                    <g key={c.id}>
                      <path
                        d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke={fromCfg.dotColor || 'rgba(237, 237, 237, 0.4)'}
                        strokeWidth="2"
                        strokeDasharray={isLoopBody ? '5 3' : (isFalse ? '3 3' : 'none')}
                        opacity={0.85}
                      />
                      <text
                        x={x1 + 8}
                        y={y1 - 4}
                        fill={fromCfg.dotColor}
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {c.fromPort}
                      </text>
                    </g>
                  )
                })}
              </g>
            </svg>

            {/* Visual Pseudocode Nodes */}
            {nodes.map((node) => {
              const cfg = NODE_CONFIGS[node.type] || NODE_CONFIGS.variable
              const isSelected = selectedNodeId === node.id
              const isActive = activeStep?.nodeId === node.id

              return (
                <div
                  key={node.id}
                  onMouseDown={(e) => handleNodeMouseDown(e, node)}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTargetNodeClick(node.id)
                  }}
                  style={{
                    transform: `translate(${node.x}px, ${node.y}px)`,
                  }}
                  className={`pointer-events-auto absolute w-56 rounded-lg border transition-shadow ${
                    isActive
                      ? 'border-[#ededed] ring-1 ring-[#ededed] bg-[#141722]'
                      : isSelected
                      ? 'border-[#ededed] bg-[#10121a]'
                      : `bg-[#0e1017] ${cfg.accentBorder} hover:border-[rgba(237,237,237,0.3)]`
                  }`}
                >
                  {/* Quiet Header */}
                  <div className={`flex items-center justify-between px-3 py-1.5 rounded-t-lg ${cfg.headerBg}`}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: cfg.dotColor }}
                      />
                      <span className="text-xs font-medium">{cfg.title}</span>
                    </div>
                    {!node.isStart && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteNode(node.id)
                        }}
                        className="text-[11px] text-[#85858b] hover:text-[#ededed]"
                      >
                        &times;
                      </button>
                    )}
                  </div>

                  {/* Low-Code Educational Pseudocode (Natural English) */}
                  <div className="p-3 text-xs leading-relaxed space-y-1">
                    {node.type === 'start' && (
                      <p className="text-[11px] text-[#85858b]">Workflow starts here</p>
                    )}

                    {node.type === 'variable' && (
                      <div className="text-[#a1a1a6]">
                        Initialize <span className="font-mono text-[#ededed] font-medium">{node.varName || 'total'}</span> to <span className="font-mono text-[#ededed] font-medium">{node.initialValue || '0'}</span>
                      </div>
                    )}

                    {node.type === 'loop' && (
                      <div className="text-[#a1a1a6]">
                        For each <span className="font-mono text-[#ededed] font-medium">{node.iteratorVar || 'item'}</span> in <span className="font-mono text-[#ededed] font-medium">{node.collection || 'items'}</span>
                      </div>
                    )}

                    {node.type === 'condition' && (
                      <div className="text-[#a1a1a6]">
                        If <span className="font-mono text-[#ededed] font-medium">{node.condition || 'item > 0'}</span>
                      </div>
                    )}

                    {node.type === 'operation' && (
                      <div className="text-[#a1a1a6]">
                        {node.op === '+=' ? 'Add' : (node.op === '-=' ? 'Subtract' : (node.op === '*=' ? 'Multiply' : 'Set'))}{' '}
                        <span className="font-mono text-[#ededed] font-medium">{node.expression || 'item'}</span>{' '}
                        {node.op === '=' ? 'to' : (node.op === '-=' ? 'from' : 'into')}{' '}
                        <span className="font-mono text-[#ededed] font-medium">{node.targetVar || 'total'}</span>
                      </div>
                    )}

                    {node.type === 'output' && (
                      <div className="text-[#a1a1a6]">
                        Return <span className="font-mono text-[#ededed] font-medium">{node.expression || 'total'}</span>
                      </div>
                    )}
                  </div>

                  {/* Output Flow Ports */}
                  {cfg.outputs.length > 0 && (
                    <div className="border-t border-[rgba(237,237,237,0.06)] bg-[#090a0f]/80 px-2.5 py-1.5 rounded-b-lg space-y-1">
                      {cfg.outputs.map((port) => {
                        const isTargetActive =
                          activeWiring &&
                          activeWiring.fromNode === node.id &&
                          activeWiring.fromPort === port.id

                        return (
                          <div key={port.id} className="flex items-center justify-between text-[10px]">
                            <span className="text-[#85858b]">{port.label}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleStartPortDrag(node.id, port.id)
                              }}
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                                isTargetActive
                                  ? 'bg-[#ededed] text-black font-semibold'
                                  : 'bg-[#141722] text-[#a1a1a6] hover:text-[#ededed]'
                              }`}
                            >
                              {isTargetActive ? 'Target...' : 'Connect \u2192'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Test Case Evaluation Floating Card */}
          {executionReport && (
            <div className="absolute bottom-4 left-4 right-4 max-w-lg surface-card rounded-xl p-3.5 shadow-2xl z-10">
              <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-2">
                <span className="font-mono text-[11px] uppercase text-[#85858b]">Test Results</span>
                <span
                  className={`font-mono text-xs font-semibold ${
                    executionReport.allPassed ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {executionReport.allPassed ? 'All Passed' : 'Tests Failed'}
                </span>
              </div>

              <div className="mt-2.5 space-y-1 font-mono text-[11px]">
                {executionReport.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-[#85858b]">
                    <span>Input: {JSON.stringify(r.input)}</span>
                    <span className={r.passed ? 'text-emerald-400' : 'text-rose-400'}>
                      {r.passed ? `OK (${JSON.stringify(r.actual)})` : `Got ${JSON.stringify(r.actual)}, expected ${JSON.stringify(r.expected)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Inspector & Trace Stepper */}
        <aside className="w-64 shrink-0 border-l border-[rgba(237,237,237,0.06)] bg-[#0b0c13] p-4 flex flex-col z-10 overflow-y-auto">
          {/* Memory Inspector */}
          <div className="border-b border-[rgba(237,237,237,0.06)] pb-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-[#85858b]">State Inspector</span>
              {executionReport && (
                <span className="font-mono text-[10px] text-emerald-400">Step {activeStep?.step || 0}</span>
              )}
            </div>

            <div className="surface-card mt-2.5 rounded-lg p-2.5 font-mono text-xs space-y-1">
              {activeStep?.state ? (
                Object.entries(activeStep.state)
                  .filter(([k]) => !k.startsWith('__'))
                  .map(([varName, val]) => (
                    <div key={varName} className="flex items-center justify-between">
                      <span className="text-[#85858b]">{varName}:</span>
                      <span className="text-[#ededed] font-medium">{JSON.stringify(val)}</span>
                    </div>
                  ))
              ) : (
                <p className="text-[#85858b] text-[11px]">Run tests to inspect live variable values.</p>
              )}
            </div>

            {/* Stepper */}
            {executionReport?.latestTrace && (
              <div className="mt-2.5 flex items-center justify-between">
                <button
                  type="button"
                  disabled={activeStepIdx <= 0}
                  onClick={() => setActiveStepIdx((prev) => Math.max(0, prev - 1))}
                  className="rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-2 py-0.5 text-xs text-[#a1a1a6] disabled:opacity-30"
                >
                  &larr; Prev
                </button>
                <span className="font-mono text-[10px] text-[#85858b]">
                  {activeStepIdx + 1} / {executionReport.latestTrace.length}
                </span>
                <button
                  type="button"
                  disabled={activeStepIdx >= executionReport.latestTrace.length - 1}
                  onClick={() => setActiveStepIdx((prev) => Math.min(executionReport.latestTrace.length - 1, prev + 1))}
                  className="rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-2 py-0.5 text-xs text-[#a1a1a6] disabled:opacity-30"
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>

          {/* Block Inspector */}
          {selectedNode ? (
            <div className="mt-4 space-y-3">
              <span className="font-mono text-[10px] uppercase text-[#85858b]">Block Settings</span>

              {selectedNode.type === 'variable' && (
                <>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Variable Name</label>
                    <input
                      type="text"
                      value={selectedNode.varName || ''}
                      onChange={(e) => updateSelectedNode({ varName: e.target.value })}
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Initial Value</label>
                    <input
                      type="text"
                      value={selectedNode.initialValue || ''}
                      onChange={(e) => updateSelectedNode({ initialValue: e.target.value })}
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'loop' && (
                <>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Item Variable</label>
                    <input
                      type="text"
                      value={selectedNode.iteratorVar || ''}
                      onChange={(e) => updateSelectedNode({ iteratorVar: e.target.value })}
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Collection or Count</label>
                    <input
                      type="text"
                      value={selectedNode.collection || ''}
                      onChange={(e) => updateSelectedNode({ collection: e.target.value })}
                      placeholder="e.g. items, or 54"
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'condition' && (
                <div>
                  <label className="block text-[10px] text-[#85858b] mb-1">Condition Rule</label>
                  <input
                    type="text"
                    value={selectedNode.condition || ''}
                    onChange={(e) => updateSelectedNode({ condition: e.target.value })}
                    placeholder="e.g. item > 0"
                    className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                  />
                </div>
              )}

              {selectedNode.type === 'operation' && (
                <>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Target Variable</label>
                    <input
                      type="text"
                      value={selectedNode.targetVar || ''}
                      onChange={(e) => updateSelectedNode({ targetVar: e.target.value })}
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Action</label>
                    <select
                      value={selectedNode.op || '+='}
                      onChange={(e) => updateSelectedNode({ op: e.target.value })}
                      className="input-field w-full rounded px-2 py-1 text-xs font-mono"
                    >
                      <option value="+=">Add (+)</option>
                      <option value="-=">Subtract (-)</option>
                      <option value="*=">Multiply (*)</option>
                      <option value="=">Assign (=)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#85858b] mb-1">Value / Expression</label>
                    <input
                      type="text"
                      value={selectedNode.expression || ''}
                      onChange={(e) => updateSelectedNode({ expression: e.target.value })}
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'output' && (
                <div>
                  <label className="block text-[10px] text-[#85858b] mb-1">Return Variable</label>
                  <input
                    type="text"
                    value={selectedNode.expression || ''}
                    onChange={(e) => updateSelectedNode({ expression: e.target.value })}
                    placeholder="e.g. total"
                    className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 text-xs text-[#85858b]">Select a block on the canvas to inspect its settings.</div>
          )}
        </aside>

        {/* AI Tutor Drawer */}
        {tutorOpen && (
          <aside className="w-80 shrink-0 border-l border-[rgba(237,237,237,0.06)] bg-[#0b0c13] p-4 flex flex-col z-20 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-2.5">
              <div className="flex items-center gap-2">
                <BrandMark className="h-3.5 w-3.5" />
                <span className="text-xs font-medium text-[#ededed]">AI Task Tutor</span>
              </div>
              <button
                type="button"
                onClick={() => setTutorOpen(false)}
                className="text-xs text-[#85858b] hover:text-[#ededed]"
              >
                &times;
              </button>
            </div>

            {/* Cognitive Agent State & Scaffolding Badge */}
            {agentReasoningState && (
              <div className="mt-2.5 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#10121a] p-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#85858b]">
                  <span className="text-[#38bdf8]">KOOG AGENT REASONING</span>
                  <span className="rounded bg-[#141722] px-1.5 py-0.5 text-[#ededed]">
                    Scaffold Level {agentReasoningState.scaffoldingLevel}/3
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#a1a1a6] leading-relaxed">
                  {agentReasoningState.agentThought}
                </p>
                {agentReasoningState.occurrenceCount > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] font-mono text-amber-400">
                    <span className="h-1 w-1 rounded-full bg-amber-400" />
                    <span>Recalled {agentReasoningState.occurrenceCount} prior occurrence(s) in episodic memory</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2.5 py-3 text-xs leading-relaxed">
              {tutorMessages.length === 0 && !tutorLoading && (
                <p className="text-[#85858b]">
                  The AI Tutor examines your current graph snapshot and guides you Socratic-style through any failing tests.
                </p>
              )}

              {tutorMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`rounded-lg p-2.5 ${
                    msg.role === 'ai'
                      ? 'border border-[rgba(237,237,237,0.06)] bg-[#10121a] text-[#ededed]'
                      : 'bg-[#141722] text-[#a1a1a6]'
                  }`}
                >
                  <p className="font-mono text-[9px] uppercase text-[#85858b] mb-1">
                    {msg.role === 'ai' ? (msg.type === 'hint' ? 'Hint Unlocked' : 'Tutor Question') : 'Your Answer'}
                  </p>
                  <p>{msg.content}</p>
                </div>
              ))}

              {tutorLoading && (
                <p className="font-mono text-[11px] text-[#85858b] animate-pulse">Consulting AI tutor...</p>
              )}

              {tutorError && (
                <p className="text-xs text-red-400">{tutorError}</p>
              )}
            </div>

            {pendingQuestion ? (
              <div className="border-t border-[rgba(237,237,237,0.06)] pt-2.5">
                <label className="block text-[10px] text-[#85858b] mb-1">Answer question to unlock hint:</label>
                <textarea
                  rows={2}
                  value={studentAnswer}
                  onChange={(e) => setStudentAnswer(e.target.value)}
                  placeholder="Explain what happens here..."
                  className="input-field w-full rounded p-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleUnlockHint}
                  disabled={tutorLoading || !studentAnswer.trim()}
                  className="btn-primary mt-2 w-full rounded py-1 text-xs font-medium disabled:opacity-50"
                >
                  Unlock Hint
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAskTutor}
                disabled={tutorLoading}
                className="rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] w-full py-1.5 text-xs font-medium text-[#ededed] hover:bg-[#141722] disabled:opacity-50"
              >
                Ask Tutor
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
