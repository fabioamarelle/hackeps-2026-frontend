import { useState } from 'react'
import { Brand, Icon } from '../components/Icons.jsx'
import { loginUser, signupUser } from '../services/api.js'

function LoginPage({ onLoginSuccess }) {
  const [isSignup, setIsSignup] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Separate registration form fields so browser doesn't autofill login credentials into signup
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
      setError(err.message || 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSignupSubmit(e) {
    e.preventDefault()
    setError('')

    if (!signupFullName.trim()) {
      setError('Please enter your full name.')
      return
    }

    setLoading(true)
    try {
      const res = await signupUser(signupEmail, signupPassword, signupFullName, signupRole)
      onLoginSuccess(res.user, res.token)
    } catch (err) {
      setError(err.message || 'Signup failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#090a0f] text-[#ededed]">
      {/* Subtle architectural background */}
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-70" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 sm:px-10 lg:px-12">
        {/* Navigation with Prominent Logo */}
        <header className="flex h-24 shrink-0 items-center justify-between border-b border-[rgba(237,237,237,0.06)]">
          <Brand large />
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#85858b]">
              {isSignup ? 'Already registered?' : 'Need an account?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup)
                setError('')
              }}
              className="rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-3.5 py-1.5 text-xs font-medium text-[#ededed] hover:border-[rgba(237,237,237,0.2)]"
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </header>

        {/* Hero & Form */}
        <main className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-3 py-1 text-xs text-[#a1a1a6]">
              <span className="font-mono text-[11px] text-[#ededed]">Algorithms &amp; Visual Logic</span>
            </div>

            <h1 className="mt-5 text-3xl font-medium tracking-tight text-[#ededed] sm:text-4xl sm:leading-[1.15]">
              Visual programming and pseudocode for computer science.
            </h1>

            <p className="mt-4 max-w-lg text-sm leading-6 text-[#a1a1a6]">
              Nudge enables educators to assign interactive visual flow graphs and helps students build algorithmic thinking with instant execution and Socratic AI tutoring.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-[rgba(237,237,237,0.06)] pt-6 max-w-md">
              <div>
                <p className="text-xs font-medium text-[#ededed]">Structured Flow</p>
                <p className="mt-1 text-xs text-[#85858b]">Loops, state variables, and conditionals without syntax roadblocks.</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#ededed]">Step-by-step Evaluation</p>
                <p className="mt-1 text-xs text-[#85858b]">Memory inspection with test cases and automated verification.</p>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="lg:col-span-6">
            <div className="surface-card rounded-2xl p-6 sm:p-8">
              <h2 className="text-lg font-medium text-[#ededed]">
                {isSignup ? 'Create account' : 'Sign in to Nudge'}
              </h2>
              <p className="mt-1 text-xs text-[#a1a1a6]">
                {isSignup
                  ? 'Choose your role to get started.'
                  : 'Enter your credentials to access your classroom.'}
              </p>

              {/* Login Form */}
              {!isSignup ? (
                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#a1a1a6]">
                      Email address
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed]"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-[#a1a1a6]">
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed]"
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium disabled:opacity-50"
                  >
                    {loading ? 'Signing in...' : 'Sign in'}
                  </button>
                </form>
              ) : (
                /* Separate Signup Form (Clean inputs, separate autocomplete) */
                <form onSubmit={handleSignupSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="signup-name" className="block text-xs font-medium text-[#a1a1a6]">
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed]"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-email" className="block text-xs font-medium text-[#a1a1a6]">
                      Email address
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed]"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-password" className="block text-xs font-medium text-[#a1a1a6]">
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
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed]"
                    />
                  </div>

                  {/* Student vs Teacher Role Selection with Visual Icons */}
                  <div>
                    <label className="block text-xs font-medium text-[#a1a1a6] mb-2">
                      Select your role
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSignupRole('student')}
                        className={`rounded-xl p-3.5 text-left transition-colors flex flex-col justify-between ${
                          signupRole === 'student'
                            ? 'border border-[#ededed] bg-[#141722] text-[#ededed]'
                            : 'border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] text-[#85858b] hover:text-[#ededed] hover:border-[rgba(237,237,237,0.18)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon name="student" className="h-5 w-5 text-sky-400" />
                          {signupRole === 'student' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          )}
                        </div>
                        <div className="mt-3">
                          <p className="text-xs font-medium text-[#ededed]">Student</p>
                          <p className="text-[10px] text-[#85858b] mt-0.5">Solve visual graph tasks</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSignupRole('teacher')}
                        className={`rounded-xl p-3.5 text-left transition-colors flex flex-col justify-between ${
                          signupRole === 'teacher'
                            ? 'border border-[#ededed] bg-[#141722] text-[#ededed]'
                            : 'border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] text-[#85858b] hover:text-[#ededed] hover:border-[rgba(237,237,237,0.18)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon name="teacher" className="h-5 w-5 text-amber-400" />
                          {signupRole === 'teacher' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          )}
                        </div>
                        <div className="mt-3">
                          <p className="text-xs font-medium text-[#ededed]">Teacher</p>
                          <p className="text-[10px] text-[#85858b] mt-0.5">Create classes &amp; tasks</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium disabled:opacity-50"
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
