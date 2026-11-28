import { useState } from 'react'
import { Brand, BrandMark } from '../components/Icons.jsx'
import { loginUser, signupUser } from '../services/api.js'

function LoginPage({ onLoginSuccess }) {
  const [isSignup, setIsSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState('student')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (isSignup) {
        if (!fullName.trim()) {
          setError('Please enter your full name.')
          setLoading(false)
          return
        }
        const res = await signupUser(email, password, fullName, role)
        onLoginSuccess(res.user, res.token)
      } else {
        const res = await loginUser(email, password)
        onLoginSuccess(res.user, res.token)
      }
    } catch (err) {
      setError(err.message || (isSignup ? 'Signup failed.' : 'Login failed.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#090a0f] text-[#ededed]">
      {/* Subtle architectural background */}
      <div className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-80" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(120,135,160,0.06),transparent)]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 sm:px-10 lg:px-12">
        {/* Navigation */}
        <header className="flex h-20 shrink-0 items-center justify-between border-b border-[rgba(237,237,237,0.06)]">
          <Brand />
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#85858b]">
              {isSignup ? 'Already have an account?' : "Don't have an account?"}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup)
                setError('')
              }}
              className="text-xs font-medium text-[#ededed] underline decoration-[rgba(237,237,237,0.3)] underline-offset-4 hover:decoration-[#ededed]"
            >
              {isSignup ? 'Sign in' : 'Create an account'}
            </button>
          </div>
        </header>

        {/* Hero & Form */}
        <main className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#10121a] px-2.5 py-1 text-xs text-[#a1a1a6]">
              <span className="font-mono text-[11px] text-[#85858b]">WORKSPACE</span>
              <span className="text-[#ededed]">Course environment</span>
            </div>

            <h1 className="mt-6 text-4xl font-medium tracking-tight text-[#ededed] sm:text-5xl sm:leading-[1.12]">
              Computer science teaching and practice.
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-6 text-[#a1a1a6] sm:text-base sm:leading-7">
              Nudge brings professors and students together in a clean workspace to manage coursework, submit assignments, and track class progress.
            </p>

            <div className="mt-12 grid grid-cols-2 gap-6 border-t border-[rgba(237,237,237,0.06)] pt-6 max-w-md">
              <div>
                <p className="text-xs font-medium text-[#ededed]">Course management</p>
                <p className="mt-1 text-xs text-[#85858b]">Class rosters, access codes and admin roles.</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#ededed]">Direct enrollment</p>
                <p className="mt-1 text-xs text-[#85858b]">Students enroll using single 8-character codes.</p>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="lg:col-span-6">
            <div className="surface-card rounded-2xl p-6 sm:p-8">
              <h2 className="text-lg font-medium text-[#ededed]">
                {isSignup ? 'Create an account' : 'Sign in to Nudge'}
              </h2>
              <p className="mt-1 text-xs text-[#a1a1a6]">
                {isSignup
                  ? 'Sign up to create classes or join your courses.'
                  : 'Enter your email and password to access your classes.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {isSignup && (
                  <div>
                    <label htmlFor="user-name" className="block text-xs font-medium text-[#a1a1a6]">
                      Full name
                    </label>
                    <input
                      id="user-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Alex Morgan"
                      disabled={loading}
                      className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] placeholder-[#737373]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="user-email" className="block text-xs font-medium text-[#a1a1a6]">
                    Email address
                  </label>
                  <input
                    id="user-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    disabled={loading}
                    className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] placeholder-[#737373]"
                  />
                </div>

                <div>
                  <label htmlFor="user-password" className="block text-xs font-medium text-[#a1a1a6]">
                    Password
                  </label>
                  <input
                    id="user-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                    className="input-field mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs text-[#ededed] placeholder-[#737373]"
                  />
                </div>

                {isSignup && (
                  <div>
                    <label className="block text-xs font-medium text-[#a1a1a6]">
                      Account role
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRole('student')}
                        className={`rounded-lg p-3 text-left transition-colors ${
                          role === 'student'
                            ? 'border border-[rgba(237,237,237,0.3)] bg-[#171b26] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                            : 'border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] text-[#a1a1a6] hover:text-[#ededed]'
                        }`}
                      >
                        <p className="text-xs font-medium">Student</p>
                        <p className="mt-0.5 text-[10px] text-[#85858b]">Join classes & submit</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRole('teacher')}
                        className={`rounded-lg p-3 text-left transition-colors ${
                          role === 'teacher'
                            ? 'border border-[rgba(237,237,237,0.3)] bg-[#171b26] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                            : 'border border-[rgba(237,237,237,0.08)] bg-[#0b0c13] text-[#a1a1a6] hover:text-[#ededed]'
                        }`}
                      >
                        <p className="text-xs font-medium">Teacher</p>
                        <p className="mt-0.5 text-[10px] text-[#85858b]">Create & manage classes</p>
                      </button>
                    </div>
                  </div>
                )}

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
                  {loading ? 'Please wait...' : (isSignup ? 'Create account' : 'Sign in')}
                </button>
              </form>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="flex flex-col items-start justify-between gap-4 border-t border-[rgba(237,237,237,0.06)] py-6 text-xs text-[#85858b] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <BrandMark className="h-3.5 w-3.5" />
            <span className="text-[#a1a1a6]">Nudge</span>
          </div>
          <span>&copy; {new Date().getFullYear()} Nudge</span>
        </footer>
      </div>
    </div>
  )
}

export default LoginPage
