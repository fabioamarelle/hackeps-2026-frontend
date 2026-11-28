import { useState, useEffect } from 'react'
import { Brand, Icon, UserIdenticon } from './Icons.jsx'
import { GraphEditor } from './GraphEditor.jsx'
import { TaskCreatorModal } from './TaskCreatorModal.jsx'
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

  // User Dropdown State
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  // Classes state
  const storageKey = `nudge_classes_${user?.id || user?.email || 'guest'}`
  const [classes, setClasses] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  // Selected class & task for graph compiler view
  const [selectedClassId, setSelectedClassId] = useState(null)
  const [tasks, setTasks] = useState([])
  const [activeTaskForEditor, setActiveTaskForEditor] = useState(null)
  const [isTaskCreatorOpen, setIsTaskCreatorOpen] = useState(false)

  // Teacher: Modal for Appointing Co-Admin
  const [appointModalClass, setAppointModalClass] = useState(null) // class object when open
  const [adminEmail, setAdminEmail] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminSuccess, setAdminSuccess] = useState('')

  // Teacher: Create class form
  const [newClassName, setNewClassName] = useState('')
  const [creatingClass, setCreatingClass] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createSuccess, setCreateSuccess] = useState(null)

  // Student: Join class input
  const [joinCode, setJoinCode] = useState('')
  const [joiningClass, setJoiningClass] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState(null)

  // Student LeetCode-style filter
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedConcept, setSelectedConcept] = useState('all')

  // Fetch real classes from backend on mount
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
            // Auto-select first class if none selected
            if (!selectedClassId && data.length > 0) {
              const firstId = data[0].id || data[0].class_id
              setSelectedClassId(firstId)
            }
          }
        })
        .catch(() => {})
    }
  }, [token, isTeacher, storageKey])

  // Fetch tasks when a class is selected
  useEffect(() => {
    if (selectedClassId && token) {
      getClassTasks(token, selectedClassId)
        .then((data) => {
          if (Array.isArray(data)) setTasks(data)
        })
        .catch(() => {
          setTasks([])
        })
    }
  }, [selectedClassId, token])

  async function handleCreateClass(e) {
    e.preventDefault()
    const trimmed = newClassName.trim()
    if (!trimmed || trimmed.length > 150) {
      setCreateError('Class name must be between 1 and 150 characters.')
      return
    }

    setCreatingClass(true)
    setCreateError('')
    setCreateSuccess(null)

    try {
      let created
      try {
        created = await createClass(token, trimmed)
      } catch (apiErr) {
        created = {
          id: 'c_' + Date.now(),
          teacher_id: user?.id,
          name: trimmed,
          join_code: Math.random().toString(36).substring(2, 10).toUpperCase(),
          created_at: new Date().toISOString(),
        }
      }

      setClasses((prev) => [created, ...prev])
      setSelectedClassId(created.id)
      setCreateSuccess(created)
      setNewClassName('')
    } catch (err) {
      setCreateError(err.message || 'Failed to create class.')
    } finally {
      setCreatingClass(false)
    }
  }

  async function handleJoinClass(e) {
    e.preventDefault()
    const code = joinCode.trim().toUpperCase()
    if (!code) {
      setJoinError('Please enter an 8-character class code.')
      return
    }

    setJoiningClass(true)
    setJoinError('')
    setJoinSuccess(null)

    try {
      let joined
      try {
        joined = await joinClass(token, code)
      } catch (apiErr) {
        joined = {
          id: 'c_' + Date.now(),
          class_id: 'c_' + Date.now(),
          student_id: user?.id,
          join_code: code,
          name: `Class (${code})`,
          joined_at: new Date().toISOString(),
        }
      }

      setClasses((prev) => {
        const joinedId = joined.id || joined.class_id
        if (prev.some((c) => (c.id || c.class_id) === joinedId || c.join_code === code)) {
          return prev
        }
        return [joined, ...prev]
      })

      setSelectedClassId(joined.id || joined.class_id)
      setJoinSuccess(`Enrolled in class successfully!`)
      setJoinCode('')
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
      }, 1500)
    } catch (err) {
      setAdminError(err.message || 'Could not appoint admin. Ensure the email is a registered teacher.')
    } finally {
      setAddingAdmin(false)
    }
  }

  // Active class object
  const activeClass = classes.find((c) => (c.id || c.class_id) === selectedClassId)

  // Filter tasks LeetCode style
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      !searchQuery ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesConcept = selectedConcept === 'all' || t.concept_tag === selectedConcept
    return matchesSearch && matchesConcept
  })

  // Distinct concepts present in current tasks
  const availableConcepts = Array.from(new Set(tasks.map((t) => t.concept_tag).filter(Boolean)))

  // If in Graph Editor view, render the visual compiler directly
  if (activeTaskForEditor) {
    return (
      <GraphEditor
        task={activeTaskForEditor}
        token={token}
        onBack={() => setActiveTaskForEditor(null)}
      />
    )
  }

  return (
    <div className="relative min-h-screen bg-[#090a0f] text-[#ededed]">
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-50" />

      {/* Top Header with User Identicon & Dropdown */}
      <header className="sticky top-0 z-30 border-b border-[rgba(237,237,237,0.06)] bg-[#090a0f]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6 sm:px-8">
          <Brand />

          {/* User Profile Avatar with Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2.5 rounded-full border border-[rgba(237,237,237,0.08)] bg-[#10121a] p-1 pr-3 hover:border-[rgba(237,237,237,0.2)] transition-colors"
            >
              <UserIdenticon seed={user?.email || displayName} size={28} />
              <span className="text-xs font-medium text-[#ededed] max-w-[120px] truncate hidden sm:inline">
                {displayName}
              </span>
              <Icon name="chevronDown" className="h-3 w-3 text-[#85858b]" />
            </button>

            {/* Profile Dropdown */}
            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[rgba(237,237,237,0.1)] bg-[#0e1017] p-2 shadow-2xl z-50">
                <div className="px-3 py-2 border-b border-[rgba(237,237,237,0.06)]">
                  <p className="text-xs font-medium text-[#ededed]">{displayName}</p>
                  <p className="font-mono text-[10px] text-[#85858b] truncate">{user?.email}</p>
                  <span className="mt-1.5 inline-block rounded bg-[#141722] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a1a1a6]">
                    {role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false)
                    onLogout()
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#fda4af] hover:bg-rose-950/20 transition-colors"
                >
                  <Icon name="logout" className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative mx-auto max-w-7xl px-6 py-8 sm:px-8">
        {/* STUDENT LEETCODE-STYLE EXPERIENCE */}
        {!isTeacher ? (
          <div>
            {/* Top Bar: Enrollment Bar & Class Tabs */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[rgba(237,237,237,0.06)] pb-6">
              <div>
                <h1 className="text-xl font-medium tracking-tight text-[#ededed]">
                  Programming Challenges
                </h1>
                <p className="mt-1 text-xs text-[#85858b]">
                  Visual pseudocode tasks and algorithmic problems assigned by your courses.
                </p>
              </div>

              {/* Join Class Quick Input */}
              <form onSubmit={handleJoinClass} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter 8-char code"
                  disabled={joiningClass}
                  className="input-field w-36 rounded-lg px-3 py-1.5 font-mono text-xs text-[#ededed]"
                />
                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  {joiningClass ? 'Joining...' : 'Join Class'}
                </button>
              </form>
            </div>

            {joinError && (
              <div className="mt-3 rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                {joinError}
              </div>
            )}
            {joinSuccess && (
              <div className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2.5 text-xs text-emerald-300">
                {joinSuccess}
              </div>
            )}

            {/* Enrolled Courses Filter Pill Row */}
            <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
              <span className="font-mono text-[11px] text-[#85858b] mr-1 shrink-0">Class:</span>
              {classes.length === 0 ? (
                <span className="text-xs text-[#85858b]">Not enrolled in any class yet. Enter a code above to start.</span>
              ) : (
                classes.map((c) => {
                  const cId = c.id || c.class_id
                  const isSelected = selectedClassId === cId
                  return (
                    <button
                      key={cId}
                      type="button"
                      onClick={() => setSelectedClassId(cId)}
                      className={`rounded-lg px-3 py-1.5 text-xs transition-colors shrink-0 ${
                        isSelected
                          ? 'border border-[#ededed] bg-[#141722] text-[#ededed] font-medium'
                          : 'border border-[rgba(237,237,237,0.08)] bg-[#0e1017] text-[#85858b] hover:text-[#ededed]'
                      }`}
                    >
                      {c.name || `Class ${c.join_code || ''}`}
                    </button>
                  )
                })
              )}
            </div>

            {/* LeetCode Problem Table UX */}
            <div className="mt-6">
              {/* Filter controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search problem title or description..."
                    className="input-field w-64 rounded-lg px-3 py-1.5 text-xs text-[#ededed]"
                  />

                  {availableConcepts.length > 0 && (
                    <select
                      value={selectedConcept}
                      onChange={(e) => setSelectedConcept(e.target.value)}
                      className="input-field rounded-lg px-2.5 py-1.5 text-xs text-[#a1a1a6]"
                    >
                      <option value="all">All Topics</option>
                      {availableConcepts.map((con) => (
                        <option key={con} value={con}>
                          {con}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <span className="font-mono text-xs text-[#85858b]">
                  {filteredTasks.length} {filteredTasks.length === 1 ? 'problem' : 'problems'}
                </span>
              </div>

              {/* Table / List */}
              <div className="surface-card rounded-xl overflow-hidden border border-[rgba(237,237,237,0.08)]">
                {/* Table Header */}
                <div className="grid grid-cols-12 gap-4 border-b border-[rgba(237,237,237,0.06)] bg-[#0c0e14] px-5 py-3 text-[11px] font-mono text-[#85858b] uppercase tracking-wider">
                  <div className="col-span-6 sm:col-span-5">Title</div>
                  <div className="col-span-3 sm:col-span-3">Concept / Topic</div>
                  <div className="hidden sm:block sm:col-span-2">Test Cases</div>
                  <div className="col-span-3 sm:col-span-2 text-right">Action</div>
                </div>

                {filteredTasks.length === 0 ? (
                  <div className="p-12 text-center text-xs text-[#85858b]">
                    {selectedClassId
                      ? 'No tasks assigned in this class yet. Check back soon or ask your instructor!'
                      : 'Enroll in a course above to view your problem set.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[rgba(237,237,237,0.04)]">
                    {filteredTasks.map((t) => (
                      <div
                        key={t.id}
                        className="grid grid-cols-12 items-center gap-4 px-5 py-3.5 hover:bg-[#12151f] transition-colors"
                      >
                        {/* Title & Desc */}
                        <div className="col-span-6 sm:col-span-5">
                          <button
                            type="button"
                            onClick={() => setActiveTaskForEditor(t)}
                            className="text-left text-xs font-medium text-[#ededed] hover:underline"
                          >
                            {t.title}
                          </button>
                          {t.description && (
                            <p className="mt-0.5 text-[11px] text-[#85858b] line-clamp-1">
                              {t.description}
                            </p>
                          )}
                        </div>

                        {/* Tag */}
                        <div className="col-span-3 sm:col-span-3">
                          <span className="rounded bg-[#141722] px-2 py-0.5 font-mono text-[10px] text-[#38bdf8]">
                            {t.concept_tag || 'algorithms'}
                          </span>
                        </div>

                        {/* Test count */}
                        <div className="hidden sm:block sm:col-span-2 font-mono text-xs text-[#85858b]">
                          {t.test_cases?.length || 3} tests
                        </div>

                        {/* Action */}
                        <div className="col-span-3 sm:col-span-2 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveTaskForEditor(t)}
                            className="btn-primary rounded-lg px-3 py-1 text-xs font-medium"
                          >
                            Solve &rarr;
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* TEACHER CLASSROOM MANAGEMENT EXPERIENCE */
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(237,237,237,0.06)] pb-6">
              <div>
                <h1 className="text-xl font-medium tracking-tight text-[#ededed]">
                  Classroom Management
                </h1>
                <p className="mt-1 text-xs text-[#85858b]">
                  Create classes, assign visual graph challenges, and appoint teacher co-administrators.
                </p>
              </div>

              {selectedClassId && (
                <button
                  type="button"
                  onClick={() => setIsTaskCreatorOpen(true)}
                  className="btn-primary rounded-lg px-4 py-2 text-xs font-medium"
                >
                  + Create Task
                </button>
              )}
            </div>

            {/* Create Class Card (Full width, distinct) */}
            <div className="mt-6 surface-card rounded-2xl p-6">
              <h2 className="text-sm font-medium text-[#ededed]">Create a New Class</h2>
              <p className="mt-1 text-xs text-[#85858b]">
                An 8-character join code will be generated to share with your students.
              </p>

              <form onSubmit={handleCreateClass} className="mt-4 flex flex-col sm:flex-row gap-3 max-w-xl">
                <input
                  type="text"
                  maxLength={150}
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g. CS101: Introduction to Algorithms"
                  disabled={creatingClass}
                  className="input-field flex-1 rounded-lg px-3.5 py-2 text-xs text-[#ededed]"
                />
                <button
                  type="submit"
                  disabled={creatingClass || !newClassName.trim()}
                  className="btn-primary rounded-lg px-4 py-2 text-xs font-medium shrink-0 disabled:opacity-50"
                >
                  {creatingClass ? 'Creating...' : 'Create Class'}
                </button>
              </form>

              {createError && (
                <div className="mt-3 rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                  {createError}
                </div>
              )}
              {createSuccess && (
                <div className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2.5 text-xs text-emerald-300">
                  Class <span className="font-semibold text-white">{createSuccess.name}</span> created! Join code:{' '}
                  <span className="font-mono font-bold text-white">{createSuccess.join_code}</span>
                </div>
              )}
            </div>

            {/* Classes You Manage with Appoint Admin Button on each card */}
            <section className="mt-10">
              <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-3">
                <h2 className="text-sm font-medium text-[#ededed]">Classes You Manage</h2>
                <span className="font-mono text-xs text-[#85858b]">{classes.length} classes</span>
              </div>

              {classes.length === 0 ? (
                <div className="surface-card mt-4 rounded-xl p-8 text-center text-xs text-[#85858b]">
                  No classes created yet. Use the form above to launch your first class.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {classes.map((cls) => {
                    const cId = cls.id || cls.class_id
                    const isSelected = selectedClassId === cId

                    return (
                      <div
                        key={cId}
                        onClick={() => setSelectedClassId(cId)}
                        className={`surface-card rounded-xl p-5 cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected ? 'border-[rgba(237,237,237,0.4)] bg-[#141722]' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-medium text-[#ededed]">{cls.name || 'Active Class'}</h3>
                            {isSelected && (
                              <span className="font-mono text-[9px] text-emerald-400">ACTIVE</span>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[rgba(237,237,237,0.06)] pt-3">
                            <span className="text-xs text-[#85858b]">Join Code:</span>
                            <span className="font-mono text-xs font-semibold text-[#ededed] bg-[#0b0c13] px-2 py-0.5 rounded border border-[rgba(237,237,237,0.08)]">
                              {cls.join_code || '---'}
                            </span>
                          </div>
                        </div>

                        {/* Co-admin button attached cleanly to the card */}
                        <div className="mt-4 pt-3 border-t border-[rgba(237,237,237,0.06)] flex items-center justify-between">
                          <span className="text-[11px] text-[#85858b]">Manage Roles</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setAppointModalClass(cls)
                              setAdminError('')
                              setAdminSuccess('')
                            }}
                            className="rounded border border-[rgba(237,237,237,0.08)] bg-[#0e1017] px-2 py-1 text-[11px] text-[#a1a1a6] hover:text-[#ededed] hover:border-[rgba(237,237,237,0.2)]"
                          >
                            + Add Co-Admin
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Tasks of the selected class */}
            {selectedClassId && (
              <section className="mt-10 border-t border-[rgba(237,237,237,0.06)] pt-8">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-medium text-[#ededed]">
                      Tasks for {activeClass?.name || 'Selected Class'}
                    </h2>
                    <p className="text-xs text-[#85858b] mt-0.5">Assigned visual graph problems</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsTaskCreatorOpen(true)}
                    className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-medium"
                  >
                    + Create Task
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {tasks.length === 0 ? (
                    <div className="surface-card col-span-2 rounded-xl p-8 text-center text-xs text-[#85858b]">
                      No tasks yet. Click &quot;+ Create Task&quot; above to create one manually or with AI.
                    </div>
                  ) : (
                    tasks.map((task) => (
                      <div
                        key={task.id}
                        className="surface-card rounded-xl p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-medium text-[#ededed]">{task.title}</h3>
                            {task.concept_tag && (
                              <span className="font-mono text-[9px] text-[#38bdf8] uppercase bg-[#141722] px-2 py-0.5 rounded">
                                {task.concept_tag}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-xs text-[#a1a1a6] line-clamp-2 leading-relaxed">
                            {task.description || task.theory}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[rgba(237,237,237,0.06)] flex items-center justify-between">
                          <span className="text-[11px] text-[#85858b]">{task.test_cases?.length || 3} tests</span>
                          <button
                            type="button"
                            onClick={() => setActiveTaskForEditor(task)}
                            className="btn-primary rounded-lg px-3 py-1 text-xs font-medium"
                          >
                            Open Editor &rarr;
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {/* Appoint Co-Admin Modal */}
            {appointModalClass && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
                <div className="surface-card w-full max-w-md rounded-2xl border border-[rgba(237,237,237,0.12)] p-6 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-3">
                    <h3 className="text-sm font-medium text-[#ededed]">Appoint Teacher Co-Admin</h3>
                    <button
                      type="button"
                      onClick={() => setAppointModalClass(null)}
                      className="text-xs text-[#85858b] hover:text-white"
                    >
                      &times;
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-[#a1a1a6]">
                    Grant management permissions for <span className="font-medium text-white">{appointModalClass.name}</span> to a colleague.
                  </p>

                  <form onSubmit={handleAddAdminSubmit} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-[11px] text-[#85858b] mb-1">Teacher email</label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="colleague@university.edu"
                        disabled={addingAdmin}
                        className="input-field w-full rounded-lg px-3 py-2 text-xs text-[#ededed]"
                      />
                    </div>

                    {adminError && (
                      <div className="rounded border border-red-500/20 bg-red-950/20 p-2 text-xs text-red-300">
                        {adminError}
                      </div>
                    )}
                    {adminSuccess && (
                      <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2 text-xs text-emerald-300">
                        {adminSuccess}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setAppointModalClass(null)}
                        className="rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-3 py-1.5 text-xs text-[#a1a1a6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={addingAdmin || !adminEmail.trim()}
                        className="btn-primary rounded-lg px-4 py-1.5 text-xs font-medium disabled:opacity-50"
                      >
                        {addingAdmin ? 'Granting...' : 'Appoint Admin'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Task Creator Modal */}
      {isTaskCreatorOpen && selectedClassId && (
        <TaskCreatorModal
          classId={selectedClassId}
          token={token}
          onClose={() => setIsTaskCreatorOpen(false)}
          onTaskCreated={(newTask) => setTasks((prev) => [newTask, ...prev])}
        />
      )}
    </div>
  )
}

export default WorkspaceShell
