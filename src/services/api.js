// When deployed on Vercel or running locally with Vite proxy, relative requests (/auth, /classes, /tasks)
// are automatically proxied directly to the backend to completely avoid CORS and browser connection blocks.
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

function getErrorMessage(data, status) {
  const detail = data && typeof data === 'object' ? data.detail || data.message : data

  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg).filter(Boolean).join(' ') || `Request failed (${status})`
  }

  return detail || `Request failed (${status})`
}

async function request(path, token, body, method = 'POST') {
  const headers = {}
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const options = { method, headers }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`${API_URL}${path}`, options)
  const responseText = await response.text()
  let data = null

  if (responseText) {
    try {
      data = JSON.parse(responseText)
    } catch {
      data = responseText
    }
  }

  if (!response.ok) {
    const error = new Error(getErrorMessage(data, response.status))
    error.status = response.status
    error.data = data
    throw error
  }

  return data
}

/**
 * Authentication Endpoints
 */
export async function loginUser(email, password) {
  return request('/auth/login', null, {
    email: email.trim(),
    password: password,
  })
}

export async function signupUser(email, password, fullName, role) {
  const normalizedName = (fullName || '').trim()
  if (normalizedName.length < 1 || normalizedName.length > 150) {
    throw new Error('Name must be between 1 and 150 characters.')
  }

  return request('/auth/signup', null, {
    email: email.trim(),
    password: password,
    full_name: normalizedName,
    role: role,
  })
}

/**
 * Class Endpoints
 */
export function getManagedClasses(token) {
  return request('/classes/managed', token, undefined, 'GET')
}

export function getEnrolledClasses(token) {
  return request('/classes/enrolled', token, undefined, 'GET')
}

export function createClass(token, name) {
  const trimmedName = (name || '').trim()
  if (!trimmedName || trimmedName.length > 150) {
    throw new Error('Class name must be between 1 and 150 characters.')
  }
  return request('/classes', token, { name: trimmedName })
}

export function joinClass(token, joinCode) {
  const code = (joinCode || '').trim()
  if (!code) {
    throw new Error('Please enter a valid class code.')
  }
  return request('/classes/join', token, { join_code: code })
}

export function addClassAdmin(token, classId, email) {
  const trimmedEmail = (email || '').trim()
  if (!trimmedEmail) {
    throw new Error('Please enter a valid teacher email.')
  }
  return request(`/classes/${classId}/admins`, token, { email: trimmedEmail })
}

/**
 * Task Endpoints
 */
export function getClassTasks(token, classId) {
  return request(`/classes/${classId}/tasks`, token, undefined, 'GET')
}

export function getTaskDetail(token, classId, taskId) {
  return request(`/classes/${classId}/tasks/${taskId}`, token, undefined, 'GET')
}

export function createTask(token, classId, taskData) {
  return request(`/classes/${classId}/tasks`, token, taskData)
}

/**
 * AI Tutoring Endpoints
 */
export function askHintQuestion(token, taskId, graphSnapshot, errorContext = null) {
  return request(`/tasks/${taskId}/hints/question`, token, {
    graph_snapshot: graphSnapshot,
    error_context: errorContext,
  })
}

export function unlockHint(token, taskId, answer, graphSnapshot, errorContext = null) {
  return request(`/tasks/${taskId}/hints/unlock`, token, {
    answer: answer.trim(),
    graph_snapshot: graphSnapshot,
    error_context: errorContext,
  })
}

export function getTutorSession(token, taskId) {
  return request(`/tasks/${taskId}/tutor-session`, token, undefined, 'GET')
}

export function recordTaskExecution(token, taskId, eventType, details = {}) {
  return request(`/tasks/${taskId}/executions`, token, {
    event_type: eventType,
    error_category: details.errorCategory || null,
    error_node_id: details.errorNodeId || null,
    error_detail: details.errorDetail ? String(details.errorDetail).slice(0, 2000) : null,
    graph_snapshot: details.graphSnapshot || null,
  })
}

export function getTaskDraft(token, taskId) {
  return request(`/tasks/${taskId}/draft`, token, undefined, 'GET')
}

export function saveTaskDraft(token, taskId, graph, status = 'in_progress') {
  return request(`/tasks/${taskId}/draft`, token, { graph, status }, 'PUT')
}

/**
 * Analytics and Grading Endpoints
 */
export function getClassAnalytics(token, classId, taskId = null) {
  const query = taskId ? `?task_id=${taskId}` : ''
  return request(`/classes/${classId}/analytics${query}`, token, undefined, 'GET')
}

export function gradeStudentTask(token, classId, taskId, studentId, grade, feedback = '') {
  return request(
    `/classes/${classId}/tasks/${taskId}/students/${studentId}/grade`,
    token,
    { grade: Number(grade), feedback: feedback.trim() },
    'PUT'
  )
}

export function getStudentSubmission(token, classId, taskId, studentId) {
  return request(
    `/classes/${classId}/tasks/${taskId}/students/${studentId}/submission`,
    token,
    undefined,
    'GET'
  )
}

