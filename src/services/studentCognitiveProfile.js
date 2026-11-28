/**
 * Student Cognitive Memory & Pedagogical Agent Service
 * Inspired by JetBrains Koog agent architecture:
 * 1. Persistent Cognitive Profile (concept mastery, episodic error history, scaffolding level)
 * 2. Multi-step reasoning: Diagnosis -> Episodic Recall -> Scaffolding Decision -> Socratic Question
 */

const STORAGE_PREFIX = 'nudge_cognitive_agent_'

/**
 * Loads or initializes a student's persistent cognitive profile.
 */
export function getStudentProfile(userId) {
  const key = `${STORAGE_PREFIX}${userId || 'local_student'}`
  try {
    const saved = localStorage.getItem(key)
    if (saved) return JSON.parse(saved)
  } catch {}

  const initialProfile = {
    userId: userId || 'local_student',
    updatedAt: new Date().toISOString(),
    // Long-term mastery scores (0.0 to 1.0)
    mastery: {
      loops: 0.65,
      variables: 0.8,
      conditionals: 0.5,
      accumulation: 0.45,
      termination: 0.7,
    },
    // Persistent episodic error history across tasks
    pitfallsEncountered: [
      {
        id: 'pitfall_1',
        concept: 'loops',
        type: 'missing_loop_completion',
        description: 'Previously did not connect loop "Completed" output port',
        occurrences: 2,
        lastSeen: new Date(Date.now() - 3600000).toISOString(),
      },
    ],
    // Total sessions / hint unlocks
    totalHintsUnlocked: 0,
    preferredScaffolding: 'socratic', // 'socratic' | 'observational' | 'worked_example'
  }

  try {
    localStorage.setItem(key, JSON.stringify(initialProfile))
  } catch {}

  return initialProfile
}

/**
 * Updates the student's persistent profile after an interaction.
 */
export function recordStudentInteraction(userId, { concept, pitfall, passed }) {
  const profile = getStudentProfile(userId)
  profile.updatedAt = new Date().toISOString()

  if (concept && profile.mastery[concept] !== undefined) {
    if (passed) {
      profile.mastery[concept] = Math.min(1.0, +(profile.mastery[concept] + 0.08).toFixed(2))
    } else {
      profile.mastery[concept] = Math.max(0.1, +(profile.mastery[concept] - 0.05).toFixed(2))
    }
  }

  if (pitfall) {
    const existing = profile.pitfallsEncountered.find((p) => p.type === pitfall.type)
    if (existing) {
      existing.occurrences += 1
      existing.lastSeen = new Date().toISOString()
    } else {
      profile.pitfallsEncountered.push({
        id: `pitfall_${Date.now()}`,
        concept: concept || 'general',
        type: pitfall.type,
        description: pitfall.description,
        occurrences: 1,
        lastSeen: new Date().toISOString(),
      })
    }
  }

  const key = `${STORAGE_PREFIX}${userId || 'local_student'}`
  try {
    localStorage.setItem(key, JSON.stringify(profile))
  } catch {}

  return profile
}

/**
 * Multi-Step Agent Reasoning Loop (Koog-inspired)
 * Step 1: Diagnose graph & execution trace
 * Step 2: Recall student's episodic history on this concept
 * Step 3: Determine Socratic Scaffolding stage (Level 1: High-level hint, Level 2: Directed question, Level 3: Concrete inspection)
 */
export function runAgentReasoning({ studentId, task, nodes, connections, executionReport }) {
  const profile = getStudentProfile(studentId)
  const taskConcept = task?.concept_tag || 'loops'
  const conceptMastery = profile.mastery[taskConcept] ?? 0.5

  // 1. Diagnose structural & execution state
  const hasLoop = nodes.some((n) => n.type === 'loop')
  const loopNode = nodes.find((n) => n.type === 'loop')
  const completedWire = connections.find((c) => c.fromNode === loopNode?.id && c.fromPort === 'completed')
  const bodyWire = connections.find((c) => c.fromNode === loopNode?.id && c.fromPort === 'body')
  const outputNode = nodes.find((n) => n.type === 'output')

  let detectedPitfall = null

  if (hasLoop && !completedWire) {
    detectedPitfall = {
      type: 'missing_loop_completion',
      concept: 'loops',
      description: 'Loop completed output port is not connected to any subsequent block',
    }
  } else if (hasLoop && !bodyWire) {
    detectedPitfall = {
      type: 'empty_loop_body',
      concept: 'loops',
      description: 'Loop body port is unconnected — the loop executes without updating state',
    }
  } else if (!outputNode) {
    detectedPitfall = {
      type: 'missing_termination',
      concept: 'termination',
      description: 'Graph has no output block to return final accumulated state',
    }
  } else if (executionReport?.allPassed === false) {
    detectedPitfall = {
      type: 'value_mismatch',
      concept: taskConcept,
      description: executionReport.summary || 'Output value does not match expected test case value',
    }
  }

  // 2. Recall past episodic occurrences
  const pastOccurrence = profile.pitfallsEncountered.find((p) => p.type === detectedPitfall?.type)
  const occurrenceCount = pastOccurrence ? pastOccurrence.occurrences : 0

  // 3. Compute Adaptive Scaffolding Stage
  // If the student has made this exact mistake multiple times, provide more targeted observation
  let scaffoldingLevel = 1
  let agentThought = ''
  let questionPrompt = ''

  if (occurrenceCount >= 2) {
    scaffoldingLevel = 3
    agentThought = `Student has encountered "${detectedPitfall?.type}" ${occurrenceCount} times across past sessions. Recalling pattern to provide direct structural inspection.`
    questionPrompt = `Notice that your loop executes, but where does the program go once all items are processed? Look at the "After All" (Completed) connector.`
  } else if (occurrenceCount === 1) {
    scaffoldingLevel = 2
    agentThought = `Student struggled with ${taskConcept} earlier today (mastery: ${Math.round(conceptMastery * 100)}%). Offering Socratic guidance on control flow.`
    questionPrompt = `When you step through the execution in the bottom memory inspector, what is the value of your variables right after the loop finishes?`
  } else {
    scaffoldingLevel = 1
    agentThought = `First time encountering this challenge pattern. Using gentle observational questioning to encourage independent discovery.`
    questionPrompt = `What value do you expect to receive when input is [1, 2, 3], and how does each pass through the blocks change that value?`
  }

  return {
    profile,
    detectedPitfall,
    occurrenceCount,
    scaffoldingLevel, // 1: Broad / 2: Guiding / 3: Focused
    agentThought,
    suggestedQuestion: questionPrompt,
  }
}
