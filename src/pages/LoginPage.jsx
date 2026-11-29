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
    <div className="landing-page">
      <div className="landing-atmosphere" aria-hidden="true" />

      <div className="landing-shell">
        {/* Navigation */}
        <header className="landing-header">
          <Brand large />
          <div className="flex items-center gap-3">
            <span className="landing-header-prompt">
              {isSignup ? 'Already registered?' : 'Need an account?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup)
                setError('')
              }}
              className="landing-header-toggle"
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </header>

        {/* Hero & Form */}
        <main className="landing-main">
          <div className="landing-story">
            <p className="landing-kicker"><span /> Learn by building the logic</p>
            <h1>Think in steps.<br /><em>See the whole flow.</em></h1>
            <p className="landing-description">
              Turn abstract algorithms into something you can shape, connect, and understand — one visual block at a time.
            </p>

            <div className="landing-features">
              <div>
                <span className="landing-feature-mark">01</span>
                <div>
                  <p>Build with real logic blocks</p>
                  <span>Variables, loops, branches and outputs.</span>
                </div>
              </div>
              <div>
                <span className="landing-feature-mark">02</span>
                <div>
                  <p>Follow every step</p>
                  <span>Trace how a program changes as it runs.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="landing-auth-column">
            <div className="landing-auth-card">
              <h2>
                {isSignup ? 'Create account' : 'Sign in to Nudge'}
              </h2>
              <p className="landing-auth-description">
                {isSignup
                  ? 'Select your role to configure your workspace.'
                  : 'Enter your credentials to access your courses.'}
              </p>

              {!isSignup ? (
                <form onSubmit={handleLoginSubmit} className="landing-form">
                  <div>
                    <label htmlFor="login-email" className="landing-label">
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
                      className="input-field landing-input mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="landing-label">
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
                      className="input-field landing-input mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs"
                    />
                  </div>

                  {error && (
                    <div className="landing-error">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary landing-submit mt-2 inline-flex h-11 w-full items-center justify-center rounded-lg text-sm disabled:opacity-50"
                  >
                    {loading ? 'Signing in...' : 'Sign in'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignupSubmit} className="landing-form">
                  <div>
                    <label htmlFor="signup-name" className="landing-label">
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
                      className="input-field landing-input mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-email" className="landing-label">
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
                      className="input-field landing-input mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-password" className="landing-label">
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
                      className="input-field landing-input mt-1.5 w-full rounded-lg px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <span className="landing-label mb-2">
                      Role
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSignupRole('student')}
                        className={`landing-role-option ${signupRole === 'student' ? 'is-selected' : ''}`}
                      >
                        <Icon name="student" className="h-5 w-5" />
                        <div className="mt-3">
                          <p>Student</p>
                          <small>Solve visual graph tasks</small>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSignupRole('teacher')}
                        className={`landing-role-option ${signupRole === 'teacher' ? 'is-selected' : ''}`}
                      >
                        <Icon name="teacher" className="h-5 w-5" />
                        <div className="mt-3">
                          <p>Teacher</p>
                          <small>Create classes and tasks</small>
                        </div>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="landing-error">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary landing-submit mt-2 inline-flex h-11 w-full items-center justify-center rounded-lg text-sm disabled:opacity-50"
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
