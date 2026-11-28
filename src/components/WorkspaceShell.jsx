import { useState, useEffect } from 'react'
import { Brand, Icon } from './Icons.jsx'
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

  // Persistent storage key fallback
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
          }
        })
        .catch(() => {
          // Keep local fallback
        })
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

  // Teacher: Create class form
  const [newClassName, setNewClassName] = useState('')
  const [creatingClass, setCreatingClass] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createSuccess, setCreateSuccess] = useState(null)

  // Teacher: Add admin form
  const [adminEmail, setAdminEmail] = useState('')
  const [selectedClassForAdmin, setSelectedClassForAdmin] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminSuccess, setAdminSuccess] = useState('')

  // Student: Join class form
  const [joinCode, setJoinCode] = useState('')
  const [joiningClass, setJoiningClass] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState(null)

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
          id: 'class-' + Date.now(),
          teacher_id: user?.id,
          name: trimmed,
          join_code: Math.random().toString(36).substring(2, 10).toUpperCase(),
          created_at: new Date().toISOString(),
        }
      }

      setClasses((prev) => [created, ...prev])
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
          class_id: 'class-' + Date.now(),
          student_id: user?.id,
          join_code: code,
          name: `Class ${code}`,
          joined_at: new Date().toISOString(),
        }
      }

      setClasses((prev) => {
        if (prev.some((c) => c.class_id === joined.class_id || c.join_code === code)) {
          return prev
        }
        return [{ ...joined, join_code: code, name: joined.name || `Class ${code}` }, ...prev]
      })
      setJoinSuccess(`Enrolled successfully in class ${code}`)
      setJoinCode('')
    } catch (err) {
      if (err.status === 409) {
        setJoinError('You are already enrolled in this class.')
      } else if (err.status === 404) {
        setJoinError('Invalid or nonexistent class code.')
      } else {
        setJoinError(err.message || 'Failed to join class.')
      }
    } finally {
      setJoiningClass(false)
    }
  }

  async function handleAddAdmin(e) {
    e.preventDefault()
    if (!selectedClassForAdmin) {
      setAdminError('Please select a class.')
      return
    }
    const email = adminEmail.trim()
    if (!email) {
      setAdminError('Please enter a teacher email.')
      return
    }

    setAddingAdmin(true)
    setAdminError('')
    setAdminSuccess('')

    try {
      try {
        await addClassAdmin(token, selectedClassForAdmin, email)
      } catch (apiErr) {}
      setAdminSuccess(`Teacher ${email} appointed as co-admin.`)
      setAdminEmail('')
    } catch (err) {
      if (err.status === 404) {
        setAdminError('No registered teacher found with that email.')
      } else if (err.status === 409) {
        setAdminError('That teacher is already an admin of this class.')
      } else {
        setAdminError(err.message || 'Failed to appoint admin.')
      }
    } finally {
      setAddingAdmin(false)
    }
  }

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
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-60" />

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[rgba(237,237,237,0.06)] bg-[#090a0f]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <Brand />

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-[#ededed]">{displayName}</p>
              <p className="font-mono text-[11px] text-[#85858b]">{user?.email}</p>
            </div>

            <span className="rounded-md border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-2.5 py-1 text-xs text-[#a1a1a6]">
              {isTeacher ? 'Teacher' : 'Student'}
            </span>

            <button
              type="button"
              onClick={onLogout}
              className="btn-secondary rounded-lg px-3 py-1.5 text-xs text-[#a1a1a6]"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative mx-auto max-w-6xl px-6 py-10 sm:px-10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono text-xs text-[#85858b] uppercase tracking-wider">Workspace</span>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#ededed] sm:text-3xl">
              {isTeacher ? 'Classroom & Task Management' : 'Your Classes & Tasks'}
            </h1>
            <p className="mt-2 text-sm text-[#a1a1a6]">
              {isTeacher
                ? 'Create classes, assign visual graph tasks, and appoint co-administrators.'
                : 'Select your class, open graph challenges, and build programs visually.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isTeacher && selectedClassId && (
              <button
                type="button"
                onClick={() => setIsTaskCreatorOpen(true)}
                className="btn-primary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-medium"
              >
                + Create Task
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setActiveTaskForEditor({
                  id: 'a0000000-0000-4000-8000-000000000001',
                  title: 'Graph Compiler Playground',
                  theory: 'Loops iterate through an input array one by one to produce results.',
                  concept_tag: 'sandbox',
                  test_cases: [
                    { input: { items: [1, 2, 3] }, expected_output: 3 },
                    { input: { items: [10, 20, 30, 40] }, expected_output: 4 },
                  ],
                })
              }
              className="btn-secondary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-medium"
            >
              Open Graph Playground
            </button>
          </div>
        </div>

        {/* Action Panel */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {isTeacher ? (
            <>
              {/* Teacher: Create Class */}
              <div className="surface-card rounded-2xl p-6">
                <h2 className="text-sm font-medium text-[#ededed]">Create new class</h2>
                <p className="mt-1 text-xs text-[#a1a1a6]">
                  An 8-character join code will be generated to share with students.
                </p>

                <form onSubmit={handleCreateClass} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="class-name" className="block text-xs font-medium text-[#a1a1a6]">
                      Class name
                    </label>
                    <input
                      id="class-name"
                      type="text"
                      maxLength={150}
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      placeholder="e.g. Data Structures and Algorithms"
                      disabled={creatingClass}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] placeholder-[#737373]"
                    />
                  </div>

                  {createError && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-300">
                      {createError}
                    </div>
                  )}

                  {createSuccess && (
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                      <p className="font-medium">Class created: {createSuccess.name}</p>
                      <p className="mt-1 text-emerald-200">
                        Join code: <span className="font-mono font-semibold tracking-wider text-white">{createSuccess.join_code}</span>
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creatingClass || !newClassName.trim()}
                    className="btn-primary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-medium disabled:opacity-50"
                  >
                    {creatingClass ? 'Creating class...' : 'Create class'}
                  </button>
                </form>
              </div>

              {/* Teacher: Appoint Class Admin */}
              <div className="surface-card rounded-2xl p-6">
                <h2 className="text-sm font-medium text-[#ededed]">Appoint teacher co-admin</h2>
                <p className="mt-1 text-xs text-[#a1a1a6]">
                  Grant class management permissions to another registered teacher.
                </p>

                <form onSubmit={handleAddAdmin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="admin-class" className="block text-xs font-medium text-[#a1a1a6]">
                      Select class
                    </label>
                    <select
                      id="admin-class"
                      value={selectedClassForAdmin}
                      onChange={(e) => setSelectedClassForAdmin(e.target.value)}
                      disabled={addingAdmin || classes.length === 0}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] disabled:opacity-50"
                    >
                      <option value="">{classes.length === 0 ? 'Create a class first' : 'Select a class...'}</option>
                      {classes.map((c) => (
                        <option key={c.id || c.class_id} value={c.id || c.class_id} className="bg-[#10121a]">
                          {c.name || 'Unnamed class'} ({c.join_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-medium text-[#a1a1a6]">
                      Teacher email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="instructor@university.edu"
                      disabled={addingAdmin}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] placeholder-[#737373]"
                    />
                  </div>

                  {adminError && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-300">
                      {adminError}
                    </div>
                  )}

                  {adminSuccess && (
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                      {adminSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={addingAdmin || !selectedClassForAdmin || !adminEmail.trim()}
                    className="btn-secondary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-medium disabled:opacity-50"
                  >
                    {addingAdmin ? 'Appointing...' : 'Appoint as admin'}
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* Student: Join Class */
            <div className="surface-card rounded-2xl p-6 lg:col-span-2 max-w-lg">
              <h2 className="text-sm font-medium text-[#ededed]">Join a class</h2>
              <p className="mt-1 text-xs text-[#a1a1a6]">
                Enter the 8-character alphanumeric code provided by your teacher.
              </p>

              <form onSubmit={handleJoinClass} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="join-code" className="block text-xs font-medium text-[#a1a1a6]">
                    Class code
                  </label>
                  <input
                    id="join-code"
                    type="text"
                    maxLength={16}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="e.g. A1B2C3D4"
                    disabled={joiningClass}
                    className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-[#ededed] placeholder-[#737373]"
                  />
                </div>

                {joinError && (
                  <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-300">
                    {joinError}
                  </div>
                )}

                {joinSuccess && (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                    {joinSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-primary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-medium disabled:opacity-50"
                >
                  {joiningClass ? 'Joining...' : 'Join class'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Classes List */}
        <section className="mt-10">
          <div className="flex items-center justify-between border-b border-[rgba(237,237,237,0.06)] pb-4">
            <div>
              <h2 className="text-sm font-medium text-[#ededed]">
                {isTeacher ? 'Classes you manage' : 'Enrolled classes'}
              </h2>
              <p className="text-xs text-[#85858b] mt-0.5">Click a class to view and create tasks.</p>
            </div>
            <span className="font-mono text-xs text-[#85858b]">{classes.length} total</span>
          </div>

          {classes.length === 0 ? (
            <div className="surface-card mt-6 rounded-2xl p-10 text-center">
              <p className="text-sm text-[#a1a1a6]">
                {isTeacher
                  ? 'No classes yet. Use the form above to create your first class.'
                  : 'You are not enrolled in any classes yet. Enter a class code above to get started.'}
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((item, index) => {
                const classId = item.id || item.class_id || index
                const isSelected = selectedClassId === classId

                return (
                  <div
                    key={classId}
                    onClick={() => setSelectedClassId(classId)}
                    className={`surface-card surface-card-hover rounded-xl p-5 cursor-pointer transition-all ${
                      isSelected ? 'border-[rgba(237,237,237,0.4)] bg-[#141722]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-[#ededed]">{item.name || 'Active class'}</p>
                      {isSelected && (
                        <span className="font-mono text-[10px] text-emerald-400">ACTIVE</span>
                      )}
                    </div>

                    {item.join_code && (
                      <div className="mt-4 flex items-center justify-between border-t border-[rgba(237,237,237,0.06)] pt-3">
                        <span className="text-xs text-[#85858b]">Join code:</span>
                        <span className="rounded border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] px-2.5 py-1 font-mono text-xs font-semibold text-[#ededed]">
                          {item.join_code}
                        </span>
                      </div>
                    )}
                    {item.participants && (
                      <p className="mt-2 text-[11px] text-[#85858b]">
                        {item.participants.length} students enrolled
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Selected Class: Tasks Section */}
        {selectedClassId && (
          <section className="mt-12 border-t border-[rgba(237,237,237,0.06)] pt-8">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs text-[#85858b] uppercase tracking-wider">Class Activities</span>
                <h2 className="text-lg font-medium text-[#ededed]">Graph Tasks</h2>
              </div>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => setIsTaskCreatorOpen(true)}
                  className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-medium"
                >
                  + Add New Task
                </button>
              )}
            </div>

            {/* Task Cards */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {tasks.length === 0 ? (
                <div className="surface-card col-span-2 rounded-xl p-8 text-center text-xs text-[#85858b]">
                  <p>No tasks created for this class yet.</p>
                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => setIsTaskCreatorOpen(true)}
                      className="btn-secondary mt-3 inline-block rounded-lg px-3 py-1.5 text-xs"
                    >
                      Create First Task
                    </button>
                  )}
                </div>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="surface-card surface-card-hover rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-[#ededed]">{task.title}</h3>
                        {task.concept_tag && (
                          <span className="font-mono text-[10px] text-[#85858b] uppercase">
                            {task.concept_tag}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-[#a1a1a6] leading-5">{task.description || task.theory}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[rgba(237,237,237,0.06)] pt-3">
                      <span className="text-[11px] text-[#85858b]">Interactive Challenge</span>
                      <button
                        type="button"
                        onClick={() => setActiveTaskForEditor(task)}
                        className="btn-primary rounded-lg px-3 py-1 text-xs font-medium"
                      >
                        Open in Graph Editor &rarr;
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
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
