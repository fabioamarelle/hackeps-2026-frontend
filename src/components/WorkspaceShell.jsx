import { useState, useEffect } from 'react'
import { Brand, Icon, UserIdenticon } from './Icons.jsx'
import { GraphEditor } from './GraphEditor.jsx'
import { TaskCreatorModal } from './TaskCreatorModal.jsx'
import { ClassAnalyticsModal } from './ClassAnalyticsModal.jsx'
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
      setJoinError(err.message || 'Failed to join class. Verify the code.')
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
      {/* Background Grid Pattern */}
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-40 z-0" />

      {/* Main Container Layout */}
      <div className="relative z-10 flex h-full w-full flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14]/95 px-6 backdrop-blur-md">
          <div className="flex items-center gap-6">
            <Brand />
            <div className="h-4 w-[1px] bg-[rgba(238,240,245,0.12)] hidden sm:block" />
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2.5 py-0.5 text-[11px] font-medium text-[#7a8296]">
              <span className={`h-1.5 w-1.5 rounded-full ${isTeacher ? 'bg-indigo-400' : 'bg-emerald-400'}`} />
              {isTeacher ? 'Instructor Workspace' : 'Student Workspace'}
            </span>
          </div>

          {/* User Controls */}
          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2.5 rounded-full border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-1.5 pr-3 hover:border-[rgba(238,240,245,0.2)] transition-colors"
            >
              <UserIdenticon seed={user?.email || displayName} size={22} />
              <span className="max-w-[130px] truncate text-xs font-medium text-[#eef0f5]">
                {displayName}
              </span>
              <Icon name="chevronDown" className="h-3 w-3 text-[#7a8296]" />
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 top-11 mt-1 w-56 rounded-xl border border-[rgba(238,240,245,0.1)] bg-[#11141c] p-1.5 shadow-xl z-50">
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

        {/* Workspace Body: Left Sidebar (Classes) + Right Workspace (Dashboard) */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Sidebar: Class Navigation */}
          <aside className="w-72 shrink-0 border-r border-[rgba(238,240,245,0.08)] bg-[#07080d]/60 backdrop-blur-sm flex flex-col justify-between hidden md:flex">
            <div className="flex flex-col flex-1 overflow-hidden p-4">
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-center gap-2">
                  <Icon name="folder" className="h-4 w-4 text-[#7a8296]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#7a8296]">
                    Classes
                  </span>
                </div>
                <span className="rounded bg-[#1a1e28] px-2 py-0.5 font-mono text-[11px] text-[#7a8296]">
                  {classes.length}
                </span>
              </div>

              {/* Class list */}
              <div className="flex-1 overflow-y-auto space-y-1 pr-1 mt-1">
                {classes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[rgba(238,240,245,0.08)] p-5 text-center text-xs text-[#7a8296]">
                    {isTeacher ? 'No classes created yet.' : 'No enrolled classes.'}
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
                        className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition-all ${
                          isSelected
                            ? 'border border-[rgba(238,240,245,0.2)] bg-[#1a1e28] text-[#eef0f5] shadow-sm'
                            : 'border border-transparent bg-transparent text-[#a3a9b8] hover:bg-[#11141c] hover:text-[#eef0f5]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <p className="truncate text-xs font-medium">
                            {cls.name || `Class ${cls.join_code || ''}`}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#7a8296]">
                            <span className="font-mono text-[10px] uppercase">
                              {cls.join_code ? `#${cls.join_code}` : 'Enrolled'}
                            </span>
                          </div>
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
            <div className="border-t border-[rgba(238,240,245,0.08)] p-4 bg-[#0b0d14]/40">
              {isTeacher ? (
                <button
                  type="button"
                  onClick={() => {
                    setCreateError('')
                    setNewClassName('')
                    setIsCreateClassOpen(true)
                  }}
                  className="btn-secondary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  <span>Create new class</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setJoinError('')
                    setJoinCode('')
                    setIsJoinClassOpen(true)
                  }}
                  className="btn-secondary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  <span>Join class with code</span>
                </button>
              )}
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto">
            {/* Mobile Class Selector Bar (visible only on small screens) */}
            <div className="flex md:hidden items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] p-3 px-6">
              <select
                value={selectedClassId || ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="input-field rounded-lg px-3 py-1.5 text-xs flex-1 mr-3"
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

            <div className="mx-auto max-w-5xl px-6 py-8">
              {!activeClass ? (
                /* Empty state when no class selected / enrolled */
                <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#7a8296]">
                    <Icon name="folder" className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 text-base font-medium text-[#eef0f5]">
                    {isTeacher ? 'Select or create a classroom' : 'No class selected'}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-[#7a8296]">
                    {isTeacher
                      ? 'Create a classroom to assign visual algorithm tasks and track student performance.'
                      : 'Enroll into your instructor’s course using an 8-character invitation code to unlock tasks.'}
                  </p>
                  <div className="mt-6">
                    {isTeacher ? (
                      <button
                        type="button"
                        onClick={() => setIsCreateClassOpen(true)}
                        className="btn-primary rounded-xl px-4 py-2.5 text-xs"
                      >
                        Create your first class
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsJoinClassOpen(true)}
                        className="btn-primary rounded-xl px-4 py-2.5 text-xs"
                      >
                        Join a class
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Class Dashboard */
                <div>
                  {/* Class Banner / Header */}
                  <div className="surface-card rounded-2xl p-6 sm:p-7 relative overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h1 className="text-xl font-semibold tracking-tight text-[#eef0f5]">
                            {activeClass.name || 'Classroom'}
                          </h1>
                          {activeClass.join_code && (
                            <button
                              type="button"
                              onClick={() => copyJoinCode(activeClass.join_code)}
                              title="Click to copy join code"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07080d] px-2.5 py-1 font-mono text-[11px] text-[#a3a9b8] hover:text-[#eef0f5] hover:border-[rgba(238,240,245,0.2)] transition-colors"
                            >
                              <Icon name={copiedCode ? "check" : "copy"} className="h-3 w-3 text-[#7a8296]" />
                              <span>{copiedCode ? 'Copied!' : activeClass.join_code}</span>
                            </button>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs text-[#7a8296]">
                          {isTeacher
                            ? 'Manage problem assignments, view test coverage, and track student completion.'
                            : 'Solve interactive visual graph problems and test algorithms against test cases.'}
                        </p>
                      </div>

                      {/* Action buttons on banner */}
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {isTeacher ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAppointModalClass(activeClass)
                                setAdminError('')
                                setAdminSuccess('')
                              }}
                              className="btn-secondary rounded-xl px-3.5 py-2 text-xs flex items-center gap-1.5"
                            >
                              <Icon name="user" className="h-3.5 w-3.5 text-[#7a8296]" />
                              <span>Add teacher</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsAnalyticsOpen(true)}
                              className="btn-secondary rounded-xl px-3.5 py-2 text-xs flex items-center gap-1.5"
                            >
                              <Icon name="chart" className="h-3.5 w-3.5 text-[#7a8296]" />
                              <span>Analytics</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsTaskCreatorOpen(true)}
                              className="btn-primary rounded-xl px-4 py-2 text-xs flex items-center gap-1.5"
                            >
                              <Icon name="plus" className="h-3.5 w-3.5" />
                              <span>Create task</span>
                            </button>
                          </>
                        ) : (
                          /* Student Progress pill */
                          <div className="flex items-center gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#07080d] px-3.5 py-2">
                            <div className="text-right">
                              <p className="text-[10px] uppercase font-semibold text-[#7a8296]">Solved</p>
                              <p className="font-mono text-xs font-medium text-[#eef0f5]">
                                {solvedCount} / {tasks.length}
                              </p>
                            </div>
                            <div className="h-7 w-[1px] bg-[rgba(238,240,245,0.08)]" />
                            <div className="text-right">
                              <p className="text-[10px] uppercase font-semibold text-[#7a8296]">Score</p>
                              <p className="font-mono text-xs font-medium text-emerald-400">
                                {progressPercent}%
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-[rgba(238,240,245,0.06)] pt-5">
                      <div className="rounded-xl bg-[#07080d]/60 p-3 border border-[rgba(238,240,245,0.04)]">
                        <span className="text-[11px] text-[#7a8296]">Assigned Tasks</span>
                        <p className="mt-1 font-mono text-base font-semibold text-[#eef0f5]">
                          {tasks.length}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#07080d]/60 p-3 border border-[rgba(238,240,245,0.04)]">
                        <span className="text-[11px] text-[#7a8296]">Topics</span>
                        <p className="mt-1 font-mono text-base font-semibold text-[#eef0f5]">
                          {availableConcepts.length || 1}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#07080d]/60 p-3 border border-[rgba(238,240,245,0.04)]">
                        <span className="text-[11px] text-[#7a8296]">Completed</span>
                        <p className="mt-1 font-mono text-base font-semibold text-emerald-400">
                          {solvedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#07080d]/60 p-3 border border-[rgba(238,240,245,0.04)]">
                        <span className="text-[11px] text-[#7a8296]">Class Code</span>
                        <p className="mt-1 font-mono text-base font-semibold text-[#a3a9b8]">
                          {activeClass.join_code || '---'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Filter & Search Toolbar */}
                  <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                          placeholder="Search tasks by name or description..."
                          className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs text-[#eef0f5]"
                        />
                      </div>

                      {/* Concept Tag Selector */}
                      {availableConcepts.length > 0 && (
                        <select
                          value={selectedConcept}
                          onChange={(e) => setSelectedConcept(e.target.value)}
                          className="input-field rounded-xl px-3 py-2 text-xs text-[#a3a9b8]"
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
                          className="input-field rounded-xl px-3 py-2 text-xs text-[#a3a9b8]"
                        >
                          <option value="all">All statuses</option>
                          <option value="unsolved">To solve</option>
                          <option value="solved">Completed</option>
                        </select>
                      )}
                    </div>

                    <div className="text-xs text-[#7a8296] font-mono shrink-0">
                      Showing {filteredTasks.length} of {tasks.length} tasks
                    </div>
                  </div>

                  {/* Tasks Grid */}
                  <div className="mt-5">
                    {tasksLoading ? (
                      <div className="surface-card rounded-2xl p-16 flex flex-col items-center justify-center gap-3 text-xs text-[#7a8296]">
                        <Icon name="spinner" className="h-6 w-6 animate-spin text-[#38bdf8]" />
                        <span>Loading problems...</span>
                      </div>
                    ) : filteredTasks.length === 0 ? (
                      <div className="surface-card rounded-2xl p-12 text-center text-xs text-[#7a8296]">
                        {tasks.length === 0
                          ? isTeacher
                            ? 'No tasks created for this class yet. Click "Create task" above.'
                            : 'No problems assigned in this class yet.'
                          : 'No tasks match your filter criteria.'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredTasks.map((t) => {
                          const isSolved = solvedTaskIds.includes(t.id)
                          return (
                            <div
                              key={t.id}
                              className="surface-card rounded-xl p-5 flex flex-col justify-between hover:border-[rgba(238,240,245,0.18)] transition-all group"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    {isSolved ? (
                                      <span
                                        title="Solved"
                                        className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 shrink-0"
                                      >
                                        <Icon name="check" className="h-3 w-3" />
                                      </span>
                                    ) : (
                                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[rgba(238,240,245,0.06)] text-[#7a8296] shrink-0 text-[10px] font-mono">
                                        •
                                      </span>
                                    )}
                                    <h3 className="text-xs font-semibold text-[#eef0f5] group-hover:text-white transition-colors">
                                      {t.title}
                                    </h3>
                                  </div>

                                  {t.concept_tag && (
                                    <span className="rounded-md border border-[rgba(238,240,245,0.06)] bg-[#07080d] px-2 py-0.5 text-[10px] font-mono text-[#a3a9b8] shrink-0">
                                      {t.concept_tag}
                                    </span>
                                  )}
                                </div>

                                <p className="mt-2 text-xs leading-relaxed text-[#7a8296] line-clamp-2">
                                  {t.description || t.theory || 'No description provided.'}
                                </p>
                              </div>

                              <div className="mt-5 flex items-center justify-between border-t border-[rgba(238,240,245,0.06)] pt-3 text-xs">
                                <span className="font-mono text-[11px] text-[#7a8296]">
                                  {t.test_cases?.length || 3} test cases
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setActiveTaskForEditor(t)}
                                  className="btn-primary rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5"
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
          <div className="surface-card w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-sm font-semibold text-[#eef0f5]">Create a new classroom</h3>
              <button
                type="button"
                onClick={() => setIsCreateClassOpen(false)}
                className="text-xs text-[#7a8296] hover:text-[#eef0f5] p-1"
              >
                &times;
              </button>
            </div>

            <p className="mt-3 text-xs text-[#7a8296]">
              A unique 8-character invitation code will be generated automatically for your students.
            </p>

            <form onSubmit={handleCreateClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a3a9b8] mb-1.5">
                  Classroom Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g. Data Structures & Algorithms 101"
                  disabled={creatingClass}
                  className="input-field w-full rounded-xl px-3.5 py-2 text-xs text-[#eef0f5]"
                />
              </div>

              {createError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateClassOpen(false)}
                  className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-4 py-2 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingClass || !newClassName.trim()}
                  className="btn-primary rounded-xl px-4 py-2 text-xs disabled:opacity-50"
                >
                  {creatingClass ? 'Creating...' : 'Create Classroom'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Join Class (Students) */}
      {isJoinClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-sm font-semibold text-[#eef0f5]">Join a class</h3>
              <button
                type="button"
                onClick={() => setIsJoinClassOpen(false)}
                className="text-xs text-[#7a8296] hover:text-[#eef0f5] p-1"
              >
                &times;
              </button>
            </div>

            <p className="mt-3 text-xs text-[#7a8296]">
              Enter the 8-character invite code provided by your teacher.
            </p>

            <form onSubmit={handleJoinClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a3a9b8] mb-1.5">
                  Class Join Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. 7K2M9XP1"
                  disabled={joiningClass}
                  className="input-field w-full rounded-xl px-3.5 py-2 font-mono text-xs uppercase tracking-wider text-[#eef0f5]"
                />
              </div>

              {joinError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                  {joinError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsJoinClassOpen(false)}
                  className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-4 py-2 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-primary rounded-xl px-4 py-2 text-xs disabled:opacity-50"
                >
                  {joiningClass ? 'Joining...' : 'Enroll in Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Appoint Co-Admin Modal */}
      {appointModalClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-sm font-semibold text-[#eef0f5]">Add teacher co-admin</h3>
              <button
                type="button"
                onClick={() => setAppointModalClass(null)}
                className="text-xs text-[#7a8296] hover:text-[#eef0f5] p-1"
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
                  Teacher email address
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="colleague@university.edu"
                  disabled={addingAdmin}
                  className="input-field w-full rounded-xl px-3.5 py-2 text-xs text-[#eef0f5]"
                />
              </div>

              {adminError && (
                <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                  {adminError}
                </div>
              )}
              {adminSuccess && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2.5 text-xs text-emerald-300">
                  {adminSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAppointModalClass(null)}
                  className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-4 py-2 text-xs text-[#a3a9b8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingAdmin || !adminEmail.trim()}
                  className="btn-primary rounded-xl px-4 py-2 text-xs disabled:opacity-50"
                >
                  {addingAdmin ? 'Granting...' : 'Appoint Admin'}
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
    </div>
  )
}

export default WorkspaceShell
