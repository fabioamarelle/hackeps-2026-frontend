import { useState, useEffect, useRef } from 'react'
import { BrandMark, Icon } from './Icons.jsx'
import { runTestSuite } from '../services/visualGraphEngine.js'
import { askHintQuestion, unlockHint, getTutorSession, recordTaskExecution, getTaskDraft, saveTaskDraft } from '../services/api.js'
import { runAgentReasoning, recordStudentInteraction } from '../services/studentCognitiveProfile.js'

export const NODE_CONFIGS = {
  start: {
    title: 'Start',
    category: 'Entry',
    headerBg: 'bg-[#111c16] text-[#86efac] border-b border-[#1b3827]',
    accentBorder: 'border-[#1b3827]',
    dotColor: '#4ade80',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  variable: {
    title: 'Variable',
    category: 'State',
    headerBg: 'bg-[#101926] text-[#7dd3fc] border-b border-[#1b324d]',
    accentBorder: 'border-[#1b324d]',
    dotColor: '#38bdf8',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  loop: {
    title: 'For Loop',
    category: 'Control Flow',
    headerBg: 'bg-[#1e1910] text-[#fde047] border-b border-[#3b2d13]',
    accentBorder: 'border-[#3b2d13]',
    dotColor: '#eab308',
    outputs: [
      { id: 'body', label: 'Loop body', desc: 'Each item' },
      { id: 'completed', label: 'Completed', desc: 'When finished' },
    ],
  },
  condition: {
    title: 'Branch (If)',
    category: 'Logic',
    headerBg: 'bg-[#1a1324] text-[#d8b4fe] border-b border-[#311c47]',
    accentBorder: 'border-[#311c47]',
    dotColor: '#c084fc',
    outputs: [
      { id: 'true', label: 'True', desc: 'Condition met' },
      { id: 'false', label: 'False', desc: 'Otherwise' },
    ],
  },
  operation: {
    title: 'Calculate',
    category: 'Math',
    headerBg: 'bg-[#121929] text-[#93c5fd] border-b border-[#1f2b47]',
    accentBorder: 'border-[#1f2b47]',
    dotColor: '#60a5fa',
    outputs: [{ id: 'out', label: 'Flow' }],
  },
  output: {
    title: 'Return Output',
    category: 'Result',
    headerBg: 'bg-[#211319] text-[#fda4af] border-b border-[#3b1923]',
    accentBorder: 'border-[#3b1923]',
    dotColor: '#fb7185',
    outputs: [],
  },
}

export function GraphEditor({ task, token, onBack, onSolved }) {
  const storageKey = `nudge_graph_state_${task?.id || 'scratch'}`

  // Helper: ensure nodes always have non-zero positions with safe auto-layout if at 0,0
  function normalizeNodes(nodeList) {
    if (!Array.isArray(nodeList)) return []
    return nodeList.map((n, idx) => {
      let x = typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : 0
      let y = typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : 0
      // If node is at 0,0, assign a readable cascaded coordinate so it doesn't bunch or become unclickable
      if (x === 0 && y === 0) {
        x = 240 + (idx % 3) * 260
        y = 160 + Math.floor(idx / 3) * 180
      }
      return {
        ...n,
        x,
        y,
        type: n.type === 'branch' ? 'condition' : n.type,
      }
    })
  }

  // 1. Nodes state: Student begins with clean starter template or start node, not solved code
  const [nodes, setNodes] = useState(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}_nodes`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return normalizeNodes(parsed)
      }
    } catch {}

    if (task?.starter_graph?.nodes && Array.isArray(task.starter_graph.nodes) && task.starter_graph.nodes.length > 0) {
      return normalizeNodes(task.starter_graph.nodes)
    }
    // Clean default: Only the entry node to start construction
    return [
      { id: 'node_start', type: 'start', isStart: true, x: 260, y: 160 },
    ]
  })

  // 2. Connections state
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
    return []
  })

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

  // Sync draft to backend on edit (debounced) so students can leave and return seamlessly
  useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (!isUuid || !token) return

    const timer = setTimeout(() => {
      saveTaskDraft(token, task.id, { nodes, edges: connections }).catch(() => {
        // Non-blocking background draft save
      })
    }, 1500)

    return () => clearTimeout(timer)
  }, [nodes, connections, task?.id, token])

  // Fetch saved draft from backend on mount if available
  useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (!isUuid || !token) return

    getTaskDraft(token, task.id)
      .then((draft) => {
        if (draft?.graph?.nodes && Array.isArray(draft.graph.nodes) && draft.graph.nodes.length > 0) {
          // If local storage didn't already have newer data, restore remote draft
          const localSaved = localStorage.getItem(`${storageKey}_nodes`)
          if (!localSaved) {
            setNodes(normalizeNodes(draft.graph.nodes))
            if (Array.isArray(draft.graph.edges)) {
              setConnections(draft.graph.edges)
            }
          }
        }
      })
      .catch(() => {})
  }, [task?.id, token])

  // Canvas Viewport Pan & Zoom: Default pan offsets comfortably into view so nodes are centered
  const [pan, setPan] = useState({ x: 120, y: 80 })
  const [zoom, setZoom] = useState(1)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })
  const canvasRef = useRef(null)

  // Selection & Wire Editing
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [selectedWireId, setSelectedWireId] = useState(null)
  const [draggingNodeId, setDraggingNodeId] = useState(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  // Node Resizing State
  const [resizingNode, setResizingNode] = useState(null) // { id, startW, startH, startX, startY }

  // Sidebar Dimensions & Resizing State (LeetCode-style customizable layout)
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(240)
  const [rightSidebarWidth, setRightSidebarWidth] = useState(240)
  const [resizingSidebar, setResizingSidebar] = useState(null) // 'left' | 'right'

  // Interactive Wiring State
  const [activeWiring, setActiveWiring] = useState(null)
  const [activeTab, setActiveTab] = useState('tests') // 'library' | 'tests'
  const [selectedTestCaseIdx, setSelectedTestCaseIdx] = useState(0)

  // Tablet Responsive Collapsible Panels
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  // Execution Report & Stepper
  const [executionReport, setExecutionReport] = useState(null)
  const [activeStepIdx, setActiveStepIdx] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackSpeed, setPlaybackSpeed] = useState(600) // ms per step

  // AI Tutor Drawer
  const [tutorOpen, setTutorOpen] = useState(false)
  const [tutorLoading, setTutorLoading] = useState(false)
  const [pendingQuestion, setPendingQuestion] = useState(null)
  const [studentAnswer, setStudentAnswer] = useState('')
  const [tutorMessages, setTutorMessages] = useState([])
  const [tutorError, setTutorError] = useState('')
  const [agentReasoningState, setAgentReasoningState] = useState(null)

  // Native non-passive touch & pointer gestures: 1-finger pan on canvas, 2-finger pinch zoom, wheel zoom
  const panRef = useRef(pan)
  const zoomRef = useRef(zoom)
  useEffect(() => {
    panRef.current = pan
  }, [pan])
  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    let pinchState = null // { initialDist, initialZoom, midX, midY, panX, panY }

    function getDistance(t1, t2) {
      const dx = t1.clientX - t2.clientX
      const dy = t1.clientY - t2.clientY
      return Math.hypot(dx, dy)
    }

    function onTouchStartHandler(e) {
      if (e.touches.length === 2) {
        e.preventDefault()
        e.stopPropagation()
        const t1 = e.touches[0]
        const t2 = e.touches[1]
        const rect = el.getBoundingClientRect()
        const clientMidX = (t1.clientX + t2.clientX) / 2
        const clientMidY = (t1.clientY + t2.clientY) / 2

        pinchState = {
          initialDist: getDistance(t1, t2),
          initialZoom: zoomRef.current,
          midX: clientMidX - rect.left,
          midY: clientMidY - rect.top,
          panX: panRef.current.x,
          panY: panRef.current.y,
        }
      }
    }

    function onTouchMoveHandler(e) {
      if (e.touches.length === 2) {
        e.preventDefault()
        e.stopPropagation()
        if (!pinchState) {
          const t1 = e.touches[0]
          const t2 = e.touches[1]
          const rect = el.getBoundingClientRect()
          const clientMidX = (t1.clientX + t2.clientX) / 2
          const clientMidY = (t1.clientY + t2.clientY) / 2

          pinchState = {
            initialDist: getDistance(t1, t2),
            initialZoom: zoomRef.current,
            midX: clientMidX - rect.left,
            midY: clientMidY - rect.top,
            panX: panRef.current.x,
            panY: panRef.current.y,
          }
          return
        }

        const currentDist = getDistance(e.touches[0], e.touches[1])
        if (currentDist > 0 && pinchState.initialDist > 0) {
          const scale = currentDist / pinchState.initialDist
          const targetZoom = Math.min(Math.max(0.35, pinchState.initialZoom * scale), 2.5)

          // Smooth origin-anchored zoom calculation
          const zoomRatio = targetZoom / pinchState.initialZoom
          const newPanX = pinchState.midX - (pinchState.midX - pinchState.panX) * zoomRatio
          const newPanY = pinchState.midY - (pinchState.midY - pinchState.panY) * zoomRatio

          setZoom(targetZoom)
          setPan({ x: Math.round(newPanX), y: Math.round(newPanY) })
        }
      }
    }

    function onTouchEndHandler(e) {
      if (e.touches.length < 2) {
        pinchState = null
      }
    }

    // iOS Safari GestureEvent API fallback (built-in pinch gesture event)
    function onGestureStart(e) {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      pinchState = {
        initialDist: 100,
        initialZoom: zoomRef.current,
        midX: (e.clientX ?? rect.width / 2) - rect.left,
        midY: (e.clientY ?? rect.height / 2) - rect.top,
        panX: panRef.current.x,
        panY: panRef.current.y,
      }
    }

    function onGestureChange(e) {
      e.preventDefault()
      if (pinchState && e.scale) {
        const targetZoom = Math.min(Math.max(0.35, pinchState.initialZoom * e.scale), 2.5)
        const zoomRatio = targetZoom / pinchState.initialZoom
        const newPanX = pinchState.midX - (pinchState.midX - pinchState.panX) * zoomRatio
        const newPanY = pinchState.midY - (pinchState.midY - pinchState.panY) * zoomRatio

        setZoom(targetZoom)
        setPan({ x: Math.round(newPanX), y: Math.round(newPanY) })
      }
    }

    function onGestureEnd(e) {
      pinchState = null
    }

    function onWheelHandler(e) {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) {
        // Zoom centered on cursor
        const rect = el.getBoundingClientRect()
        const mouseX = e.clientX - rect.left
        const mouseY = e.clientY - rect.top

        const zoomDelta = e.deltaY < 0 ? 1.08 : 0.92
        setZoom((prevZoom) => {
          const nextZoom = Math.min(Math.max(0.35, prevZoom * zoomDelta), 2.5)
          // Adjust pan so point under cursor remains stable
          setPan((prevPan) => ({
            x: mouseX - (mouseX - prevPan.x) * (nextZoom / prevZoom),
            y: mouseY - (mouseY - prevPan.y) * (nextZoom / prevZoom),
          }))
          return nextZoom
        })
      } else {
        // Pan
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }))
      }
    }

    el.addEventListener('wheel', onWheelHandler, { passive: false })
    el.addEventListener('touchstart', onTouchStartHandler, { passive: false })
    el.addEventListener('touchmove', onTouchMoveHandler, { passive: false })
    el.addEventListener('touchend', onTouchEndHandler, { passive: false })
    el.addEventListener('touchcancel', onTouchEndHandler, { passive: false })

    // iOS Gesture Events
    el.addEventListener('gesturestart', onGestureStart, { passive: false })
    el.addEventListener('gesturechange', onGestureChange, { passive: false })
    el.addEventListener('gestureend', onGestureEnd, { passive: false })

    return () => {
      el.removeEventListener('wheel', onWheelHandler)
      el.removeEventListener('touchstart', onTouchStartHandler)
      el.removeEventListener('touchmove', onTouchMoveHandler)
      el.removeEventListener('touchend', onTouchEndHandler)
      el.removeEventListener('touchcancel', onTouchEndHandler)
      el.removeEventListener('gesturestart', onGestureStart)
      el.removeEventListener('gesturechange', onGestureChange)
      el.removeEventListener('gestureend', onGestureEnd)
    }
  }, [])

  // Keyboard shortcut to delete selected wire or node
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedWireId) {
          setConnections((prev) => prev.filter((c) => c.id !== selectedWireId))
          setSelectedWireId(null)
        } else if (selectedNodeId) {
          const node = nodes.find((n) => n.id === selectedNodeId)
          if (node && !node.isStart) {
            handleDeleteNode(selectedNodeId)
          }
        }
      } else if (e.key === 'Escape') {
        setActiveWiring(null)
        setSelectedWireId(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedWireId, selectedNodeId, nodes])

  // Currently active trace for debugger playback (based on selectedTestCaseIdx)
  const currentTestCaseTrace =
    (executionReport?.results?.[selectedTestCaseIdx]?.executionTrace) ||
    executionReport?.latestTrace ||
    []

  // Playback timer for animated execution
  useEffect(() => {
    let timer = null
    if (isPlaying && currentTestCaseTrace.length > 0) {
      const traceLen = currentTestCaseTrace.length
      timer = setInterval(() => {
        setActiveStepIdx((prev) => {
          if (prev === null || prev >= traceLen - 1) {
            setIsPlaying(false)
            return prev
          }
          return prev + 1
        })
      }, playbackSpeed)
    }
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [isPlaying, currentTestCaseTrace, playbackSpeed])

  // Update Agent Reasoning State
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

  function updateNodeField(nodeId, updates) {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, ...updates } : n))
    )
  }

  function handleAddNode(type) {
    const id = `node_${Date.now().toString().slice(-4)}`
    const spawnX = Math.round((-pan.x + 280) / zoom)
    const spawnY = Math.round((-pan.y + 180) / zoom)

    const newNode = {
      id,
      type,
      isStart: type === 'start',
      x: spawnX + Math.random() * 30,
      y: spawnY + Math.random() * 30,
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
    setSelectedWireId(null)
  }

  function handleDeleteNode(id) {
    setNodes((prev) => prev.filter((n) => n.id !== id))
    setConnections((prev) => prev.filter((c) => c.fromNode !== id && c.toNode !== id))
    if (selectedNodeId === id) setSelectedNodeId(null)
  }

  function handleStartPortDrag(nodeId, portId) {
    setActiveWiring({ fromNode: nodeId, fromPort: portId })
    setSelectedWireId(null)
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

  function handleNodePointerDown(e, node) {
    e.stopPropagation()
    setSelectedNodeId(node.id)
    setSelectedWireId(null)
    setRightSidebarOpen(true) // Open block settings drawer automatically on tablet selection
    setDraggingNodeId(node.id)
    const rect = canvasRef.current?.getBoundingClientRect()
    const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX) ?? 0
    const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY) ?? 0
    const mouseX = rect ? clientX - rect.left : clientX
    const mouseY = rect ? clientY - rect.top : clientY
    setDragOffset({
      x: (mouseX - pan.x) / zoom - node.x,
      y: (mouseY - pan.y) / zoom - node.y,
    })
  }

  function handleCanvasPointerDown(e) {
    if (e.touches && e.touches.length > 1) {
      // 2 or more touches -> pinch zoom handles this, do not enter single-touch pan
      setIsPanning(false)
      return
    }
    if (e.target === canvasRef.current || e.target.tagName === 'svg' || e.button === 1 || e.altKey || e.pointerType === 'touch') {
      setIsPanning(true)
      setSelectedWireId(null)
      const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX) ?? 0
      const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY) ?? 0
      setPanStart({ x: clientX - pan.x, y: clientY - pan.y })
    }
  }

  function handlePointerMove(e) {
    if (e.touches && e.touches.length > 1) {
      // Multi-touch active: abort single-finger pan or drag
      setIsPanning(false)
      setDraggingNodeId(null)
      return
    }

    const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX) ?? 0
    const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY) ?? 0

    if (resizingSidebar === 'left') {
      const newW = Math.max(160, Math.min(480, clientX))
      setLeftSidebarWidth(newW)
    } else if (resizingSidebar === 'right') {
      const newW = Math.max(160, Math.min(480, window.innerWidth - clientX))
      setRightSidebarWidth(newW)
    } else if (resizingNode) {
      const deltaX = (clientX - resizingNode.startX) / zoom
      const deltaY = (clientY - resizingNode.startY) / zoom
      const nextW = Math.max(180, Math.min(600, Math.round(resizingNode.startW + deltaX)))
      const nextH = Math.max(80, Math.min(500, Math.round(resizingNode.startH + deltaY)))
      setNodes((prev) =>
        prev.map((n) => (n.id === resizingNode.id ? { ...n, width: nextW, height: nextH } : n))
      )
    } else if (draggingNodeId) {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (rect) {
        const mouseX = clientX - rect.left
        const mouseY = clientY - rect.top
        setNodes((prev) =>
          prev.map((n) =>
            n.id === draggingNodeId
              ? {
                  ...n,
                  x: Math.round((mouseX - pan.x) / zoom - dragOffset.x),
                  y: Math.round((mouseY - pan.y) / zoom - dragOffset.y),
                }
              : n
          )
        )
      }
    } else if (isPanning) {
      setPan({
        x: clientX - panStart.x,
        y: clientY - panStart.y,
      })
    }
  }

  function handlePointerUp() {
    setDraggingNodeId(null)
    setResizingNode(null)
    setResizingSidebar(null)
    setIsPanning(false)
  }

  const effectiveTestCases = (task?.test_cases && Array.isArray(task.test_cases) && task.test_cases.length > 0)
    ? task.test_cases
    : [
        { input: { items: [1, 2, 3] }, expected_output: 3 },
        { input: { items: [10, 20, 30, 40] }, expected_output: 4 },
        { input: { items: [] }, expected_output: 0 },
      ]

  function handleRun() {
    const report = runTestSuite(nodes, connections, effectiveTestCases)
    setExecutionReport(report)
    // If a test case is selected and has trace, default to that test case, or failing test
    const firstFailIdx = report.results?.findIndex((r) => !r.passed)
    const targetIdx = firstFailIdx >= 0 ? firstFailIdx : 0
    setSelectedTestCaseIdx(targetIdx)
    setActiveStepIdx(0) // Start from step 0 for playback
    setIsPlaying(true)

    // Post telemetry to backend if task has real ID and user is authenticated
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (isUuid && token) {
      const eventType = report.allPassed ? 'RUN_SUCCESS' : 'RUN_ERROR'
      const firstFail = report.results?.find((r) => !r.passed)
      recordTaskExecution(token, task.id, eventType, {
        errorCategory: report.allPassed ? null : 'TEST_FAILURE',
        errorDetail: report.allPassed ? null : (firstFail?.error || report.summary),
        graphSnapshot: { nodes, edges: connections },
      }).catch(() => {
        // Telemetry fire-and-forget: do not block student flow on network errors
      })

      // Also persist draft state immediately upon running
      saveTaskDraft(
        token,
        task.id,
        { nodes, edges: connections },
        report.allPassed ? 'solved' : 'in_progress'
      ).catch(() => {})
    }

    if (report.allPassed && onSolved) {
      onSolved()
    }
  }

  async function handleAskTutor() {
    setTutorOpen(true)
    setTutorLoading(true)
    setTutorError('')

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task?.id || '')
    if (!isUuid) {
      setTutorError('Save this task to a classroom first to enable AI tutoring')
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
      setTutorError(err.message || 'Could not connect to tutor')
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
      setTutorError(err.message || 'Failed to unlock hint from tutor')
    } finally {
      setTutorLoading(false)
    }
  }

  const activeStep =
    currentTestCaseTrace.length > 0 && activeStepIdx !== null
      ? currentTestCaseTrace[activeStepIdx]
      : null

  return (
    <div
      className="relative flex h-full h-[100dvh] max-h-[100dvh] w-full flex-col bg-[#0b0d14] text-[#eef0f5] select-none overflow-hidden touch-none fixed inset-0"
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Top Navbar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] px-3 sm:px-5 z-20">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-500/30 transition-colors"
          >
            <span>&larr;</span>
            <span className="hidden sm:inline">Exit task</span>
          </button>
          <div className="h-4 w-[1px] bg-[rgba(238,240,245,0.08)]" />
          
          {/* Toggle buttons for tablet/mobile sidebar drawers */}
          <button
            type="button"
            onClick={() => setLeftSidebarOpen((prev) => !prev)}
            title="Toggle Problem & Blocks Drawer"
            className={`flex items-center gap-1 rounded px-2 py-1 text-xs border transition-colors ${
              leftSidebarOpen
                ? 'border-[#38bdf8]/40 bg-[#38bdf8]/10 text-[#38bdf8]'
                : 'border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#a3a9b8]'
            }`}
          >
            <Icon name="folder" className="h-3 w-3" />
            <span className="text-[11px] font-mono">Blocks</span>
          </button>

          <h1 className="text-xs font-medium text-[#eef0f5] truncate max-w-[140px] sm:max-w-xs">{task?.title || 'Visual graph'}</h1>
          {task?.concept_tag && (
            <span className="hidden md:inline text-[11px] text-[#7a8296]">
              {task.concept_tag}
            </span>
          )}
          {task?.student_grade !== null && task?.student_grade !== undefined && (
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-400">
              Grade: {task.student_grade}/10
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Tablet toggle for right properties panel */}
          <button
            type="button"
            onClick={() => setRightSidebarOpen((prev) => !prev)}
            title="Toggle Memory & Inspector"
            className={`flex items-center gap-1 rounded px-2 py-1 text-xs border transition-colors ${
              rightSidebarOpen
                ? 'border-[#38bdf8]/40 bg-[#38bdf8]/10 text-[#38bdf8]'
                : 'border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#a3a9b8]'
            }`}
          >
            <Icon name="chart" className="h-3 w-3" />
            <span className="text-[11px] font-mono">Inspect</span>
          </button>

          {/* Quick Zoom Indicator with Reset Button & Touch Controls (+ / -) */}
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#7a8296] bg-[#11141c] px-2 py-0.5 rounded border border-[rgba(238,240,245,0.08)]">
            <button
              type="button"
              onClick={() => {
                setZoom((prev) => Math.max(0.35, prev * 0.85))
              }}
              title="Zoom out"
              className="text-xs px-1 hover:text-white font-bold"
            >
              &minus;
            </button>
            <span className="min-w-[32px] text-center text-[#eef0f5]">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => {
                setZoom((prev) => Math.min(2.5, prev * 1.15))
              }}
              title="Zoom in"
              className="text-xs px-1 hover:text-white font-bold"
            >
              +
            </button>
            {Math.round(zoom * 100) !== 100 && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1)
                  setPan({ x: 0, y: 0 })
                }}
                className="text-[10px] text-[#a3a9b8] underline hover:text-white ml-0.5"
              >
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleRun}
            className="btn-primary flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs shadow-sm"
          >
            <Icon name="play" className="h-3 w-3 fill-current" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTutorOpen(!tutorOpen)
              if (!tutorOpen && !pendingQuestion) handleAskTutor()
            }}
            className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2.5 py-1 text-xs text-[#eef0f5] hover:bg-[#1a1e28] flex items-center gap-1.5"
          >
            <BrandMark className="h-3 w-3" />
            <span className="hidden sm:inline">AI tutor</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column IDE Layout */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Left Column: Problem & Node Palette (Collapsible on tablet/mobile) */}
        {leftSidebarOpen && (
          <aside
            style={{ width: `${leftSidebarWidth}px` }}
            className="shrink-0 border-r border-[rgba(238,240,245,0.08)] bg-[#07080d] p-3 flex flex-col z-10 overflow-y-auto relative"
          >
            <div className="border-b border-[rgba(238,240,245,0.08)] pb-2.5">
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-medium text-[#7a8296]">Problem</span>
                <button
                  type="button"
                  onClick={() => setLeftSidebarOpen(false)}
                  className="text-[#7a8296] hover:text-[#fda4af] text-xs p-1 rounded"
                  title="Collapse sidebar"
                >
                  &times;
                </button>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#eef0f5]">
                {task?.description || 'Build an algorithm that loops over items and returns the total.'}
              </p>
              {task?.theory && (
                <div className="mt-2 rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-2 text-[11px] leading-relaxed text-[#7a8296]">
                  <span className="text-[#a3a9b8]">Concept: </span>
                  {task.theory}
                </div>
              )}
            </div>

            {/* Tabs: Tests vs Library */}
            <div className="mt-3 flex border-b border-[rgba(238,240,245,0.08)]">
              <button
                type="button"
                onClick={() => setActiveTab('tests')}
                className={`flex-1 pb-2 text-center text-xs font-medium transition-colors ${
                  activeTab === 'tests'
                    ? 'border-b-2 border-[#eef0f5] text-[#eef0f5]'
                    : 'text-[#7a8296] hover:text-[#eef0f5]'
                }`}
              >
                Test cases ({effectiveTestCases.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className={`flex-1 pb-2 text-center text-xs font-medium transition-colors ${
                  activeTab === 'library'
                    ? 'border-b-2 border-[#eef0f5] text-[#eef0f5]'
                    : 'text-[#7a8296] hover:text-[#eef0f5]'
                }`}
              >
                Blocks
              </button>
            </div>

            {activeTab === 'tests' ? (
              <div className="mt-3 flex flex-col flex-1 space-y-2 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#7a8296]">Validation Suite</span>
                  <span className="text-[10px] text-[#7a8296]">Click to debug test</span>
                </div>
                <div className="space-y-2 flex-1">
                  {effectiveTestCases.map((tc, idx) => {
                    const res = executionReport?.results?.[idx]
                    const inputItems = tc.input?.items ?? tc.input
                    const expected = tc.expected_output ?? tc.expected
                    const isSelectedForDebug = selectedTestCaseIdx === idx

                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          setSelectedTestCaseIdx(idx)
                          setActiveStepIdx(0)
                          setIsPlaying(false)
                        }}
                        className={`rounded-lg border p-2 text-xs transition-colors cursor-pointer ${
                          isSelectedForDebug
                            ? 'ring-1 ring-[#38bdf8] border-[#38bdf8]/50 bg-[#141b2b]'
                            : res
                            ? res.passed
                              ? 'border-emerald-500/30 bg-emerald-950/20 hover:border-emerald-500/50'
                              : 'border-rose-500/30 bg-rose-950/20 hover:border-rose-500/50'
                            : 'border-[rgba(238,240,245,0.08)] bg-[#11141c] hover:border-[rgba(238,240,245,0.18)]'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#eef0f5]">Test #{idx + 1}</span>
                            {isSelectedForDebug && (
                              <span className="text-[9px] text-[#38bdf8] font-sans font-medium uppercase px-1 rounded bg-[#38bdf8]/10">
                                Active
                              </span>
                            )}
                          </div>
                          {res && (
                            <span
                              className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
                                res.passed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {res.passed ? 'PASSED' : 'FAILED'}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-1 font-mono text-[11px]">
                          <div className="flex items-start justify-between">
                            <span className="text-[#7a8296]">Input:</span>
                            <span className="text-[#a3a9b8] truncate max-w-[120px]">
                              {JSON.stringify(inputItems)}
                            </span>
                          </div>
                          <div className="flex items-start justify-between">
                            <span className="text-[#7a8296]">Expected:</span>
                            <span className="text-[#eef0f5]">{JSON.stringify(expected)}</span>
                          </div>
                          {res && !res.passed && (
                            <div className="flex items-start justify-between text-rose-300">
                              <span>Output:</span>
                              <span>{res.actual !== null ? JSON.stringify(res.actual) : 'Error'}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Useful Quick Block Insertion Palette at bottom of tests so space is never wasted */}
                <div className="border-t border-[rgba(238,240,245,0.08)] pt-2.5 mt-auto">
                  <span className="text-[10px] font-mono text-[#7a8296] block mb-1.5">Quick Add Block</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(NODE_CONFIGS).slice(1, 5).map(([type, cfg]) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => handleAddNode(type)}
                        className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] hover:bg-[#1a1e28] px-2 py-1 text-[11px] text-left text-[#eef0f5] flex items-center justify-between transition-colors"
                      >
                        <span className="truncate">{cfg.title}</span>
                        <span className="text-[10px] text-[#7a8296] ml-1">+</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3.5 flex-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#7a8296]">Block Library</span>
                  <span className="text-[10px] text-[#7a8296]">Click to add</span>
                </div>
                <div className="space-y-1">
                  {Object.entries(NODE_CONFIGS).map(([type, cfg]) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleAddNode(type)}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left transition-colors flex items-center justify-between hover:bg-[#11141c] border border-transparent hover:border-[rgba(238,240,245,0.08)]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: cfg.dotColor }}
                        />
                        <span className="text-xs text-[#eef0f5]">{cfg.title}</span>
                      </div>
                      <span className="text-xs text-[#7a8296]">+</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* LeetCode-style Draggable Splitter for Left Sidebar */}
        {leftSidebarOpen && (
          <div
            onMouseDown={(e) => {
              e.preventDefault()
              setResizingSidebar('left')
            }}
            onTouchStart={(e) => {
              e.preventDefault()
              setResizingSidebar('left')
            }}
            title="Drag to resize panel"
            className="w-1.5 hover:w-2 bg-transparent hover:bg-[#38bdf8]/40 active:bg-[#38bdf8] cursor-col-resize z-20 transition-all shrink-0 select-none touch-none flex items-center justify-center group"
          >
            <div className="h-6 w-0.5 rounded bg-[rgba(238,240,245,0.15)] group-hover:bg-[#38bdf8]" />
          </div>
        )}

        {/* Center: Infinite Canvas */}
        <div
          ref={canvasRef}
          onMouseDown={handleCanvasPointerDown}
          onTouchStart={handleCanvasPointerDown}
          className="relative flex-1 bg-subtle-grid overflow-hidden cursor-grab active:cursor-grabbing canvas-interactive touch-none"
          style={{
            backgroundPosition: `${pan.x}px ${pan.y}px`,
            backgroundSize: `${32 * zoom}px ${32 * zoom}px`,
            touchAction: 'none',
          }}
        >
          {/* Active Wiring Helper Banner */}
          {activeWiring && (
            <div className="absolute top-4 left-4 z-30 rounded-lg border border-[rgba(238,240,245,0.18)] bg-[#11141c] px-3 py-1.5 text-xs text-[#eef0f5] shadow-lg flex items-center gap-2">
              <span>Connecting <strong className="font-mono text-[#38bdf8]">{activeWiring.fromNode}:{activeWiring.fromPort}</strong> &rarr; Click target block</span>
              <button
                type="button"
                onClick={() => setActiveWiring(null)}
                className="ml-2 text-[11px] text-[#7a8296] hover:text-[#fda4af]"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Wire Selection Banner */}
          {selectedWireId && !activeWiring && (
            <div className="absolute top-4 left-4 z-30 rounded-lg border border-red-500/30 bg-[#161014] px-3 py-1.5 text-xs text-[#fda4af] shadow-lg flex items-center gap-2">
              <span>Wire selected. Press <kbd className="font-mono px-1 border border-red-500/40 rounded">Delete</kbd> to remove.</span>
              <button
                type="button"
                onClick={() => {
                  setConnections((prev) => prev.filter((c) => c.id !== selectedWireId))
                  setSelectedWireId(null)
                }}
                className="underline text-white ml-2 text-[11px]"
              >
                Delete Wire
              </button>
            </div>
          )}

          {/* Canvas Transform Layer */}
          <div
            className="absolute inset-0 origin-top-left pointer-events-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {/* Visual Scripting Nodes */}
            {nodes.map((node) => {
              const cfg = NODE_CONFIGS[node.type] || NODE_CONFIGS.variable
              const isSelected = selectedNodeId === node.id
              const isActive = activeStep?.nodeId === node.id

              return (
                <div
                  key={node.id}
                  onMouseDown={(e) => handleNodePointerDown(e, node)}
                  onTouchStart={(e) => handleNodePointerDown(e, node)}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTargetNodeClick(node.id)
                  }}
                  style={{
                    transform: `translate(${node.x}px, ${node.y}px)`,
                    width: node.width ? `${node.width}px` : undefined,
                    minHeight: node.height ? `${node.height}px` : undefined,
                  }}
                  className={`pointer-events-auto absolute ${node.width ? '' : 'w-60'} rounded-lg border transition-shadow z-10 box-border overflow-hidden group touch-none ${
                    isActive
                      ? 'border-[#38bdf8] ring-2 ring-[#38bdf8]/30 bg-[#141b2b]'
                      : isSelected
                      ? 'border-[#eef0f5] bg-[#11141c]'
                      : `bg-[#0e111a] ${cfg.accentBorder} hover:border-[rgba(238,240,245,0.25)]`
                  }`}
                >
                  {/* Node Header */}
                  <div className={`flex items-center justify-between px-3 py-1.5 rounded-t-lg ${cfg.headerBg}`}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: cfg.dotColor }}
                      />
                      <span className="text-xs font-medium">{cfg.title}</span>
                      <span className="font-mono text-[9px] px-1 py-0.2 rounded bg-black/40 text-[#a3a9b8] border border-white/5">
                        #{node.id}
                      </span>
                    </div>
                    {!node.isStart && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteNode(node.id)
                        }}
                        className="text-[11px] text-[#7a8296] hover:text-[#fda4af]"
                      >
                        &times;
                      </button>
                    )}
                  </div>

                  {/* Low-Code Natural Language Description */}
                  <div className="p-3 text-xs leading-relaxed space-y-1.5 w-full box-border">
                    {node.type === 'start' && (
                      <div className="space-y-2 w-full">
                        <p className="text-[11px] text-[#7a8296]">Workflow begins here</p>
                        
                        {/* Auto-detected task input variables defined by teacher */}
                        <div className="rounded border border-[rgba(238,240,245,0.08)] bg-[#07080d]/60 p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] text-[#7a8296] font-mono">
                            <span>TASK VARIABLES</span>
                            <span className="text-[9px] text-[#7a8296]">(per test case)</span>
                          </div>

                          {/* Show task input variables by name */}
                          {effectiveTestCases?.[0]?.input && (
                            <div className="space-y-1">
                              {typeof effectiveTestCases[0].input === 'object' && !Array.isArray(effectiveTestCases[0].input) ? (
                                Object.keys(effectiveTestCases[0].input).map((k) => (
                                  <div key={k} className="flex items-center justify-between text-[11px] font-mono bg-[#11141c] px-2 py-1 rounded border border-[rgba(238,240,245,0.04)]">
                                    <span className="text-emerald-400 font-medium">{k}</span>
                                    <span className="text-[10px] text-[#7a8296] italic">input</span>
                                  </div>
                                ))
                              ) : (
                                <div className="flex items-center justify-between text-[11px] font-mono bg-[#11141c] px-2 py-1 rounded border border-[rgba(238,240,245,0.04)]">
                                  <span className="text-emerald-400 font-medium">items</span>
                                  <span className="text-[10px] text-[#7a8296] italic">input</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {node.type === 'variable' && (
                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="text-[11px] text-[#7a8296] w-7 shrink-0 font-mono">var:</span>
                          <input
                            type="text"
                            value={node.varName ?? ''}
                            placeholder="total"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { varName: e.target.value })}
                            className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="text-[11px] text-[#7a8296] w-7 shrink-0 font-mono text-center">=</span>
                          <input
                            type="text"
                            value={node.initialValue ?? ''}
                            placeholder="0"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { initialValue: e.target.value })}
                            className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                        </div>
                      </div>
                    )}

                    {node.type === 'loop' && (
                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="text-[11px] text-[#7a8296] w-8 shrink-0 font-mono">item:</span>
                          <input
                            type="text"
                            value={node.iteratorVar ?? ''}
                            placeholder="item"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { iteratorVar: e.target.value })}
                            className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="text-[11px] text-[#7a8296] w-8 shrink-0 font-mono text-center">in:</span>
                          <input
                            type="text"
                            value={node.collection ?? ''}
                            placeholder="items"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { collection: e.target.value })}
                            className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                        </div>
                      </div>
                    )}

                    {node.type === 'condition' && (
                      <div className="flex items-center gap-1.5 w-full">
                        <span className="text-[11px] text-[#7a8296] w-5 shrink-0 font-mono">if:</span>
                        <input
                          type="text"
                          value={node.condition ?? ''}
                          placeholder="item > 0"
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNodeField(node.id, { condition: e.target.value })}
                          className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                        />
                      </div>
                    )}

                    {node.type === 'operation' && (
                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center gap-1.5 w-full min-w-0">
                          <input
                            type="text"
                            value={node.targetVar ?? ''}
                            placeholder="var"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { targetVar: e.target.value })}
                            className="input-field w-14 shrink-0 rounded px-1.5 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                          <select
                            value={node.op || '+='}
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { op: e.target.value })}
                            className="input-field shrink-0 rounded px-1 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          >
                            <option value="+=">+=</option>
                            <option value="-=">-=</option>
                            <option value="*=">*=</option>
                            <option value="=">=</option>
                          </select>
                          <input
                            type="text"
                            value={node.expression ?? ''}
                            placeholder="expr"
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) => updateNodeField(node.id, { expression: e.target.value })}
                            className="input-field min-w-0 flex-1 rounded px-1.5 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                          />
                        </div>
                      </div>
                    )}

                    {node.type === 'output' && (
                      <div className="flex items-center gap-1.5 w-full">
                        <span className="text-[11px] text-[#7a8296] shrink-0 font-mono">return:</span>
                        <input
                          type="text"
                          value={node.expression ?? ''}
                          placeholder="total"
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNodeField(node.id, { expression: e.target.value })}
                          className="input-field min-w-0 flex-1 rounded px-2 py-0.5 font-mono text-xs text-[#eef0f5] bg-[#07080d]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Output Connectors with click-to-wire */}
                  {cfg.outputs.length > 0 && (
                    <div className="border-t border-[rgba(238,240,245,0.06)] bg-[#07080d]/80 px-2.5 py-1.5 rounded-b-lg space-y-1">
                      {cfg.outputs.map((port) => {
                        const isTargetActive =
                          activeWiring &&
                          activeWiring.fromNode === node.id &&
                          activeWiring.fromPort === port.id

                        const existingConn = connections.find(
                          (c) => c.fromNode === node.id && c.fromPort === port.id
                        )

                        return (
                          <div key={port.id} className="flex items-center justify-between text-[11px]">
                            <span className="text-[#7a8296]">{port.label}</span>
                            <div className="flex items-center gap-1.5">
                              {existingConn && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setConnections((prev) => prev.filter((c) => c.id !== existingConn.id))
                                  }}
                                  title="Disconnect wire"
                                  className="text-[10px] text-[#7a8296] hover:text-[#fda4af]"
                                >
                                  &times;
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleStartPortDrag(node.id, port.id)
                                }}
                                className={`rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                                  isTargetActive
                                    ? 'bg-[#eef0f5] text-[#0b0d14] font-medium'
                                    : 'bg-[#11141c] text-[#a3a9b8] hover:text-[#eef0f5]'
                                }`}
                              >
                                {isTargetActive ? 'Target...' : (existingConn ? 'Rewire \u2192' : 'Connect \u2192')}
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Resize grabber handle at bottom-right corner - Touch & mouse enabled */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation()
                      setResizingNode({
                        id: node.id,
                        startW: node.width || 240,
                        startH: node.height || 120,
                        startX: e.clientX,
                        startY: e.clientY,
                      })
                    }}
                    onTouchStart={(e) => {
                      e.stopPropagation()
                      const touch = e.touches[0]
                      if (touch) {
                        setResizingNode({
                          id: node.id,
                          startW: node.width || 240,
                          startH: node.height || 120,
                          startX: touch.clientX,
                          startY: touch.clientY,
                        })
                      }
                    }}
                    title="Drag to resize block"
                    className="absolute bottom-0 right-0 w-6 h-6 sm:w-4 sm:h-4 cursor-nwse-resize opacity-60 sm:opacity-0 group-hover:opacity-80 hover:opacity-100 flex items-end justify-end p-1 pointer-events-auto touch-none"
                  >
                    <svg viewBox="0 0 6 6" className="w-2.5 h-2.5 sm:w-2 sm:h-2 text-[#7a8296]">
                      <path d="M 6 0 L 6 6 L 0 6 Z" fill="currentColor" />
                    </svg>
                  </div>
                </div>
              )
            })}

            {/* SVG Precision Curves with Arrowheads - Rendered ABOVE nodes for clear visibility */}
            <svg
              className="absolute inset-0 h-[10000px] w-[10000px] pointer-events-none -translate-x-[5000px] -translate-y-[5000px] z-20"
              style={{ overflow: 'visible' }}
            >
              <defs>
                <marker
                  id="wire-arrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="rgba(238, 240, 245, 0.45)" />
                </marker>
                <marker
                  id="wire-arrow-active"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
                </marker>
              </defs>

              <g transform="translate(5000, 5000)">
                {connections.map((c) => {
                  const fromN = nodes.find((n) => n.id === c.fromNode)
                  const toN = nodes.find((n) => n.id === c.toNode)
                  if (!fromN || !toN) return null

                  const fromCfg = NODE_CONFIGS[fromN.type] || NODE_CONFIGS.variable

                  // Calculate exact port height
                  const portIdx = fromCfg.outputs.findIndex((p) => p.id === c.fromPort)
                  const portOffset = portIdx >= 0 ? 50 + portIdx * 24 : 50

                  // Output port on right side (x + nodeWidth), Input target on left side (x)
                  const nodeWidth = fromN.width || 240
                  const x1 = fromN.x + nodeWidth
                  const y1 = fromN.y + portOffset
                  const x2 = toN.x
                  const y2 = toN.y + 32

                  // Clean orthogonal/curved routing path
                  let pathData
                  const isBackward = x2 < x1 + 20

                  if (isBackward) {
                    // Loopback routing: route cleanly below or above blocks with wide corridor
                    const belowY = Math.max(fromN.y + (fromN.height || 160), toN.y + (toN.height || 160)) + 30
                    const exitX = x1 + 35
                    const entryX = x2 - 35
                    const midX = (exitX + entryX) / 2
                    pathData = `M ${x1} ${y1} C ${exitX} ${y1}, ${exitX} ${belowY}, ${midX} ${belowY} C ${entryX} ${belowY}, ${entryX} ${y2}, ${x2} ${y2}`
                  } else {
                    // Forward flow: Adaptive cubic bezier control points based on horizontal distance
                    const distance = x2 - x1
                    const dx = Math.min(Math.max(distance * 0.45, 30), 120)
                    pathData = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
                  }

                  const isLoopBody = c.fromPort === 'body'
                  const isFalse = c.fromPort === 'false'
                  const isSelected = selectedWireId === c.id
                  const isWireActive = activeStep?.nodeId === fromN.id

                  return (
                    <g key={c.id} className="pointer-events-auto">
                      {/* Invisible wider hit-target for effortless clicking/selecting */}
                      <path
                        d={pathData}
                        fill="none"
                        stroke="transparent"
                        strokeWidth="16"
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedWireId(c.id)
                          setSelectedNodeId(null)
                        }}
                      />

                      {/* Visible render line */}
                      <path
                        d={pathData}
                        fill="none"
                        stroke={
                          isSelected
                            ? '#fb7185'
                            : isWireActive
                            ? '#38bdf8'
                            : fromCfg.dotColor || 'rgba(238, 240, 245, 0.35)'
                        }
                        strokeWidth={isSelected ? '2.5' : isWireActive ? '2.5' : '1.75'}
                        strokeDasharray={isLoopBody ? '5 3' : (isFalse ? '3 3' : 'none')}
                        opacity={isSelected ? 1 : isWireActive ? 1 : 0.75}
                        markerEnd={isWireActive ? 'url(#wire-arrow-active)' : 'url(#wire-arrow)'}
                      />

                      {/* Port Label badge */}
                      <text
                        x={x1 + 6}
                        y={y1 - 4}
                        fill={fromCfg.dotColor}
                        fontSize="9"
                        fontFamily="monospace"
                        className="pointer-events-none select-none"
                      >
                        {c.fromPort}
                      </text>
                    </g>
                  )
                })}
              </g>
            </svg>
          </div>

          {/* Floating Playback & Stepper Control Dock */}
          {executionReport && (
            <div className="absolute bottom-4 left-4 right-4 max-w-lg surface-card rounded-xl p-3 shadow-2xl z-20">
              <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${executionReport.allPassed ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                  <span className="font-medium text-[#eef0f5]">
                    {executionReport.allPassed ? 'All test cases passed' : 'Tests failed'}
                  </span>
                  {/* Test Case Indicator / Quick Selector */}
                  <div className="ml-1 flex items-center gap-1 font-mono text-[10px] text-[#7a8296] bg-[#07080d] px-1.5 py-0.5 rounded border border-[rgba(238,240,245,0.06)]">
                    <span>Test:</span>
                    <select
                      value={selectedTestCaseIdx}
                      onChange={(e) => {
                        setSelectedTestCaseIdx(Number(e.target.value))
                        setActiveStepIdx(0)
                        setIsPlaying(false)
                      }}
                      className="bg-transparent text-[#eef0f5] font-semibold outline-none cursor-pointer"
                    >
                      {effectiveTestCases.map((_, i) => (
                        <option key={i} value={i} className="bg-[#11141c] text-[#eef0f5]">
                          #{i + 1} {executionReport.results?.[i]?.passed ? '✓' : '✗'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Animated Play / Pause / Step Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#1a1e28] px-2 py-0.5 text-xs text-[#eef0f5] hover:bg-[#232836]"
                  >
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>

                  <button
                    type="button"
                    disabled={activeStepIdx <= 0}
                    onClick={() => {
                      setIsPlaying(false)
                      setActiveStepIdx((prev) => Math.max(0, prev - 1))
                    }}
                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#1a1e28] px-2 py-0.5 text-xs text-[#a3a9b8] disabled:opacity-30"
                  >
                    &larr; Step
                  </button>

                  <span className="font-mono text-[11px] text-[#7a8296] px-1">
                    {activeStepIdx !== null ? activeStepIdx + 1 : 0} / {currentTestCaseTrace.length || 0}
                  </span>

                  <button
                    type="button"
                    disabled={activeStepIdx >= (currentTestCaseTrace.length || 1) - 1}
                    onClick={() => {
                      setIsPlaying(false)
                      setActiveStepIdx((prev) => Math.min((currentTestCaseTrace.length || 1) - 1, prev + 1))
                    }}
                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#1a1e28] px-2 py-0.5 text-xs text-[#a3a9b8] disabled:opacity-30"
                  >
                    Step &rarr;
                  </button>

                  <select
                    value={playbackSpeed}
                    onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                    className="input-field rounded px-1.5 py-0.5 text-[10px] font-mono text-[#a3a9b8]"
                  >
                    <option value={1000}>1.0x</option>
                    <option value={600}>1.5x</option>
                    <option value={300}>2.5x</option>
                  </select>
                </div>
              </div>

              {/* Active Step Log */}
              {activeStep && (
                <div className="mt-2 flex items-center justify-between text-xs font-mono text-[#a3a9b8] bg-[#07080d] p-2 rounded">
                  <span>Step {activeStep.step}: {activeStep.log}</span>
                  <span className="text-[#7a8296] text-[10px]">{activeStep.nodeType}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* LeetCode-style Draggable Splitter for Right Sidebar */}
        {rightSidebarOpen && (
          <div
            onMouseDown={(e) => {
              e.preventDefault()
              setResizingSidebar('right')
            }}
            onTouchStart={(e) => {
              e.preventDefault()
              setResizingSidebar('right')
            }}
            title="Drag to resize panel"
            className="w-1.5 hover:w-2 bg-transparent hover:bg-[#38bdf8]/40 active:bg-[#38bdf8] cursor-col-resize z-20 transition-all shrink-0 select-none touch-none flex items-center justify-center group"
          >
            <div className="h-6 w-0.5 rounded bg-[rgba(238,240,245,0.15)] group-hover:bg-[#38bdf8]" />
          </div>
        )}

        {/* Right Column: State Inspector & Block Properties (Collapsible for tablet presentation) */}
        {rightSidebarOpen && (
          <aside
            style={{ width: `${rightSidebarWidth}px` }}
            className="shrink-0 border-l border-[rgba(238,240,245,0.08)] bg-[#07080d] p-3 flex flex-col z-10 overflow-y-auto relative"
          >
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-2.5">
              <span className="font-medium text-xs text-[#7a8296]">Runtime Memory</span>
              <div className="flex items-center gap-2">
                {activeStep && (
                  <span className="font-mono text-[10px] text-[#38bdf8]">Step {activeStep.step}</span>
                )}
                <button
                  type="button"
                  onClick={() => setRightSidebarOpen(false)}
                  className="text-[#7a8296] hover:text-[#fda4af] text-xs p-1 rounded"
                  title="Collapse inspector"
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="surface-card mt-2 rounded-lg p-2.5 font-mono text-xs space-y-1">
              {activeStep?.state ? (
                Object.entries(activeStep.state)
                  .filter(([k]) => !k.startsWith('__'))
                  .map(([varName, val]) => (
                    <div key={varName} className="flex items-center justify-between">
                      <span className="text-[#7a8296]">{varName}:</span>
                      <span className="text-[#eef0f5] font-medium">{JSON.stringify(val)}</span>
                    </div>
                  ))
              ) : (
                <p className="text-[#7a8296] text-[11px]">Run tests to inspect live variable values.</p>
              )}
            </div>

            {/* Selected Block Settings */}
            {selectedNode ? (
              <div className="mt-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-1 border-b border-[rgba(238,240,245,0.06)]">
                  <span className="font-medium text-[#7a8296]">Block Settings</span>
                  <span className="font-mono text-[10px] text-[#38bdf8] bg-[#38bdf8]/10 px-1.5 py-0.5 rounded border border-[#38bdf8]/20">
                    ID: {selectedNode.id}
                  </span>
                </div>

                {selectedNode.type === 'variable' && (
                  <>
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Variable name</label>
                      <input
                        type="text"
                        value={selectedNode.varName || ''}
                        onChange={(e) => updateSelectedNode({ varName: e.target.value })}
                        className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Initial value</label>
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
                      <label className="block text-[11px] text-[#7a8296] mb-1">Item variable</label>
                      <input
                        type="text"
                        value={selectedNode.iteratorVar || ''}
                        onChange={(e) => updateSelectedNode({ iteratorVar: e.target.value })}
                        className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Collection or count</label>
                      <input
                        type="text"
                        value={selectedNode.collection || ''}
                        onChange={(e) => updateSelectedNode({ collection: e.target.value })}
                        placeholder="items, or 54"
                        className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                  </>
                )}

                {selectedNode.type === 'condition' && (
                  <div>
                    <label className="block text-[11px] text-[#7a8296] mb-1">Condition rule</label>
                    <input
                      type="text"
                      value={selectedNode.condition || ''}
                      onChange={(e) => updateSelectedNode({ condition: e.target.value })}
                      placeholder="item > 0"
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                )}

                {selectedNode.type === 'operation' && (
                  <>
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Target variable</label>
                      <input
                        type="text"
                        value={selectedNode.targetVar || ''}
                        onChange={(e) => updateSelectedNode({ targetVar: e.target.value })}
                        className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Action</label>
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
                      <label className="block text-[11px] text-[#7a8296] mb-1">Value expression</label>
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
                    <label className="block text-[11px] text-[#7a8296] mb-1">Return variable</label>
                    <input
                      type="text"
                      value={selectedNode.expression || ''}
                      onChange={(e) => updateSelectedNode({ expression: e.target.value })}
                      placeholder="total"
                      className="input-field w-full rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3.5 text-xs text-[#7a8296]">Select a block to inspect its settings.</div>
            )}
          </aside>
        )}

        {/* AI Tutor Drawer with Koog Socratic Reasoning */}
        {tutorOpen && (
          <aside className="w-80 shrink-0 border-l border-[rgba(238,240,245,0.08)] bg-[#07080d] p-4 flex flex-col z-20 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-2.5">
              <div className="flex items-center gap-2">
                <BrandMark className="h-3.5 w-3.5" />
                <span className="text-xs font-medium text-[#eef0f5]">Socratic AI Tutor</span>
              </div>
              <button
                type="button"
                onClick={() => setTutorOpen(false)}
                title="Close tutor"
                className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
              >
                &times;
              </button>
            </div>

            {agentReasoningState && (
              <div className="mt-2.5 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-2.5 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#38bdf8] font-mono">ADAPTIVE SCAFFOLDING</span>
                  <span className="font-mono text-[#7a8296]">
                    Level {agentReasoningState.scaffoldingLevel}/3
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#a3a9b8] leading-relaxed">
                  {agentReasoningState.agentThought}
                </p>
                {agentReasoningState.occurrenceCount > 0 && (
                  <p className="mt-1.5 text-[10px] text-amber-400 font-mono">
                    Recalled {agentReasoningState.occurrenceCount} prior occurrence(s) in episodic memory
                  </p>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 py-3 text-xs leading-relaxed">
              {tutorMessages.length === 0 && !tutorLoading && (
                <p className="text-[#7a8296]">
                  The tutor examines your graph and guides you step-by-step through test failures.
                </p>
              )}

              {tutorMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`rounded-lg p-2.5 ${
                    msg.role === 'ai'
                      ? 'border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#eef0f5]'
                      : 'bg-[#1a1e28] text-[#a3a9b8]'
                  }`}
                >
                  <p className="text-[10px] text-[#7a8296] mb-1 font-mono uppercase">
                    {msg.role === 'ai' ? (msg.type === 'hint' ? 'Hint' : 'Question') : 'Your answer'}
                  </p>
                  <p>{msg.content}</p>
                </div>
              ))}

              {tutorLoading && (
                <p className="text-[11px] text-[#7a8296] animate-pulse">Analyzing graph...</p>
              )}

            {tutorError && (
              <div className="rounded-lg border border-red-500/30 bg-red-950/20 p-2.5 text-xs text-red-300 space-y-2">
                <p>{tutorError}</p>
                {/* When graph or feedback changed, provide a 1-click button to refresh question without page reload */}
                <button
                  type="button"
                  onClick={() => {
                    setPendingQuestion(null)
                    setStudentAnswer('')
                    setTutorError('')
                    handleAskTutor()
                  }}
                  className="rounded border border-red-500/40 bg-red-900/30 px-2 py-1 text-[11px] text-red-200 hover:bg-red-800/40 transition-colors w-full text-center"
                >
                  Request new question for updated graph
                </button>
              </div>
            )}
            </div>

            {pendingQuestion ? (
              <div className="border-t border-[rgba(238,240,245,0.08)] pt-2.5 space-y-2">
                <div>
                  <label className="block text-[11px] text-[#7a8296] mb-1">Answer to unlock hint:</label>
                  <textarea
                    rows={2}
                    value={studentAnswer}
                    onChange={(e) => setStudentAnswer(e.target.value)}
                    placeholder="Explain what happens here..."
                    className="input-field w-full rounded p-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUnlockHint}
                    disabled={tutorLoading || !studentAnswer.trim()}
                    className="btn-primary flex-1 rounded py-1 text-xs disabled:opacity-50"
                  >
                    Unlock hint
                  </button>
                  <button
                    type="button"
                    title="If you changed your graph, discard this question and get an updated one"
                    onClick={() => {
                      setPendingQuestion(null)
                      setStudentAnswer('')
                      setTutorError('')
                      handleAskTutor()
                    }}
                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2.5 py-1 text-[11px] text-[#7a8296] hover:text-[#eef0f5] hover:bg-[#1a1e28]"
                  >
                    New question
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAskTutor}
                disabled={tutorLoading}
                className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] w-full py-1.5 text-xs text-[#eef0f5] hover:bg-[#1a1e28] disabled:opacity-50"
              >
                Ask tutor
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
