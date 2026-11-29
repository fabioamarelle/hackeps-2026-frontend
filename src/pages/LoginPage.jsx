import { useState } from 'react'
import { Brand, Icon } from '../components/Icons.jsx'
import { DottedFluidCanvas } from '../components/DottedFluidCanvas.jsx'
import { loginUser, signupUser } from '../services/api.js'

function LoginPage({ onLoginSuccess }) {
  const [isSignup, setIsSignup] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  const [signupFullName, setSignupFullName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [signupRole, setSignupRole] = useState('student')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLoginSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await loginUser(loginEmail, loginPassword)
      onLoginSuccess(res.user, res.token)
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  async function handleSignupSubmit(e) {
    e.preventDefault()
    setError('')

    if (!signupFullName.trim()) {
      setError('Enter your full name')
      return
    }

    setLoading(true)
    try {
      const res = await signupUser(signupEmail, signupPassword, signupFullName, signupRole)
      onLoginSuccess(res.user, res.token)
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#07090e] text-[#eef0f5] overflow-hidden selection:bg-[#38bdf8]/30">
      {/* Interactive Dotted Fluid Vector Field Background */}
      <div className="absolute inset-0 pointer-events-auto z-0 opacity-70">
        <DottedFluidCanvas />
      </div>

      <div className="pointer-events-none absolute inset-0 bg-radial-gradient from-transparent via-[#07090e]/30 to-[#07090e] z-0" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-6 sm:px-10 lg:px-12 pointer-events-none">
        {/* Navigation */}
        <header className="flex h-20 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.08)] pointer-events-auto">
          <Brand large />
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#7a8296]">
              {isSignup ? 'Already registered?' : 'Need an account?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup)
                setError('')
              }}
              className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c]/80 backdrop-blur px-3.5 py-1.5 text-xs text-[#eef0f5] hover:border-[rgba(238,240,245,0.18)] transition-colors"
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </header>

        {/* Hero & Form */}
        <main className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6 pointer-events-auto">
            <h1 className="text-4xl font-semibold tracking-tight text-[#eef0f5] sm:text-5xl leading-[1.08]">
              A spatial programming language built for comprehension.
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#a3a9b8]">
              Nudge is a visual execution engine and language runtime designed to eliminate syntax roadblocks. Build control flow, step through memory registers, and reason with precision.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-[rgba(238,240,245,0.08)] pt-6 max-w-md">
              <div>
                <p className="text-xs font-semibold text-[#eef0f5]">Execution Engine</p>
                <p className="mt-1 text-xs text-[#7a8296] leading-relaxed">Deterministic AST evaluation with continuous state tracing.</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#eef0f5]">Telemetry & Socratic AI</p>
                <p className="mt-1 text-xs text-[#7a8296] leading-relaxed">Live classroom metrics and guided pedagogical scaffolding.</p>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="lg:col-span-6 pointer-events-auto">
            <div className="surface-card rounded-2xl p-8 sm:p-10 border border-[rgba(238,240,245,0.08)] bg-[#0d1017]/95 shadow-2xl">
              <div className="flex items-center justify-between pb-6 border-b border-[rgba(238,240,245,0.06)]">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[#eef0f5]">
                    {isSignup ? 'Create account' : 'Sign in'}
                  </h2>
                  <p className="mt-1 text-xs text-[#7a8296]">
                    {isSignup
                      ? 'Select your academic role to proceed.'
                      : 'Access your coursework and execution graphs.'}
                  </p>
                </div>
                <div className="flex rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07090e] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignup(false)
                      setError('')
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-all ${
                      !isSignup
                        ? 'bg-[#1a1e28] text-[#eef0f5] shadow-sm'
                        : 'text-[#7a8296] hover:text-[#eef0f5]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignup(true)
                      setError('')
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-all ${
                      isSignup
                        ? 'bg-[#1a1e28] text-[#eef0f5] shadow-sm'
                        : 'text-[#7a8296] hover:text-[#eef0f5]'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {!isSignup ? (
                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#a3a9b8]">
                      Email
                    </label>
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@university.edu"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#eef0f5] border border-[rgba(238,240,245,0.12)] bg-[#11141c] focus:border-[#38bdf8]/60 focus:ring-1 focus:ring-[#38bdf8]/30 transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-[#a3a9b8]">
                      Password
                    </label>
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#eef0f5] border border-[rgba(238,240,245,0.12)] bg-[#11141c] focus:border-[#38bdf8]/60 focus:ring-1 focus:ring-[#38bdf8]/30 transition-all"
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium shadow-sm transition-all disabled:opacity-50"
                  >
                    {loading ? 'Authenticating...' : 'Sign in to workspace'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignupSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="signup-name" className="block text-xs font-medium text-[#a3a9b8]">
                      Full name
                    </label>
                    <input
                      id="signup-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={signupFullName}
                      onChange={(e) => setSignupFullName(e.target.value)}
                      placeholder="Alex Morgan"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#eef0f5] border border-[rgba(238,240,245,0.12)] bg-[#11141c] focus:border-[#38bdf8]/60 focus:ring-1 focus:ring-[#38bdf8]/30 transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-email" className="block text-xs font-medium text-[#a3a9b8]">
                      University email
                    </label>
                    <input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="new-email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="you@university.edu"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#eef0f5] border border-[rgba(238,240,245,0.12)] bg-[#11141c] focus:border-[#38bdf8]/60 focus:ring-1 focus:ring-[#38bdf8]/30 transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-password" className="block text-xs font-medium text-[#a3a9b8]">
                      Password
                    </label>
                    <input
                      id="signup-password"
                      name="new-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#eef0f5] border border-[rgba(238,240,245,0.12)] bg-[#11141c] focus:border-[#38bdf8]/60 focus:ring-1 focus:ring-[#38bdf8]/30 transition-all"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#a3a9b8] mb-2">
                      Academic role
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSignupRole('student')}
                        className={`rounded-lg p-3.5 text-left transition-all flex flex-col justify-between ${
                          signupRole === 'student'
                            ? 'border border-[#eef0f5] bg-[#1a1e28] text-[#eef0f5] shadow-sm'
                            : 'border border-[rgba(238,240,245,0.08)] bg-[#07090e] text-[#7a8296] hover:border-[rgba(238,240,245,0.18)] hover:text-[#eef0f5]'
                        }`}
                      >
                        <Icon name="student" className="h-4 w-4 text-[#38bdf8]" />
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-[#eef0f5]">Student</p>
                          <p className="text-[11px] text-[#7a8296] mt-0.5">Solve visual graph tasks</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSignupRole('teacher')}
                        className={`rounded-lg p-3.5 text-left transition-all flex flex-col justify-between ${
                          signupRole === 'teacher'
                            ? 'border border-[#eef0f5] bg-[#1a1e28] text-[#eef0f5] shadow-sm'
                            : 'border border-[rgba(238,240,245,0.08)] bg-[#07090e] text-[#7a8296] hover:border-[rgba(238,240,245,0.18)] hover:text-[#eef0f5]'
                        }`}
                      >
                        <Icon name="teacher" className="h-4 w-4 text-[#38bdf8]" />
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-[#eef0f5]">Teacher</p>
                          <p className="text-[11px] text-[#7a8296] mt-0.5">Manage classes & grading</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-2.5 text-xs text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium shadow-sm transition-all disabled:opacity-50"
                  >
                    {loading ? 'Creating account...' : 'Create account'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default LoginPage
