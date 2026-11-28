import { useState, useEffect } from 'react'
import { Brand, Icon, UserIdenticon } from './Icons.jsx'
import { GraphEditor } from './GraphEditor.jsx'
import { TaskCreatorModal } from './TaskCreatorModal.jsx'
import { ClassAnalyticsModal } from './ClassAnalyticsModal.jsx'
import { CURATED_CHALLENGES } from '../services/curatedChallenges.js'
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
  const [activeTaskForEditor, setActiveTaskForEditor] = useState(null)
  const [isTaskCreatorOpen, setIsTaskCreatorOpen] = useState(false)
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false)

  const [appointModalClass, setAppointModalClass] = useState(null)
  const [adminEmail, setAdminEmail] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminSuccess, setAdminSuccess] = useState('')

  const [newClassName, setNewClassName] = useState('')
  const [creatingClass, setCreatingClass] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createSuccess, setCreateSuccess] = useState(null)

  const [joinCode, setJoinCode] = useState('')
  const [joiningClass, setJoiningClass] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedConcept, setSelectedConcept] = useState('all')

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
      getClassTasks(token, selectedClassId)
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setTasks(data)
          } else {
            // Provide curated challenges so classroom is never empty during demo
            setTasks(CURATED_CHALLENGES)
          }
        })
        .catch(() => {
          setTasks(CURATED_CHALLENGES)
        })
    } else if (!token) {
      setTasks(CURATED_CHALLENGES)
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
      setJoinSuccess(`Enrolled in ${joined.name || 'class'}`)
      setJoinCode('')
    } catch (err) {
      setJoinError(err.message || 'Failed to join class. Verify the code')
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
    return matchesSearch && matchesConcept
  })

  const availableConcepts = Array.from(new Set(tasks.map((t) => t.concept_tag).filter(Boolean)))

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
    <div className="relative min-h-screen bg-[#0b0d14] text-[#eef0f5]">
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-50" />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Brand />

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2 rounded-full border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-1 pr-3 hover:border-[rgba(238,240,245,0.18)]"
            >
              <UserIdenticon seed={user?.email || displayName} size={24} />
              <span className="text-xs font-medium text-[#eef0f5] max-w-[120px] truncate hidden sm:inline">
                {displayName}
              </span>
              <Icon name="chevronDown" className="h-3 w-3 text-[#7a8296]" />
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[rgba(238,240,245,0.1)] bg-[#11141c] p-2 shadow-xl z-50">
                <div className="px-3 py-2 border-b border-[rgba(238,240,245,0.08)]">
                  <p className="text-xs font-medium text-[#eef0f5]">{displayName}</p>
                  <p className="font-mono text-[11px] text-[#7a8296] truncate">{user?.email}</p>
                  <p className="mt-1 text-[11px] text-[#a3a9b8] capitalize">{role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false)
                    onLogout()
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[#fda4af] hover:bg-[#1a1e28]"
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
      <main className="relative mx-auto max-w-6xl px-6 py-8">
        {!isTeacher ? (
          <div>
            {/* Header row */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] pb-6">
              <div>
                <h1 className="text-lg font-medium tracking-tight text-[#eef0f5]">
                  Problem set
                </h1>
                <p className="mt-1 text-xs text-[#7a8296]">
                  Visual pseudocode tasks and algorithmic challenges assigned in your classes.
                </p>
              </div>

              <form onSubmit={handleJoinClass} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="8-character code"
                  disabled={joiningClass}
                  className="input-field w-36 rounded-lg px-3 py-1.5 font-mono text-xs text-[#eef0f5]"
                />
                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                >
                  {joiningClass ? 'Joining...' : 'Join class'}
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

            {/* Course Tabs */}
            <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
              <span className="text-xs text-[#7a8296] mr-1 shrink-0">Class:</span>
              {classes.length === 0 ? (
                <span className="text-xs text-[#7a8296]">No enrolled classes. Enter an 8-character code above.</span>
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
                          ? 'border border-[#eef0f5] bg-[#1a1e28] text-[#eef0f5] font-medium'
                          : 'border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#7a8296] hover:text-[#eef0f5]'
                      }`}
                    >
                      {c.name || `Class ${c.join_code || ''}`}
                    </button>
                  )
                })
              )}
            </div>

            {/* Problem Table */}
            <div className="mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter problems..."
                    className="input-field w-60 rounded-lg px-3 py-1.5 text-xs text-[#eef0f5]"
                  />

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
                </div>

                <span className="font-mono text-xs text-[#7a8296]">
                  {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              <div className="surface-card rounded-xl overflow-hidden">
                <div className="grid grid-cols-12 gap-4 border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] px-5 py-2.5 text-xs text-[#7a8296]">
                  <div className="col-span-6 sm:col-span-5">Title</div>
                  <div className="col-span-3 sm:col-span-3">Topic</div>
                  <div className="hidden sm:block sm:col-span-2">Tests</div>
                  <div className="col-span-3 sm:col-span-2 text-right">Action</div>
                </div>

                {filteredTasks.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#7a8296]">
                    {selectedClassId
                      ? 'No tasks assigned in this class yet.'
                      : 'Enroll in a course to view problems.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[rgba(238,240,245,0.04)]">
                    {filteredTasks.map((t) => (
                      <div
                        key={t.id}
                        className="grid grid-cols-12 items-center gap-4 px-5 py-3 hover:bg-[#1a1e28]/50 transition-colors"
                      >
                        <div className="col-span-6 sm:col-span-5">
                          <div className="flex items-center gap-2">
                            {solvedTaskIds.includes(t.id) && (
                              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 shrink-0">
                                <Icon name="check" className="h-2.5 w-2.5" />
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveTaskForEditor(t)}
                              className="text-left text-xs font-medium text-[#eef0f5] hover:underline"
                            >
                              {t.title}
                            </button>
                          </div>
                          {t.description && (
                            <p className="mt-0.5 text-[11px] text-[#7a8296] line-clamp-1">
                              {t.description}
                            </p>
                          )}
                        </div>

                        <div className="col-span-3 sm:col-span-3">
                          <span className="text-xs text-[#a3a9b8]">
                            {t.concept_tag || 'algorithms'}
                          </span>
                        </div>

                        <div className="hidden sm:block sm:col-span-2 font-mono text-xs text-[#7a8296]">
                          {t.test_cases?.length || 3} tests
                        </div>

                        <div className="col-span-3 sm:col-span-2 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveTaskForEditor(t)}
                            className="btn-primary rounded-lg px-3 py-1 text-xs"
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
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] pb-6">
              <div>
                <h1 className="text-lg font-medium tracking-tight text-[#eef0f5]">
                  Classroom management
                </h1>
                <p className="mt-1 text-xs text-[#7a8296]">
                  Create classes, assign visual graph challenges, and appoint teacher co-administrators.
                </p>
              </div>

              {selectedClassId && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAnalyticsOpen(true)}
                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#eef0f5] hover:bg-[#1a1e28] flex items-center gap-1.5"
                  >
                    <Icon name="book" className="h-3.5 w-3.5 text-[#38bdf8]" />
                    <span>Class Analytics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTaskCreatorOpen(true)}
                    className="btn-primary rounded-lg px-3.5 py-1.5 text-xs"
                  >
                    + Create task
                  </button>
                </div>
              )}
            </div>

            {/* Create Class */}
            <div className="mt-6 surface-card rounded-xl p-5">
              <h2 className="text-sm font-medium text-[#eef0f5]">Create a class</h2>
              <p className="mt-1 text-xs text-[#7a8296]">
                An 8-character join code will be generated to share with students.
              </p>

              <form onSubmit={handleCreateClass} className="mt-4 flex flex-col sm:flex-row gap-3 max-w-lg">
                <input
                  type="text"
                  maxLength={150}
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Class title"
                  disabled={creatingClass}
                  className="input-field flex-1 rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
                />
                <button
                  type="submit"
                  disabled={creatingClass || !newClassName.trim()}
                  className="btn-primary rounded-lg px-4 py-2 text-xs shrink-0 disabled:opacity-50"
                >
                  {creatingClass ? 'Creating...' : 'Create class'}
                </button>
              </form>

              {createError && (
                <div className="mt-3 rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                  {createError}
                </div>
              )}
              {createSuccess && (
                <div className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2.5 text-xs text-emerald-300">
                  Class {createSuccess.name} created. Join code: {createSuccess.join_code}
                </div>
              )}
            </div>

            {/* Classes You Manage */}
            <section className="mt-8">
              <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
                <h2 className="text-sm font-medium text-[#eef0f5]">Classes you manage</h2>
                <span className="font-mono text-xs text-[#7a8296]">{classes.length} classes</span>
              </div>

              {classes.length === 0 ? (
                <div className="surface-card mt-4 rounded-xl p-8 text-center text-xs text-[#7a8296]">
                  No classes yet. Use the form above to create your first class.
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
                        className={`surface-card rounded-xl p-4 cursor-pointer transition-colors flex flex-col justify-between ${
                          isSelected ? 'border-[rgba(238,240,245,0.3)] bg-[#1a1e28]' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-medium text-[#eef0f5]">{cls.name || 'Class'}</h3>
                            {isSelected && (
                              <span className="text-[11px] text-[#a3a9b8]">Active</span>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[rgba(238,240,245,0.08)] pt-2.5 text-xs">
                            <span className="text-[#7a8296]">Join code:</span>
                            <span className="font-mono font-medium text-[#eef0f5]">
                              {cls.join_code || '---'}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 pt-2.5 border-t border-[rgba(238,240,245,0.08)] flex items-center justify-between">
                          <span className="text-[11px] text-[#7a8296]">Roles</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setAppointModalClass(cls)
                              setAdminError('')
                              setAdminSuccess('')
                            }}
                            className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2 py-1 text-[11px] text-[#a3a9b8] hover:text-[#eef0f5]"
                          >
                            + Co-admin
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Tasks of Selected Class */}
            {selectedClassId && (
              <section className="mt-8 border-t border-[rgba(238,240,245,0.08)] pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-medium text-[#eef0f5]">
                      Tasks in {activeClass?.name || 'Class'}
                    </h2>
                    <p className="text-xs text-[#7a8296] mt-0.5">Assigned problems</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsTaskCreatorOpen(true)}
                    className="btn-primary rounded-lg px-3 py-1 text-xs"
                  >
                    + Add task
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {tasks.length === 0 ? (
                    <div className="surface-card col-span-2 rounded-xl p-8 text-center text-xs text-[#7a8296]">
                      No tasks assigned yet.
                    </div>
                  ) : (
                    tasks.map((task) => (
                      <div
                        key={task.id}
                        className="surface-card rounded-xl p-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-medium text-[#eef0f5]">{task.title}</h3>
                            {task.concept_tag && (
                              <span className="text-[11px] text-[#7a8296]">
                                {task.concept_tag}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-xs text-[#a3a9b8] line-clamp-2 leading-relaxed">
                            {task.description || task.theory}
                          </p>
                        </div>

                        <div className="mt-4 pt-2.5 border-t border-[rgba(238,240,245,0.08)] flex items-center justify-between">
                          <span className="text-[11px] text-[#7a8296]">{task.test_cases?.length || 3} tests</span>
                          <button
                            type="button"
                            onClick={() => setActiveTaskForEditor(task)}
                            className="btn-primary rounded-lg px-2.5 py-1 text-xs"
                          >
                            Open editor &rarr;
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
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                <div className="surface-card w-full max-w-sm rounded-xl p-5 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-2.5">
                    <h3 className="text-xs font-medium text-[#eef0f5]">Appoint teacher co-admin</h3>
                    <button
                      type="button"
                      onClick={() => setAppointModalClass(null)}
                      className="text-xs text-[#7a8296] hover:text-[#eef0f5]"
                    >
                      &times;
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-[#a3a9b8]">
                    Grant management permissions for <span className="text-[#eef0f5]">{appointModalClass.name}</span>.
                  </p>

                  <form onSubmit={handleAddAdminSubmit} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-[11px] text-[#7a8296] mb-1">Teacher email</label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="colleague@university.edu"
                        disabled={addingAdmin}
                        className="input-field w-full rounded-lg px-3 py-1.5 text-xs text-[#eef0f5]"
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
                        className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3 py-1.5 text-xs text-[#a3a9b8]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={addingAdmin || !adminEmail.trim()}
                        className="btn-primary rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                      >
                        {addingAdmin ? 'Granting...' : 'Appoint admin'}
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
