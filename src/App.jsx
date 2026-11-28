import { useState, useEffect } from 'react'
import LoginPage from './pages/LoginPage.jsx'
import WorkspaceShell from './components/WorkspaceShell.jsx'

function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('nudge_current_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [authToken, setAuthToken] = useState(() => {
    return localStorage.getItem('nudge_auth_token') || ''
  })

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('nudge_current_user', JSON.stringify(currentUser))
      } else {
        localStorage.removeItem('nudge_current_user')
      }
    } catch {
      // Ignore quota errors
    }
  }, [currentUser])

  useEffect(() => {
    try {
      if (authToken) {
        localStorage.setItem('nudge_auth_token', authToken)
      } else {
        localStorage.removeItem('nudge_auth_token')
      }
    } catch {
      // Ignore quota errors
    }
  }, [authToken])

  function handleLoginSuccess(user, token) {
    setCurrentUser(user)
    setAuthToken(token || '')
  }

  function handleLogout() {
    setCurrentUser(null)
    setAuthToken('')
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />
  }

  return (
    <WorkspaceShell
      user={currentUser}
      role={currentUser.role}
      token={authToken}
      onLogout={handleLogout}
    />
  )
}

export default App
