# SkillGate – Candidate-First Verified Tech Talent Platform

SkillGate is a multi-layer skill verification and growth ecosystem that verifies real-world technical skills of candidates and delivers job-ready, pre-verified talent to companies.

## Problem Statement
Current hiring platforms rely heavily on resumes, fail to detect fake skills, and unfairly reject freshers. SkillGate solves this by focusing on real-task based verification and a "Fail → Learn → Reattempt" system.

## Tech Stack (MVP)
- **Frontend:** Next.js, Tailwind CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB
- **Auth:** JWT / OAuth

## Project Structure
- `client/`: Frontend application (Next.js)
- `server/`: Backend API (Node.js + Express)

## Getting Started

### Prerequisites
- Node.js
- MongoDB

### Backend Setup
1. Navigate to `server` directory:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `.env` file with `PORT` and `MONGO_URI`.
4. Run the server:
   ```bash
   npm run dev
   ```

### Frontend Setup
1. Navigate to `client` directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
