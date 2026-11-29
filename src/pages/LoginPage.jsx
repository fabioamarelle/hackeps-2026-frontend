import { useState } from 'react'
import { Brand, Icon } from '../components/Icons.jsx'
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
    <div className="relative min-h-screen bg-[#0b0d14] text-[#eef0f5]">
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-60" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 sm:px-10 lg:px-12">
        {/* Navigation */}
        <header className="flex h-20 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.08)]">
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
              className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3.5 py-1.5 text-xs text-[#eef0f5] hover:border-[rgba(238,240,245,0.18)]"
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </header>

        {/* Hero & Form */}
        <main className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#7a8296]">
              Logic, made visible
            </p>

            <h1 className="mt-4 text-3xl font-medium tracking-tight text-[#eef0f5] sm:text-4xl">
              Make the logic visible.
            </h1>

            <p className="mt-4 max-w-lg text-sm leading-6 text-[#a3a9b8]">
              Nudge helps students understand algorithms by building flow graphs, tracing each step, and learning from thoughtful guidance.
            </p>

            <div
              role="group"
              aria-label="A visual example of a program flow"
              className="surface-card landing-graph mt-7 max-w-xl rounded-xl p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7a8296]">
                  A thought, in motion
                </p>
                <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(125,211,252,0.16)] bg-[rgba(125,211,252,0.06)] px-2.5 py-1 font-mono text-[9px] text-[#9bdcf5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7dd3fc]" />
                  STEP 02 / 04
                </span>
              </div>

              <svg
                viewBox="0 0 460 146"
                role="img"
                aria-label="Start, check whether x is greater than zero, then follow the true or false path"
                className="mt-3 h-auto w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="landing-flow-gradient" x1="0" x2="1">
                    <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#a5f3fc" />
                  </linearGradient>
                </defs>

                <path d="M100 72H165M216 55 269 39H319M216 89 269 105H319" fill="none" stroke="rgba(238,240,245,0.14)" strokeWidth="1.5" />
                <path className="landing-flow-line" d="M100 72H165L195 72 216 55 269 39H319" fill="none" stroke="url(#landing-flow-gradient)" strokeLinecap="round" strokeWidth="2" />

                <rect x="8" y="49" width="92" height="46" rx="12" fill="#151a24" stroke="rgba(238,240,245,0.14)" />
                <circle cx="25" cy="72" r="4" fill="#7dd3fc" />
                <text x="36" y="69" fill="#eef0f5" fontSize="9" fontWeight="600" letterSpacing="1">START</text>
                <text x="36" y="81" fill="#7a8296" fontSize="8">entry point</text>

                <polygon points="195,46 225,72 195,98 165,72" fill="#151a24" stroke="rgba(165,243,252,0.38)" strokeWidth="1.2" />
                <text x="195" y="75" textAnchor="middle" fill="#d5f7ff" fontFamily="ui-monospace, SFMono-Regular, monospace" fontSize="8">x &gt; 0?</text>

                <text x="258" y="34" fill="#7dd3fc" fontFamily="ui-monospace, SFMono-Regular, monospace" fontSize="8">YES</text>
                <rect x="319" y="15" width="130" height="48" rx="12" fill="#111c20" stroke="rgba(125,211,252,0.28)" />
                <text x="335" y="36" fill="#d9f7ff" fontSize="9" fontWeight="600" letterSpacing="0.8">CONTINUE</text>
                <text x="335" y="49" fill="#7897a1" fontSize="8">follow this path</text>

                <text x="258" y="116" fill="#7a8296" fontFamily="ui-monospace, SFMono-Regular, monospace" fontSize="8">NO</text>
                <rect x="319" y="81" width="130" height="48" rx="12" fill="#151a24" stroke="rgba(238,240,245,0.12)" />
                <text x="335" y="102" fill="#d5d9e3" fontSize="9" fontWeight="600" letterSpacing="0.8">OTHER CASE</text>
                <text x="335" y="115" fill="#7a8296" fontSize="8">check another route</text>
              </svg>

              <p className="mt-1 text-[11px] leading-5 text-[#7a8296]">
                Follow one decision at a time. See where each idea leads.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-[rgba(238,240,245,0.08)] pt-6 max-w-md">
              <div>
                <p className="text-xs font-medium text-[#eef0f5]">Flow graphs</p>
                <p className="mt-1 text-xs text-[#7a8296]">Loops, variables, and conditions without syntax roadblocks.</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#eef0f5]">Memory stepping</p>
                <p className="mt-1 text-xs text-[#7a8296]">Inspect variables at every step of execution against test cases.</p>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="lg:col-span-6">
            <div className="surface-card rounded-xl p-6 sm:p-8">
              <h2 className="text-base font-medium text-[#eef0f5]">
                {isSignup ? 'Create account' : 'Sign in to Nudge'}
              </h2>
              <p className="mt-1 text-xs text-[#7a8296]">
                {isSignup
                  ? 'Select your role to configure your workspace.'
                  : 'Enter your credentials to access your courses.'}
              </p>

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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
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
                    className="btn-primary mt-2 inline-flex h-9 w-full items-center justify-center rounded-lg text-xs disabled:opacity-50"
                  >
                    {loading ? 'Signing in...' : 'Sign in'}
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-email" className="block text-xs font-medium text-[#a3a9b8]">
                      Email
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs text-[#eef0f5]"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#a3a9b8] mb-2">
                      Role
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSignupRole('student')}
                        className={`rounded-lg p-3 text-left transition-colors flex flex-col justify-between ${
                          signupRole === 'student'
                            ? 'border border-[#eef0f5] bg-[#1a1e28] text-[#eef0f5]'
                            : 'border border-[rgba(238,240,245,0.08)] bg-[#07080d] text-[#7a8296] hover:text-[#eef0f5]'
                        }`}
                      >
                        <Icon name="student" className="h-4 w-4 text-[#a3a9b8]" />
                        <div className="mt-3">
                          <p className="text-xs font-medium text-[#eef0f5]">Student</p>
                          <p className="text-[11px] text-[#7a8296] mt-0.5">Solve visual graph tasks</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSignupRole('teacher')}
                        className={`rounded-lg p-3 text-left transition-colors flex flex-col justify-between ${
                          signupRole === 'teacher'
                            ? 'border border-[#eef0f5] bg-[#1a1e28] text-[#eef0f5]'
                            : 'border border-[rgba(238,240,245,0.08)] bg-[#07080d] text-[#7a8296] hover:text-[#eef0f5]'
                        }`}
                      >
                        <Icon name="teacher" className="h-4 w-4 text-[#a3a9b8]" />
                        <div className="mt-3">
                          <p className="text-xs font-medium text-[#eef0f5]">Teacher</p>
                          <p className="text-[11px] text-[#7a8296] mt-0.5">Create classes and tasks</p>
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
                    className="btn-primary mt-2 inline-flex h-9 w-full items-center justify-center rounded-lg text-xs disabled:opacity-50"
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
