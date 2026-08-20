# CodeVault — CS Learning, Practice & Placement Assessment Platform

CodeVault is a production-grade full-stack platform designed as a competitor to Decodex, LeetCode, and NeetCode. It features 6 core modules including split-screen sandboxed code execution, Socratic AI tutoring, structured curricula, company assessment papers, and Placement Readiness Index tracking.

---

## 🏗️ Project Architecture

```
demo codex/
├── codevault-backend/     # Node.js + Express + Prisma ORM + PostgreSQL + Piston + Gemini AI
└── codevault-frontend/    # Next.js 14 App Router + TypeScript + Tailwind CSS + Monaco Editor + Recharts
```

---

## 🚀 How to Run Locally

### 1. Backend Setup (`codevault-backend`)

```bash
cd codevault-backend

# 1. Install dependencies (already done)
npm install

# 2. Configure Environment Variables
# Create a .env file (copy from .env.example)
# Set your DATABASE_URL (Local Postgres or Supabase) and GEMINI_API_KEY (optional for AI Mentor)

# 3. Initialize Database & Seed Sample Problems
npx prisma db push
npm run db:seed

# 4. Start Development Server
npm run dev
```
> The API server will start on **`http://localhost:5000`**

---

### 2. Frontend Setup (`codevault-frontend`)

```bash
cd codevault-frontend

# 1. Start Next.js App
npm run dev
```
> Open your browser to **`http://localhost:3000`**

---

## 🌟 Core Features Included

1. **Interactive Practice Arena (`/arena`)**:
   - Monaco Code Editor (`@monaco-editor/react`) with support for Python, JS, C++, Java, Go.
   - Piston API sandboxed code execution engine with live runtime (ms) & hidden test case grading.
   - Editorial solution breakdowns and video walkthrough tabs.

2. **24/7 Socratic AI Mentor (`/mentor`)**:
   - Powered by Google Gemini AI with streaming response tokens.
   - Enforces Socratic tutoring rules (never reveals direct answer code; gives hints & explains compiler tracebacks).

3. **Placement Readiness Index (PRI 0–100)**:
   - Automated score calculated from problem-solving accuracy, speed factor, and mock assessment performance.

4. **Structured Academy Tracks (`/learn`)**:
   - Step-by-step curricula for Data Structures, System Design, Operating Systems, and DBMS with downloadable cheat-sheet notes.

5. **Assessment & Placement Kit (`/assess`)**:
   - Timed company hiring papers matching Google, Amazon, and Meta screening formats.

6. **Gamification & Profile Dashboard (`/profile`)**:
   - GitHub-style contribution calendar heatmap (`react-activity-calendar`).
   - Easy / Medium / Hard problem breakdown donut ring (`recharts`).
   - Earned skill badges and ELO rating tracking.
