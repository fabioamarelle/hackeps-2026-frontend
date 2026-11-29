import { useState, useEffect } from 'react'
import { BrandMark, Icon, UserIdenticon } from './Icons.jsx'
import { getClassAnalytics, gradeStudentTask, getStudentSubmission } from '../services/api.js'
import { NODE_CONFIGS } from './GraphEditor.jsx'

function TypewriterText({ text, speed = 42, onComplete }) {
  const [displayedText, setDisplayedText] = useState('')
  const [isTyping, setIsTyping] = useState(true)

  useEffect(() => {
    if (!text) {
      setDisplayedText('')
      setIsTyping(false)
      return
    }

    setDisplayedText('')
    setIsTyping(true)

    let currentIndex = 0
    let timeoutId

    function typeNextChar() {
      if (currentIndex >= text.length) {
        setDisplayedText(text)
        setIsTyping(false)
        if (onComplete) onComplete()
        return
      }

      currentIndex += 1
      setDisplayedText(text.slice(0, currentIndex))

      // Subtle dynamic variation (deliberate pause on punctuation) to feel authentically stream-generated
      const lastChar = text[currentIndex - 1]
      let delay = speed
      if (lastChar === '.' || lastChar === '!' || lastChar === '?') {
        delay = speed * 4.5
      } else if (lastChar === ',' || lastChar === ';' || lastChar === ':') {
        delay = speed * 2.5
      } else if (lastChar === ' ') {
        delay = speed * 1.3
      } else {
        delay = speed + (Math.random() * 12 - 6)
      }

      timeoutId = setTimeout(typeNextChar, delay)
    }

    timeoutId = setTimeout(typeNextChar, 180)

    return () => clearTimeout(timeoutId)
  }, [text, speed])

  return (
    <span>
      {displayedText}
      {isTyping && (
        <span className="inline-block w-1.5 h-3 ml-0.5 bg-[#38bdf8] animate-pulse align-middle" />
      )}
    </span>
  )
}

export function ClassAnalyticsModal({ classId, className, token, tasks, onClose }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [analyticsData, setAnalyticsData] = useState(null)
  const [selectedTaskFilter, setSelectedTaskFilter] = useState('')
  const [viewMode, setViewMode] = useState('overview') // 'overview' | 'roster'

  // Grading state
  const [gradingStudent, setGradingStudent] = useState(null)
  const [gradeInput, setGradeInput] = useState('10')
  const [feedbackInput, setFeedbackInput] = useState('')
  const [gradingLoading, setGradingLoading] = useState(false)
  const [gradingSuccess, setGradingSuccess] = useState('')

  // Student Implementation Viewer state
  const [viewingSubmission, setViewingSubmission] = useState(null)
  const [submissionLoading, setSubmissionLoading] = useState(false)
  const [submissionError, setSubmissionError] = useState('')

  async function handleInspectCode(student) {
    const taskId = selectedTaskFilter || tasks[0]?.id
    if (!taskId) {
      setSubmissionError('Please select a specific task above to view implementations.')
      return
    }
    const studentName = student.full_name || student.student_name || 'Student'
    setSubmissionLoading(true)
    setSubmissionError('')
    setViewingSubmission({ student, studentName, taskId, graph: null })

    try {
      const res = await getStudentSubmission(token, classId, taskId, student.student_id)
      setViewingSubmission((prev) => ({
        ...prev,
        ...res,
      }))
    } catch (err) {
      setSubmissionError(err?.message || 'Could not load student code.')
    } finally {
      setSubmissionLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics()
  }, [classId, selectedTaskFilter])

  async function fetchAnalytics() {
    setLoading(true)
    setError('')
    try {
      const data = await getClassAnalytics(token, classId, selectedTaskFilter || null)
      setAnalyticsData(data)
    } catch (err) {
      setError(err?.message || 'Failed to load class analytics from server.')
      setAnalyticsData(null)
    } finally {
      setLoading(false)
    }
  }

  async function handleGradeSubmit(e) {
    e.preventDefault()
    if (!gradingStudent) return

    setGradingLoading(true)
    setGradingSuccess('')
    try {
      const taskId = selectedTaskFilter || tasks[0]?.id || 'task_demo'
      await gradeStudentTask(
        token,
        classId,
        taskId,
        gradingStudent.student_id,
        gradeInput,
        feedbackInput
      )
      setGradingSuccess(`Graded ${gradingStudent.student_name}: ${gradeInput}/10`)
      setTimeout(() => {
        setGradingStudent(null)
        setGradingSuccess('')
        fetchAnalytics()
      }, 1000)
    } catch (err) {
      setGradingSuccess('')
      setError(err?.message || 'Failed to save grade')
    } finally {
      setGradingLoading(false)
    }
  }

  // Derived graph metrics
  const students = analyticsData?.students || []
  const totals = analyticsData?.totals

  // 1. Grade Distribution buckets [0-4, 5-6, 7-8, 9-10]
  const gradeBuckets = [
    { label: '0 – 4', count: 0, sub: 'Needs help' },
    { label: '5 – 6', count: 0, sub: 'Passing' },
    { label: '7 – 8', count: 0, sub: 'Proficient' },
    { label: '9 – 10', count: 0, sub: 'Mastery' },
  ]

  let totalGraded = 0
  let gradeSum = 0

  students.forEach((s) => {
    const targetTask = selectedTaskFilter
      ? s.tasks?.find((t) => t.task_id === selectedTaskFilter)
      : s.tasks?.[0]
    const g = targetTask?.teacher_grade ?? s.current_grade
    if (g !== null && g !== undefined) {
      const num = Number(g)
      totalGraded++
      gradeSum += num
      if (num < 5) gradeBuckets[0].count++
      else if (num < 7) gradeBuckets[1].count++
      else if (num < 9) gradeBuckets[2].count++
      else gradeBuckets[3].count++
    }
  })

  const averageGrade = totalGraded > 0 ? (gradeSum / totalGraded).toFixed(1) : null
  const maxBucketCount = Math.max(...gradeBuckets.map((b) => b.count), 1)

  // 2. Execution Pass vs Error Breakdown
  const successRuns = totals?.success_runs ?? (totals ? totals.execution_runs - totals.execution_errors : 0)
  const errorRuns = totals?.error_runs ?? (totals ? totals.execution_errors : 0)
  const totalRuns = successRuns + errorRuns
  const passRate = totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="surface-card flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl overflow-hidden border border-[rgba(238,240,245,0.08)] bg-[#0b0d14]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#0e111a] px-6 py-4">
          <div className="flex items-center gap-3">
            <BrandMark className="h-4 w-4" />
            <div>
              <h2 className="text-sm font-medium text-[#eef0f5]">Class Analytics &amp; Performance</h2>
              <p className="text-[11px] text-[#7a8296] mt-0.5">{className || 'Classroom'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Switcher */}
            <div className="flex rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`rounded-md px-3 py-1 transition-colors text-xs ${
                  viewMode === 'overview'
                    ? 'bg-[#1a1e28] text-[#eef0f5] font-medium'
                    : 'text-[#7a8296] hover:text-[#eef0f5]'
                }`}
              >
                Visual Charts
              </button>
              <button
                type="button"
                onClick={() => setViewMode('roster')}
                className={`rounded-md px-3 py-1 transition-colors text-xs ${
                  viewMode === 'roster'
                    ? 'bg-[#1a1e28] text-[#eef0f5] font-medium'
                    : 'text-[#7a8296] hover:text-[#eef0f5]'
                }`}
              >
                Student Roster ({students.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              title="Close analytics"
              className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-sm font-semibold ml-2"
            >
              &times;
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs bg-[#0b0d14]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-xs text-[#7a8296]">
              <Icon name="spinner" className="h-5 w-5 animate-spin text-[#eef0f5]" />
              <span className="font-mono text-[11px]">Loading classroom telemetry...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-4 text-xs text-red-300">
              {error}
            </div>
          ) : (
            <>
              {/* Filter Row */}
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs text-[#7a8296]">
                  Metrics for:
                </span>
                {tasks?.length > 0 && (
                  <select
                    value={selectedTaskFilter}
                    onChange={(e) => setSelectedTaskFilter(e.target.value)}
                    className="input-field rounded-lg px-3 py-1 text-xs text-[#eef0f5] bg-[#11141c]"
                  >
                    <option value="">All Tasks Combined</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* KPI Summary Cards */}
              {totals && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4">
                    <span className="text-[11px] text-[#7a8296]">Active Roster</span>
                    <p className="mt-1.5 font-mono text-2xl font-medium text-[#eef0f5]">
                      {totals.active_students}{' '}
                      <span className="text-xs text-[#7a8296]">/ {totals.enrolled_students}</span>
                    </p>
                    <div className="mt-3 h-1 w-full bg-[#1a1e28] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#eef0f5] rounded-full opacity-80"
                        style={{
                          width: `${
                            totals.enrolled_students > 0
                              ? (totals.active_students / totals.enrolled_students) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4">
                    <span className="text-[11px] text-[#7a8296]">Class Pass Rate</span>
                    <p className="mt-1.5 font-mono text-2xl font-medium text-[#4cc38a]">
                      {passRate}%
                    </p>
                    <div className="mt-3 h-1 w-full bg-[#1a1e28] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#4cc38a] rounded-full"
                        style={{ width: `${passRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4">
                    <span className="text-[11px] text-[#7a8296]">Average Grade</span>
                    <p className="mt-1.5 font-mono text-2xl font-medium text-[#eef0f5]">
                      {averageGrade ? `${averageGrade} ` : '--- '}
                      <span className="text-xs text-[#7a8296]">/ 10</span>
                    </p>
                    <p className="mt-2 text-[10px] text-[#7a8296]">
                      {totalGraded} graded submissions
                    </p>
                  </div>

                  <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4">
                    <span className="text-[11px] text-[#7a8296]">Hint Interventions</span>
                    <p className="mt-1.5 font-mono text-2xl font-medium text-[#eef0f5]">
                      {totals.hint_count}
                    </p>
                    <p className="mt-2 text-[10px] text-[#7a8296]">
                      AI tutoring unlocks
                    </p>
                  </div>
                </div>
              )}

              {viewMode === 'overview' ? (
                <div className="space-y-4">
                  {/* Two Visual Graphs: Grade Distribution & Run Outcomes */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {/* Graph 1: Grade Distribution Column/Bar View */}
                    <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between pb-1">
                          <h3 className="text-xs font-medium text-[#eef0f5]">Grade Distribution</h3>
                          <span className="font-mono text-[10px] text-[#7a8296]">
                            {totalGraded} graded
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7a8296]">
                          Student distribution across score brackets
                        </p>
                      </div>

                      {/* Bar Rows */}
                      <div className="space-y-3 mt-4">
                        {gradeBuckets.map((bucket, idx) => {
                          const pct = totalGraded > 0 ? Math.round((bucket.count / totalGraded) * 100) : 0
                          const barWidth = Math.round((bucket.count / maxBucketCount) * 100)

                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#a3a9b8]">
                                  {bucket.label}{' '}
                                  <span className="text-[#7a8296] text-[10px]">({bucket.sub})</span>
                                </span>
                                <span className="font-mono text-[#eef0f5]">
                                  {bucket.count}{' '}
                                  <span className="text-[#7a8296] text-[10px]">({pct}%)</span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-[#1a1e28] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    idx === 0 && bucket.count > 0
                                      ? 'bg-[#e5484d]'
                                      : idx === 3
                                      ? 'bg-[#4cc38a]'
                                      : 'bg-[#eef0f5]'
                                  }`}
                                  style={{
                                    width: `${bucket.count > 0 ? Math.max(barWidth, 4) : 0}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Graph 2: Test Suite Success vs Failure Telemetry */}
                    <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between pb-1">
                          <h3 className="text-xs font-medium text-[#eef0f5]">Execution Telemetry</h3>
                          <span className="font-mono text-[10px] text-[#7a8296]">
                            {totalRuns} total runs
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7a8296]">
                          Aggregate pass rate across all student test runs
                        </p>
                      </div>

                      <div className="space-y-3 mt-4">
                        {/* Two-segment slim ratio track */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#a3a9b8]">Pass ratio</span>
                            <span className="font-mono text-xs text-[#eef0f5]">{passRate}%</span>
                          </div>
                          <div className="h-2 w-full bg-[#1a1e28] rounded-full overflow-hidden flex">
                            <div
                              style={{ width: `${passRate}%` }}
                              className="bg-[#4cc38a] h-full transition-all duration-300"
                            />
                            <div
                              style={{ width: `${100 - passRate}%` }}
                              className="bg-[#e5484d] h-full opacity-80 transition-all duration-300"
                            />
                          </div>
                        </div>

                        {/* Metric pills */}
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <div className="rounded-lg border border-[rgba(238,240,245,0.06)] bg-[#0e111a] p-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#4cc38a]" />
                              <span className="text-[10px] text-[#7a8296]">Passed</span>
                            </div>
                            <p className="font-mono text-base font-medium text-[#eef0f5] mt-1">
                              {successRuns}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[rgba(238,240,245,0.06)] bg-[#0e111a] p-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#e5484d]" />
                              <span className="text-[10px] text-[#7a8296]">Failed</span>
                            </div>
                            <p className="font-mono text-base font-medium text-[#eef0f5] mt-1">
                              {errorRuns}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* AI Pedagogical Summary (only if real data present) */}
                  {analyticsData?.insight?.objective_summary && (
                    <div className="rounded-xl border border-[rgba(238,240,245,0.06)] bg-[#11141c] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <BrandMark className="h-3.5 w-3.5 text-[#38bdf8]" />
                          <span className="text-xs font-medium text-[#eef0f5]">Class Insights</span>
                        </div>
                        <span className="text-[10px] text-[#7a8296] font-mono">Real-time AI synthesis</span>
                      </div>
                      <p className="text-xs text-[#a3a9b8] leading-relaxed">
                        <TypewriterText text={analyticsData.insight.objective_summary} speed={38} />
                      </p>
                      {analyticsData.insight.recommendations?.length > 0 && (
                        <div className="border-t border-[rgba(238,240,245,0.06)] pt-2.5 space-y-1">
                          <span className="text-[11px] font-medium text-[#eef0f5]">Recommendations</span>
                          <ul className="list-disc list-inside space-y-1 text-[11px] text-[#7a8296]">
                            {analyticsData.insight.recommendations.map((rec, i) => (
                              <li key={i} className="text-[#a3a9b8]">{rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Student Roster & Grading Table View */
                <div>
                  <div className="surface-card rounded-xl overflow-hidden">
                    <div className="grid grid-cols-12 gap-3 border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] px-4 py-2.5 text-xs text-[#7a8296]">
                      <div className="col-span-4">Student</div>
                      <div className="col-span-2 text-center">Tasks Done</div>
                      <div className="col-span-2 text-center">Hints Used</div>
                      <div className="col-span-4 text-right">Implementation &amp; Grade</div>
                    </div>

                    <div className="divide-y divide-[rgba(238,240,245,0.04)]">
                      {students.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#7a8296]">
                          No student activity or enrollments recorded in this class yet.
                        </div>
                      ) : (
                        students.map((student) => {
                          const studentName = student.full_name || student.student_name || 'Student'
                          const tasksCompleted =
                            student.tasks?.filter((t) => t.teacher_grade !== null && t.teacher_grade !== undefined).length ||
                            student.tasks_completed ||
                            0
                          const hintsUsed = student.hint_count || student.hints_unlocked || 0

                          const targetTask = selectedTaskFilter
                            ? student.tasks?.find((t) => t.task_id === selectedTaskFilter)
                            : student.tasks?.[0]
                          const currentGrade =
                            targetTask?.teacher_grade !== null && targetTask?.teacher_grade !== undefined
                              ? targetTask.teacher_grade
                              : student.current_grade

                          return (
                            <div
                              key={student.student_id}
                              className="grid grid-cols-12 items-center gap-3 px-4 py-3 hover:bg-[#1a1e28]/40 transition-colors"
                            >
                              <div className="col-span-4 flex items-center gap-2.5">
                                <UserIdenticon
                                  seed={student.student_id || studentName}
                                  size={24}
                                  className="rounded-full flex-shrink-0"
                                />
                                <span className="text-xs font-medium text-[#eef0f5] truncate">
                                  {studentName}
                                </span>
                              </div>

                              <div className="col-span-2 text-center font-mono text-xs text-[#a3a9b8]">
                                {tasksCompleted}
                              </div>

                              <div className="col-span-2 text-center font-mono text-xs text-[#7a8296]">
                                {hintsUsed}
                              </div>

                              <div className="col-span-4 flex items-center justify-end gap-2">
                                {selectedTaskFilter && (
                                  <button
                                    type="button"
                                    onClick={() => handleInspectCode(student)}
                                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-2 py-1 text-xs text-[#38bdf8] hover:bg-[#1a1e28] hover:border-[#38bdf8]/40 transition-colors"
                                  >
                                    View code &rarr;
                                  </button>
                                )}
                                {currentGrade !== undefined && currentGrade !== null ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGradingStudent({
                                        ...student,
                                        student_name: studentName,
                                        current_grade: currentGrade,
                                      })
                                      setGradeInput(String(currentGrade))
                                      setFeedbackInput(targetTask?.teacher_feedback || '')
                                    }}
                                    className="rounded border border-[rgba(238,240,245,0.08)] bg-[#1a1e28] px-2.5 py-1 text-xs font-mono text-emerald-400 hover:border-[rgba(238,240,245,0.2)]"
                                  >
                                    {currentGrade} / 10
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGradingStudent({ ...student, student_name: studentName })
                                      setGradeInput('10')
                                      setFeedbackInput('')
                                    }}
                                    className="btn-primary rounded-lg px-2.5 py-1 text-xs"
                                  >
                                    Grade
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal: Teacher Inspect Student Code (Read-Only) */}
        {viewingSubmission && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 p-4">
            <div className="surface-card flex h-[90vh] w-full max-w-5xl flex-col rounded-xl border border-[rgba(238,240,245,0.14)] overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#07080d] px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <UserIdenticon seed={viewingSubmission.student?.student_id || 'student'} size={22} className="rounded-full" />
                  <div>
                    <h4 className="text-xs font-semibold text-[#eef0f5]">
                      {viewingSubmission.studentName}'s Implementation
                    </h4>
                    <span className="text-[10px] text-[#7a8296] font-mono">Live student canvas reconstruction</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`font-mono text-xs px-2 py-0.5 rounded ${
                    viewingSubmission.status === 'solved' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {viewingSubmission.status === 'solved' ? 'Solved' : 'In Progress'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setGradingStudent({
                        ...viewingSubmission.student,
                        student_name: viewingSubmission.studentName,
                        current_grade: viewingSubmission.teacher_grade,
                      })
                      setGradeInput(viewingSubmission.teacher_grade !== null && viewingSubmission.teacher_grade !== undefined ? String(viewingSubmission.teacher_grade) : '10')
                      setFeedbackInput(viewingSubmission.teacher_feedback || '')
                    }}
                    className="btn-primary rounded-lg px-2.5 py-1 text-xs"
                  >
                    Grade this submission
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewingSubmission(null)}
                    title="Close"
                    className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
                  >
                    &times;
                  </button>
                </div>
              </div>

              <div className="relative flex-1 overflow-hidden bg-[#07080d] bg-subtle-grid">
                {submissionLoading ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2 text-[#7a8296] text-xs">
                    <Icon name="spinner" className="h-5 w-5 animate-spin text-[#38bdf8]" />
                    <span>Loading student graph submission...</span>
                  </div>
                ) : submissionError ? (
                  <div className="p-6">
                    <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-4 text-xs text-red-300">
                      {submissionError}
                    </div>
                  </div>
                ) : !viewingSubmission.graph?.nodes || viewingSubmission.graph.nodes.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#7a8296]">
                    This student has not placed any blocks for this task yet.
                  </div>
                ) : (
                  <div className="relative h-full w-full overflow-auto p-8">
                    <div className="relative min-h-[600px] min-w-[800px]">
                      {/* Wires */}
                      <svg className="absolute inset-0 h-full w-full pointer-events-none z-0 overflow-visible">
                        <defs>
                          <marker
                            id="view-wire-arrow"
                            viewBox="0 0 10 10"
                            refX="6"
                            refY="5"
                            markerWidth="5"
                            markerHeight="5"
                            orient="auto-start-reverse"
                          >
                            <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
                          </marker>
                        </defs>
                        {Array.isArray(viewingSubmission.graph.edges) && viewingSubmission.graph.edges.map((e, idx) => {
                          const fromN = viewingSubmission.graph.nodes.find((n) => n.id === (e.fromNode || e.from))
                          const toN = viewingSubmission.graph.nodes.find((n) => n.id === (e.toNode || e.to))
                          if (!fromN || !toN) return null

                          const fromW = fromN.width || 240
                          const portOffset = e.fromPort === 'completed' || e.fromPort === 'false' ? 74 : 50
                          const x1 = (fromN.x || 0) + fromW
                          const y1 = (fromN.y || 0) + portOffset
                          const x2 = toN.x || 0
                          const y2 = (toN.y || 0) + 32

                          let pathD
                          if (e.ctrlPoint && typeof e.ctrlPoint.x === 'number') {
                            pathD = `M ${x1} ${y1} Q ${e.ctrlPoint.x} ${e.ctrlPoint.y}, ${x2} ${y2}`
                          } else {
                            const dx = Math.max(Math.abs(x2 - x1) * 0.45, 30)
                            pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
                          }

                          return (
                            <path
                              key={idx}
                              d={pathD}
                              fill="none"
                              stroke="#38bdf8"
                              strokeWidth="2"
                              opacity="0.85"
                              markerEnd="url(#view-wire-arrow)"
                            />
                          )
                        })}
                      </svg>

                      {/* Nodes */}
                      {viewingSubmission.graph.nodes.map((node, i) => {
                        const cfg = NODE_CONFIGS[node.type] || NODE_CONFIGS.variable
                        return (
                          <div
                            key={node.id || i}
                            style={{
                              transform: `translate(${node.x || 0}px, ${node.y || 0}px)`,
                              width: node.width ? `${node.width}px` : '240px',
                            }}
                            className={`absolute rounded-lg border bg-[#0e111a] ${cfg.accentBorder} shadow-lg z-10 box-border`}
                          >
                            <div className={`flex items-center justify-between px-3 py-1.5 rounded-t-lg ${cfg.headerBg}`}>
                              <div className="flex items-center gap-1.5">
                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cfg.dotColor }} />
                                <span className="text-xs font-medium">{cfg.title}</span>
                              </div>
                            </div>
                            <div className="p-3 text-xs leading-relaxed space-y-1 text-[#eef0f5] font-mono">
                              {node.type === 'start' && <p className="text-[#7a8296] text-[11px]">Workflow begins here</p>}
                              {node.type === 'variable' && (
                                <p><span className="text-[#7a8296]">var:</span> {node.varName || 'total'} = <span className="text-emerald-400">{node.initialValue || '0'}</span></p>
                              )}
                              {node.type === 'loop' && (
                                <p><span className="text-[#7a8296]">for</span> {node.iteratorVar || 'item'} <span className="text-[#7a8296]">in</span> {node.collection || 'items'}</p>
                              )}
                              {node.type === 'condition' && (
                                <p><span className="text-[#7a8296]">if:</span> {node.condition || 'true'}</p>
                              )}
                              {node.type === 'operation' && (
                                <p>{node.targetVar || 'var'} {node.op || '+='} {node.expression || '1'}</p>
                              )}
                              {node.type === 'output' && (
                                <p><span className="text-[#7a8296]">return:</span> <span className="text-emerald-400">{node.expression || 'total'}</span></p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Grading Sub-dialog - High z-index to appear ABOVE the submission view */}
        {gradingStudent && (
          <div className="fixed inset-0 z-80 flex items-center justify-center bg-black/80 p-4">
            <div className="surface-card w-full max-w-sm rounded-xl p-5 border border-[rgba(238,240,245,0.12)] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-2.5">
                <h4 className="text-xs font-medium text-[#eef0f5]">
                  Grade: {gradingStudent.student_name}
                </h4>
                <button
                  type="button"
                  onClick={() => setGradingStudent(null)}
                  title="Close modal"
                  className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleGradeSubmit} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] text-[#7a8296] mb-1">Score (0 - 10)</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    required
                    value={gradeInput}
                    onChange={(e) => setGradeInput(e.target.value)}
                    className="input-field w-full rounded-lg px-3 py-1.5 font-mono text-xs text-[#eef0f5]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#7a8296] mb-1">Feedback</label>
                  <textarea
                    rows={2}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Clear control flow, accurate counter increment..."
                    className="input-field w-full rounded-lg p-2 text-xs text-[#eef0f5]"
                  />
                </div>

                {gradingSuccess && (
                  <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2 text-xs text-emerald-300">
                    {gradingSuccess}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setGradingStudent(null)}
                    className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3 py-1.5 text-xs text-[#a3a9b8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={gradingLoading}
                    className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {gradingLoading && <Icon name="spinner" className="h-3 w-3 animate-spin" />}
                    <span>{gradingLoading ? 'Saving...' : 'Save Grade'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
