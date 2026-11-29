import { useState, useEffect } from 'react'
import { Brand, Icon, UserIdenticon } from './Icons.jsx'
import { GraphEditor } from './GraphEditor.jsx'
import { TaskCreatorModal } from './TaskCreatorModal.jsx'
import { ClassAnalyticsModal } from './ClassAnalyticsModal.jsx'
import { QRCodeModal, QRScannerModal } from './QRCodeModals.jsx'
import {
  createClass,
  joinClass,
  addClassAdmin,
  getManagedClasses,
  getEnrolledClasses,
  getClassTasks,
} from '../services/api.js'

function WorkspaceShell({ user, role, token, onLogout }) {
  const isTeacher = role === 'teacher'
  const displayName = user?.full_name || user?.email || 'User'

  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  // Solved tasks tracking in localStorage
  const solvedStorageKey = `nudge_solved_${user?.id || user?.email || 'student'}`
  const [solvedTaskIds, setSolvedTaskIds] = useState(() => {
    try {
      const saved = localStorage.getItem(solvedStorageKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const storageKey = `nudge_classes_${user?.id || user?.email || 'guest'}`
  const [classes, setClasses] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const [selectedClassId, setSelectedClassId] = useState(null)
  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [activeTaskForEditor, setActiveTaskForEditor] = useState(null)

  // Modals
  const [isTaskCreatorOpen, setIsTaskCreatorOpen] = useState(false)
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false)
  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false)
  const [isJoinClassOpen, setIsJoinClassOpen] = useState(false)
  const [appointModalClass, setAppointModalClass] = useState(null)
  const [qrCodeModalData, setQrCodeModalData] = useState(null) // { code, name }
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false)

  // Form states
  const [adminEmail, setAdminEmail] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminSuccess, setAdminSuccess] = useState('')

  const [newClassName, setNewClassName] = useState('')
  const [creatingClass, setCreatingClass] = useState(false)
  const [createError, setCreateError] = useState('')

  const [joinCode, setJoinCode] = useState('')
  const [joiningClass, setJoiningClass] = useState(false)
  const [joinError, setJoinError] = useState('')

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedConcept, setSelectedConcept] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all') // 'all', 'solved', 'unsolved'

  const [copiedCode, setCopiedCode] = useState(false)

  useEffect(() => {
    if (token) {
      const fetchClasses = isTeacher ? getManagedClasses(token) : getEnrolledClasses(token)
      fetchClasses
        .then((data) => {
          if (Array.isArray(data)) {
            setClasses(data)
            try {
              localStorage.setItem(storageKey, JSON.stringify(data))
            } catch {}
            if (!selectedClassId && data.length > 0) {
              const firstId = data[0].id || data[0].class_id
              setSelectedClassId(firstId)
            }
          }
        })
        .catch(() => {})
    }
  }, [token, isTeacher, storageKey])

  useEffect(() => {
    if (selectedClassId && token) {
      setTasksLoading(true)
      getClassTasks(token, selectedClassId)
        .then((data) => {
          if (Array.isArray(data)) {
            setTasks(data)
          } else {
            setTasks([])
          }
        })
        .catch(() => {
          setTasks([])
        })
        .finally(() => {
          setTasksLoading(false)
        })
    } else {
      setTasks([])
      setTasksLoading(false)
    }
  }, [selectedClassId, token])

  async function handleCreateClass(e) {
    e.preventDefault()
    const trimmed = newClassName.trim()
    if (!trimmed || trimmed.length > 150) {
      setCreateError('Class name must be between 1 and 150 characters')
      return
    }

    setCreatingClass(true)
    setCreateError('')

    try {
      const created = await createClass(token, trimmed)
      setClasses((prev) => [created, ...prev])
      setSelectedClassId(created.id)
      setNewClassName('')
      setIsCreateClassOpen(false)
    } catch (err) {
      setCreateError(err.message || 'Failed to create class')
    } finally {
      setCreatingClass(false)
    }
  }

  async function handleJoinClass(e) {
    e.preventDefault()
    const code = joinCode.trim().toUpperCase()
    if (!code) {
      setJoinError('Enter an 8-character class code')
      return
    }

    setJoiningClass(true)
    setJoinError('')

    try {
      const joined = await joinClass(token, code)
      setClasses((prev) => {
        const joinedId = joined.id || joined.class_id
        if (prev.some((c) => (c.id || c.class_id) === joinedId || c.join_code === code)) {
          return prev
        }
        return [joined, ...prev]
      })
      setSelectedClassId(joined.id || joined.class_id)
      setJoinCode('')
      setIsJoinClassOpen(false)
    } catch (err) {
      setJoinError(err.message || 'Failed to join class. Verify code')
    } finally {
      setJoiningClass(false)
    }
  }

  async function handleAddAdminSubmit(e) {
    e.preventDefault()
    if (!adminEmail.trim()) return

    setAddingAdmin(true)
    setAdminError('')
    setAdminSuccess('')

    try {
      const targetClassId = appointModalClass.id || appointModalClass.class_id
      await addClassAdmin(token, targetClassId, adminEmail.trim())
      setAdminSuccess(`Granted co-admin access to ${adminEmail}`)
      setAdminEmail('')
      setTimeout(() => {
        setAppointModalClass(null)
        setAdminSuccess('')
      }, 1200)
    } catch (err) {
      setAdminError(err.message || 'Could not appoint admin')
    } finally {
      setAddingAdmin(false)
    }
  }

  const activeClass = classes.find((c) => (c.id || c.class_id) === selectedClassId)

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      !searchQuery ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesConcept = selectedConcept === 'all' || t.concept_tag === selectedConcept
    const isSolved = solvedTaskIds.includes(t.id)
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'solved' && isSolved) ||
      (statusFilter === 'unsolved' && !isSolved)
    return matchesSearch && matchesConcept && matchesStatus
  })

  const availableConcepts = Array.from(new Set(tasks.map((t) => t.concept_tag).filter(Boolean)))
  const solvedCount = tasks.filter((t) => solvedTaskIds.includes(t.id)).length
  const progressPercent = tasks.length > 0 ? Math.round((solvedCount / tasks.length) * 100) : 0

  function copyJoinCode(code) {
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  if (activeTaskForEditor) {
    return (
      <GraphEditor
        task={activeTaskForEditor}
        token={token}
        onBack={() => setActiveTaskForEditor(null)}
        onSolved={() => {
          if (activeTaskForEditor?.id) {
            setSolvedTaskIds((prev) => {
              if (prev.includes(activeTaskForEditor.id)) return prev
              const updated = [...prev, activeTaskForEditor.id]
              try {
                localStorage.setItem(solvedStorageKey, JSON.stringify(updated))
              } catch {}
              return updated
            })
          }
        }}
      />
    )
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#0b0d14] text-[#eef0f5]">
      {/* Subtle Architectural Grid */}
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-35 z-0" />

      {/* Main App Container */}
      <div className="relative z-10 flex h-full w-full flex-col">
        {/* Navigation / Header */}
        <header className="relative z-50 flex h-14 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14]/95 px-6 backdrop-blur-md">
          <div className="flex items-center gap-6">
            <Brand />
            <div className="h-4 w-[1px] bg-[rgba(238,240,245,0.12)] hidden sm:block" />
            <span className="hidden sm:inline-flex items-center gap-2 rounded-md border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2.5 py-1 text-xs text-[#7a8296]">
              <span className={`h-1.5 w-1.5 rounded-full ${isTeacher ? 'bg-[#818cf8]' : 'bg-[#34d399]'}`} />
              <span className="text-[#a3a9b8] font-normal">{isTeacher ? 'Instructor' : 'Student'}</span>
            </span>
          </div>

          {/* User Profile Menu */}
          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-1.5 pr-2.5 hover:border-[rgba(238,240,245,0.18)] transition-colors"
            >
              <UserIdenticon seed={user?.email || displayName} size={20} />
              <span className="max-w-[130px] truncate text-xs font-medium text-[#eef0f5]">
                {displayName}
              </span>
              <Icon name="chevronDown" className="h-3 w-3 text-[#7a8296]" />
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 top-11 mt-1 w-56 rounded-xl border border-[rgba(238,240,245,0.1)] bg-[#11141c] p-1.5 shadow-2xl z-[100]">
                <div className="border-b border-[rgba(238,240,245,0.08)] px-3 py-2">
                  <p className="text-xs font-medium text-[#eef0f5]">{displayName}</p>
                  <p className="truncate font-mono text-[11px] text-[#7a8296]">{user?.email}</p>
                  <p className="mt-1 text-[11px] text-[#a3a9b8] capitalize">{role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false)
                    onLogout()
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#fda4af] hover:bg-[#1a1e28] transition-colors"
                >
                  <Icon name="logout" className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Workspace Columns */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Sidebar: Class Navigation (Visible on lg, hidden on small screens with clean tablet header select) */}
          <aside className="w-60 lg:w-64 shrink-0 border-r border-[rgba(238,240,245,0.08)] bg-[#07080d]/60 backdrop-blur-sm flex flex-col justify-between hidden lg:flex">
            <div className="flex flex-col flex-1 overflow-hidden p-3.5">
              <div className="flex items-center justify-between pb-3 px-1">
                <span className="text-xs font-medium text-[#7a8296]">
                  Classes
                </span>
                <span className="rounded bg-[#1a1e28] px-2 py-0.5 font-mono text-[11px] text-[#7a8296]">
                  {classes.length}
                </span>
              </div>

              {/* Class list */}
              <div className="flex-1 overflow-y-auto space-y-1 mt-1 pr-0.5">
                {classes.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[rgba(238,240,245,0.08)] p-4 text-center text-xs text-[#7a8296]">
                    {isTeacher ? 'No classes created' : 'No classes enrolled'}
                  </div>
                ) : (
                  classes.map((cls) => {
                    const cId = cls.id || cls.class_id
                    const isSelected = selectedClassId === cId
                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => setSelectedClassId(cId)}
                        className={`group relative flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border border-[rgba(238,240,245,0.18)] bg-[#1a1e28] text-[#eef0f5]'
                            : 'border border-transparent bg-transparent text-[#a3a9b8] hover:bg-[#11141c] hover:text-[#eef0f5]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <p className="truncate text-xs font-medium">
                            {cls.name || `Class ${cls.join_code || ''}`}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-[#7a8296]">
                            {cls.join_code ? `#${cls.join_code}` : 'Enrolled'}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="h-1.5 w-1.5 rounded-full bg-[#eef0f5] shrink-0" />
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </div>

            {/* Sidebar Bottom Action */}
            <div className="border-t border-[rgba(238,240,245,0.08)] p-3 bg-[#0b0d14]/40">
              {isTeacher ? (
                <button
                  type="button"
                  onClick={() => {
                    setCreateError('')
                    setNewClassName('')
                    setIsCreateClassOpen(true)
                  }}
                  className="btn-secondary flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  <span>New class</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setJoinError('')
                    setJoinCode('')
                    setIsJoinClassOpen(true)
                  }}
                  className="btn-secondary flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  <span>Join class</span>
                </button>
              )}
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto">
            {/* Tablet & Mobile Header Bar */}
            <div className="flex lg:hidden items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] p-3 px-4 sm:px-6">
              <select
                value={selectedClassId || ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="input-field rounded-lg px-3 py-2 text-xs flex-1 mr-3 font-medium"
              >
                {classes.length === 0 ? (
                  <option value="">No classes available</option>
                ) : (
                  classes.map((c) => {
                    const cId = c.id || c.class_id
                    return (
                      <option key={cId} value={cId}>
                        {c.name || `Class ${c.join_code || ''}`}
                      </option>
                    )
                  })
                )}
              </select>

              {isTeacher ? (
                <button
                  type="button"
                  onClick={() => setIsCreateClassOpen(true)}
                  className="btn-primary rounded-lg px-3 py-1.5 text-xs shrink-0"
                >
                  New class
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsJoinClassOpen(true)}
                  className="btn-primary rounded-lg px-3 py-1.5 text-xs shrink-0"
                >
                  Join
                </button>
              )}
            </div>

            <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 sm:py-6 pb-6">
              {!activeClass ? (
                /* Empty state */
                <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#7a8296]">
                    <Icon name="folder" className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-sm font-medium text-[#eef0f5]">
                    {isTeacher ? 'No class selected' : 'No class joined'}
                  </h2>
                  <p className="mt-1 max-w-xs text-xs text-[#7a8296]">
                    {isTeacher
                      ? 'Create or select a class to view and assign algorithmic exercises.'
                      : 'Join a class using the 8-character code from your teacher.'}
                  </p>
                  <div className="mt-5">
                    {isTeacher ? (
                      <button
                        type="button"
                        onClick={() => setIsCreateClassOpen(true)}
                        className="btn-primary rounded-lg px-4 py-2 text-xs"
                      >
                        Create class
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsJoinClassOpen(true)}
                        className="btn-primary rounded-lg px-4 py-2 text-xs"
                      >
                        Join class
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Class Dashboard */
                <div>
                  {/* Clean Class Header & Action Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] pb-5">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h1 className="text-base font-semibold tracking-tight text-[#eef0f5]">
                          {activeClass.name || 'Classroom'}
                        </h1>
                        {activeClass.join_code && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyJoinCode(activeClass.join_code)}
                              title="Click to copy join code"
                              className="inline-flex items-center gap-1.5 rounded-md border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2 py-0.5 font-mono text-[11px] text-[#a3a9b8] hover:text-[#eef0f5] hover:border-[rgba(238,240,245,0.2)] transition-colors"
                            >
                              <Icon name={copiedCode ? 'check' : 'copy'} className="h-3 w-3 text-[#7a8296]" />
                              <span>{copiedCode ? 'Copied' : activeClass.join_code}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setQrCodeModalData({ code: activeClass.join_code, name: activeClass.name })}
                              title="View QR Code"
                              className="inline-flex items-center gap-1 rounded-md border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2 py-0.5 text-[11px] text-[#a3a9b8] hover:text-[#38bdf8] hover:border-[#38bdf8]/30 transition-colors"
                            >
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="7" height="7" rx="1"/>
                                <rect x="14" y="3" width="7" height="7" rx="1"/>
                                <rect x="3" y="14" width="7" height="7" rx="1"/>
                                <rect x="14" y="14" width="7" height="7" rx="1"/>
                              </svg>
                              <span>QR</span>
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2.5 text-xs text-[#7a8296]">
                        <span className="font-mono">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span>
                        <span>•</span>
                        <span>{availableConcepts.length || 1} topics</span>
                        {!isTeacher && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-emerald-400">{solvedCount} solved ({progressPercent}%)</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      {isTeacher && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setAppointModalClass(activeClass)
                              setAdminError('')
                              setAdminSuccess('')
                            }}
                            className="btn-secondary rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5"
                          >
                            <Icon name="user" className="h-3.5 w-3.5 text-[#7a8296]" />
                            <span>Co-admin</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAnalyticsOpen(true)}
                            className="btn-secondary rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5"
                          >
                            <Icon name="chart" className="h-3.5 w-3.5 text-[#7a8296]" />
                            <span>Analytics</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsTaskCreatorOpen(true)}
                            className="btn-primary rounded-lg px-3.5 py-1.5 text-xs flex items-center gap-1.5"
                          >
                            <Icon name="plus" className="h-3.5 w-3.5" />
                            <span>Create task</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Filter & Search Toolbar */}
                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1 max-w-xl">
                      {/* Search Input */}
                      <div className="relative flex-1 min-w-[200px]">
                        <Icon
                          name="search"
                          className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a8296]"
                        />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search tasks..."
                          className="input-field w-full rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#eef0f5]"
                        />
                      </div>

                      {/* Concept Tag Selector */}
                      {availableConcepts.length > 0 && (
                        <select
                          value={selectedConcept}
                          onChange={(e) => setSelectedConcept(e.target.value)}
                          className="input-field rounded-lg px-2.5 py-1.5 text-xs text-[#a3a9b8]"
                        >
                          <option value="all">All topics</option>
                          {availableConcepts.map((con) => (
                            <option key={con} value={con}>
                              {con}
                            </option>
                          ))}
                        </select>
                      )}

                      {/* Status Filter for Students */}
                      {!isTeacher && (
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="input-field rounded-lg px-2.5 py-1.5 text-xs text-[#a3a9b8]"
                        >
                          <option value="all">All statuses</option>
                          <option value="unsolved">To solve</option>
                          <option value="solved">Completed</option>
                        </select>
                      )}
                    </div>

                    <div className="text-xs text-[#7a8296] font-mono shrink-0">
                      {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
                    </div>
                  </div>

                  {/* Tasks Grid */}
                  <div className="mt-4">
                    {tasksLoading ? (
                      <div className="surface-card rounded-xl p-12 flex flex-col items-center justify-center gap-2 text-xs text-[#7a8296]">
                        <Icon name="spinner" className="h-5 w-5 animate-spin text-[#38bdf8]" />
                        <span>Loading problems</span>
                      </div>
                    ) : filteredTasks.length === 0 ? (
                      <div className="surface-card rounded-xl p-8 text-center text-xs text-[#7a8296]">
                        {tasks.length === 0
                          ? isTeacher
                            ? 'No tasks created yet for this class'
                            : 'No problems assigned yet'
                          : 'No tasks match criteria'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {filteredTasks.map((t) => {
                          const isSolved = solvedTaskIds.includes(t.id)
                          return (
                            <div
                              key={t.id}
                              className="surface-card rounded-xl p-4 flex flex-col justify-between hover:border-[rgba(238,240,245,0.18)] transition-colors group"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    {isSolved ? (
                                      <span
                                        title="Solved"
                                        className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 shrink-0"
                                      >
                                        <Icon name="check" className="h-2.5 w-2.5" />
                                      </span>
                                    ) : (
                                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[rgba(238,240,245,0.06)] text-[#7a8296] shrink-0 text-[10px] font-mono">
                                        •
                                      </span>
                                    )}
                                    <h3 className="text-xs font-medium text-[#eef0f5] group-hover:text-white transition-colors">
                                      {t.title}
                                    </h3>
                                  </div>

                                  {t.concept_tag && (
                                    <span className="rounded border border-[rgba(238,240,245,0.06)] bg-[#07080d] px-2 py-0.5 text-[10px] font-mono text-[#a3a9b8] shrink-0">
                                      {t.concept_tag}
                                    </span>
                                  )}
                                </div>

                                <p className="mt-2 text-xs leading-relaxed text-[#7a8296] line-clamp-2">
                                  {t.description || t.theory || 'No description provided'}
                                </p>

                                {/* Student Grade & Feedback Badge */}
                                {!isTeacher && (t.student_grade !== null && t.student_grade !== undefined || t.student_status === 'solved') && (
                                  <div className="mt-3 flex items-center justify-between rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07080d] px-2.5 py-1.5 font-mono text-[11px]">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[#7a8296]">Grade:</span>
                                      <span className={`font-semibold ${
                                        (t.student_grade ?? 10) >= 7 ? 'text-emerald-400' : (t.student_grade ?? 10) >= 5 ? 'text-amber-400' : 'text-rose-400'
                                      }`}>
                                        {t.student_grade !== null && t.student_grade !== undefined ? `${t.student_grade} / 10` : '10 / 10 (Auto)'}
                                      </span>
                                    </div>
                                    {t.student_feedback && (
                                      <span className="text-[10px] text-[#a3a9b8] truncate max-w-[140px]" title={t.student_feedback}>
                                        "{t.student_feedback}"
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="mt-4 flex items-center justify-between border-t border-[rgba(238,240,245,0.06)] pt-2.5 text-xs">
                                <span className="font-mono text-[11px] text-[#7a8296]">
                                  {t.test_cases?.length || 3} test cases
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setActiveTaskForEditor(t)}
                                  className="btn-primary rounded-lg px-2.5 py-1 text-xs flex items-center gap-1.5"
                                >
                                  <span>{isSolved ? 'Review' : 'Solve'}</span>
                                  <span className="text-[10px]">&rarr;</span>
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Modal: Create Class (Teachers) */}
      {isCreateClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-md rounded-xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-xs font-semibold text-[#eef0f5]">New classroom</h3>
              <button
                type="button"
                onClick={() => setIsCreateClassOpen(false)}
                title="Close"
                className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
              >
                &times;
              </button>
            </div>

            <p className="mt-3 text-xs text-[#7a8296]">
              An 8-character invitation code will be generated for student enrollment.
            </p>

            <form onSubmit={handleCreateClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a3a9b8] mb-1.5">
                  Class name
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Data Structures & Algorithms"
                  disabled={creatingClass}
                  className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#eef0f5]"
                />
              </div>

              {createError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2 text-xs text-red-300">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateClassOpen(false)}
                  className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingClass || !newClassName.trim()}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                >
                  {creatingClass ? 'Creating...' : 'Create class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Join Class (Students) */}
      {isJoinClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-md rounded-xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-xs font-semibold text-[#eef0f5]">Join class</h3>
              <button
                type="button"
                onClick={() => setIsJoinClassOpen(false)}
                title="Close"
                className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
              >
                &times;
              </button>
            </div>

            <p className="mt-3 text-xs text-[#7a8296]">
              Enter the 8-character invite code from your teacher, or scan their QR code.
            </p>

            <form onSubmit={handleJoinClass} className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#a3a9b8]">
                    Class code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsJoinClassOpen(false)
                      setIsQrScannerOpen(true)
                    }}
                    className="text-xs text-[#38bdf8] hover:underline flex items-center gap-1"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="7" height="7" rx="1"/>
                      <rect x="14" y="3" width="7" height="7" rx="1"/>
                      <rect x="3" y="14" width="7" height="7" rx="1"/>
                      <rect x="14" y="14" width="7" height="7" rx="1"/>
                    </svg>
                    <span>Scan QR code</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="7K2M9XP1"
                  disabled={joiningClass}
                  className="input-field w-full rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#eef0f5]"
                />
              </div>

              {joinError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2 text-xs text-red-300">
                  {joinError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsJoinClassOpen(false)}
                  className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                >
                  {joiningClass ? 'Joining...' : 'Join'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Appoint Co-Admin Modal */}
      {appointModalClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-sm rounded-xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-xs font-semibold text-[#eef0f5]">Add co-admin</h3>
              <button
                type="button"
                onClick={() => setAppointModalClass(null)}
                title="Close"
                className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
              >
                &times;
              </button>
            </div>

            <p className="mt-3 text-xs text-[#a3a9b8]">
              Grant management permissions for{' '}
              <span className="text-[#eef0f5] font-medium">{appointModalClass.name}</span>.
            </p>

            <form onSubmit={handleAddAdminSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#7a8296] mb-1.5">
                  Teacher email
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="colleague@university.edu"
                  disabled={addingAdmin}
                  className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#eef0f5]"
                />
              </div>

              {adminError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2 text-xs text-red-300">
                  {adminError}
                </div>
              )}
              {adminSuccess && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2 text-xs text-emerald-300">
                  {adminSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAppointModalClass(null)}
                  className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingAdmin || !adminEmail.trim()}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                >
                  {addingAdmin ? 'Granting...' : 'Add admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Creator Modal */}
      {isTaskCreatorOpen && selectedClassId && (
        <TaskCreatorModal
          classId={selectedClassId}
          token={token}
          onClose={() => setIsTaskCreatorOpen(false)}
          onTaskCreated={(newTask) => setTasks((prev) => [newTask, ...prev])}
        />
      )}

      {/* Class Analytics & Grading Modal */}
      {isAnalyticsOpen && selectedClassId && (
        <ClassAnalyticsModal
          classId={selectedClassId}
          className={activeClass?.name}
          token={token}
          tasks={tasks}
          onClose={() => setIsAnalyticsOpen(false)}
        />
      )}

      {/* QR Code Display Modal for Teacher / Classroom */}
      {qrCodeModalData && (
        <QRCodeModal
          code={qrCodeModalData.code}
          className={qrCodeModalData.name}
          onClose={() => setQrCodeModalData(null)}
        />
      )}

      {/* QR Code Scanner Modal for Student */}
      {isQrScannerOpen && (
        <QRScannerModal
          onScanSuccess={(scannedCode) => {
            setIsQrScannerOpen(false)
            setJoinCode(scannedCode.toUpperCase())
            setIsJoinClassOpen(true)
          }}
          onClose={() => setIsQrScannerOpen(false)}
        />
      )}
    </div>
  )
}

export default WorkspaceShell
