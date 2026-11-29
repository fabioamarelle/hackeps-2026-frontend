# Nudge

Spatial programming environment and low-code algorithmic runtime designed for computer science classrooms.

Nudge replaces syntax bottlenecks with visual execution graphs, step-by-step memory inspection, and Socratic pedagogical scaffolding, keeping the teacher in the loop.

---

## The Problem

Most AI tools for education act as 1:1 chatbots with the student. When a beginner gets stuck on a syntax error or a logic bug, standard chatbots simply write the code for them. The student moves on without understanding, and the teacher has zero visibility into where the class struggled.

Nudge takes a different approach:
- **No syntax roadblocks**: Students construct control flow, state transformations, and loops through connected visual blocks.
- **Socratic scaffolding**: When a test fails, the AI tutor diagnoses the failure and asks conceptual questions. It never supplies copy-pasted solutions.
- **Classroom as the unit**: Teachers see aggregate telemetry, error patterns across assignments, and individual student execution snapshots.

---

## Architecture & Concepts

### 1. Visual Execution Runtime
A deterministic execution engine evaluated in the browser:
- **Entry & Memory**: Multi-parameter entry points with live variable state tracking.
- **Control Flow**: For-loops with distinct `body` and `completed` execution paths.
- **Conditionals & Math**: Predicate branching (`true` / `false`) and in-place register operations (`+=`, `-=`, `*=`, `=`).
- **Memory Inspection**: Step-by-step debugger stepping forward and backward through loop iterations with live variable inspection.

### 2. Socratic AI Scaffolding
- When test cases fail, students can request guidance from the tutor.
- The tutor inspects the student's graph topology and execution error.
- Rather than fixing the graph, it poses a diagnostic question. Answering the question unlocks conceptual hints tailored to the failure pattern.

### 3. Teacher Command Center
- **Roster & Codes**: 8-character join codes and scannable QR codes for fast student onboarding.
- **Real-Time Telemetry**: Tracks test suite passes vs. errors live across the class.
- **Clustering Insights**: Synthesizes common error patterns (e.g. boundary condition failures vs. loop initialization bugs) so teachers know what to explain during the next lecture.
- **Visual Grading**: Teachers can open and inspect any student's exact graph submission directly in the dashboard.

---

## Tech Stack

- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS with restrained ink palette (`#0b0d14`, `#11141c`, `#1a1e28`)
- **Graphics**: SVG-based orthogonal wire routing with corridor collision avoidance
- **Gestures**: Custom pan/zoom engine supporting desktop mouse drag and tablet 2-finger pinch gestures
- **Icons**: Handcrafted geometric SVG line icons

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm or pnpm

### Installation

```bash
git clone https://github.com/fabioamarelle/hackeps-2026-frontend.git
cd hackeps-2026-frontend
npm install
```

### Development

```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

### Production Build

```bash
npm run build
```

---

## License

Built for HackEPS 2026. Distributed under the MIT License.
