# SmartHire AI 🚀

A full-stack AI-powered recruitment platform built with **React + Node.js/Express + MongoDB** — pure JavaScript, zero TypeScript.

## Features

| Module | Description |
|---|---|
| 🔐 Auth | JWT login, role-based access (admin / hr / recruiter) |
| 📄 Resume Upload | PDF / DOCX / TXT parsing, auto candidate creation |
| 👥 Candidates | Full CRUD, bulk status update, filtering & sorting |
| 🤖 AI Screening | Rule-based scoring engine (Skills 35%, Exp 30%, Edu 15%, ATS 20%) |
| 📊 Analytics | Charts: trends, score distribution, pipeline, top skills |
| 📋 Reports | Generate & view candidate / screening reports |
| ⚙️ Admin | User management, system stats |

---

## Quick Start

### Local Development

**Prerequisites:** Node.js 18+, MongoDB running on localhost:27017

```bash
# ── Terminal 1: Backend ──────────────────────────
cd smarthire/server
npm install
cp .env.example .env          # edit JWT_SECRET
npm run seed                  # load demo data
npm run dev                   # → http://localhost:5000

# ── Terminal 2: Frontend ─────────────────────────
cd smarthire/client
npm install
npm run dev                   # → http://localhost:3000
```

---

## Environment Variables (`server/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Server port |
| `MONGO_URI` | `mongodb://localhost:27017/smarthire` | MongoDB connection string |
| `JWT_SECRET` | *(required)* | Min 32-char secret for JWT signing |
| `JWT_EXPIRE` | `7d` | Token expiry |
| `CLIENT_URL` | `http://localhost:3000` | CORS allowed origin |
| `MAX_FILE_SIZE` | `10485760` | Max upload size (bytes) |

---

## Service URLs

| Service | URL |
|---|---|
| 🌐 Frontend | http://localhost:3000 (dev) / http://localhost (Docker) |
| 🔌 API | http://localhost:5000/api |
| ❤️ Health | http://localhost:5000/api/health |

---

## Project Structure

```
smarthire/
├── server/                     # Node.js / Express API
│   ├── src/
│   │   ├── index.js            # Entry point
│   │   ├── config/db.js        # MongoDB connection
│   │   ├── models/             # Mongoose models (User, Resume, Candidate, Report)
│   │   ├── controllers/        # Route handlers
│   │   ├── routes/             # Express routers
│   │   ├── middleware/         # Auth, error handler, upload
│   │   └── utils/              # Parser, scorer, seed
│   ├── uploads/                # Uploaded resume files
│   └── .env.example
│
├── client/                     # React + Vite + Tailwind
│   └── src/
│       ├── App.jsx             # Router
│       ├── api/                # Axios + API helpers
│       ├── hooks/              # useAuth, useApi
│       ├── components/         # Layout, Badge, Modal, Pagination, ScoreRing
│       └── pages/              # Dashboard, Candidates, Resumes, Upload,
│                               # Screening, Analytics, Reports, Admin, Profile
```

---

## API Endpoints

```
POST   /api/auth/login
POST   /api/auth/register
GET    /api/auth/me
PUT    /api/auth/profile

POST   /api/resumes/upload
GET    /api/resumes
GET    /api/resumes/:id
DELETE /api/resumes/:id
POST   /api/resumes/:id/rescore

GET    /api/candidates
GET    /api/candidates/top
GET    /api/candidates/:id
PUT    /api/candidates/:id
DELETE /api/candidates/:id
POST   /api/candidates/bulk-status

POST   /api/screening/screen/:candidateId
POST   /api/screening/batch
GET    /api/screening/templates

GET    /api/analytics/dashboard
GET    /api/analytics/skills
GET    /api/analytics/pipeline

POST   /api/reports
GET    /api/reports
GET    /api/reports/:id
DELETE /api/reports/:id

GET    /api/admin/stats
GET    /api/admin/users
POST   /api/admin/users
PUT    /api/admin/users/:id
DELETE /api/admin/users/:id
```

---

## Scoring Algorithm

Scores every resume 0–100 using weighted components:

| Component | Weight | How |
|---|---|---|
| **Skills** | 35% | Keyword count + job-description match + proficiency |
| **Experience** | 30% | Years + number of roles + title relevance |
| **Education** | 15% | Degree rank (PhD > Master > Bachelor > Diploma) |
| **ATS** | 20% | Profile completeness (name, email, phone, sections) |

Categories: **Highly Recommended** (≥80) · **Recommended** (≥60) · **Maybe** (≥40) · **Not Recommended** (<40)
