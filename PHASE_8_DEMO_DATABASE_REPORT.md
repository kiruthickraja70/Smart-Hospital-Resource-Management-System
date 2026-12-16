# Phase 8: Separate Demo Database Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-16  
**Demo Database:** `smart_hospital_demo` (on existing MongoDB Atlas cluster `ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net`)

---

## 1. New Database Configuration

- **[backend/config/db.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/config/db.js)**:
  - Preserves `MONGODB_URI` in `backend/.env` unchanged.
  - When `DB_MODE=demo` or `--demo` is passed on the command line, `connectDB()` passes `{ dbName: process.env.DEMO_DB_NAME || 'smart_hospital_demo' }` to `mongoose.connect(...)`.
  - When neither is set, `connectDB()` connects to the original default database (`test`).
- **[backend/.env.example](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/.env.example)**: Documented optional `DB_MODE=demo` and `DEMO_DB_NAME=smart_hospital_demo`.
- **[backend/package.json](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/package.json)**: Added `start:demo`, `dev:demo`, and `seed:demo` scripts.

---

## 2. Seed Data Created ([backend/seed/seedDemoData.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/seed/seedDemoData.js))

- **Non-Destructive & Idempotent**: Uses `findOne(...)` checks before inserting; never calls `deleteMany()` or `dropDatabase()`.
- **Safety Guard**: Explicitly aborts if `conn.connection.name !== 'smart_hospital_demo'` or `=== 'test'`.
- **Accounts Created (passwords hashed via `User.js` bcrypt `pre('save')` hook)**:
  - `1` Admin: `admin.demo@smarthospital.demo`
  - `3` Doctors: `sarah.demo@smarthospital.demo` (Cardiology), `michael.demo@smarthospital.demo` (Neurology), `emily.demo@smarthospital.demo` (Pediatrics)
  - `3` Patients: `john.demo@patient.demo`, `jane.demo@patient.demo`, `robert.demo@patient.demo`
- **Operational Data**: `3` scheduled Appointments, `17` Beds (`DEMO-ICU-01..05`, `DEMO-GEN-01..08`, `DEMO-EMG-01..04`), and `1` Prescription.

---

## 3. Collection Counts & Database Isolation Verification

| Collection | `smart_hospital_demo` (After Seed) | Original `test` DB (After Seed) | Status |
|---|---|---|---|
| `users` | **7** | **2** | **Isolated & Intact** |
| `patients` | **3** | **2** | **Isolated & Intact** |
| `doctors` | **3** | **0** | **Isolated & Intact** |
| `appointments` | **3** | **0** | **Isolated & Intact** |
| `beds` | **17** | **0** | **Isolated & Intact** |
| `prescriptions` | **1** | **0** | **Isolated & Intact** |

---

## 4. Authentication & Workflow Verification (`DB_MODE=demo`)

Executed live against `smart_hospital_demo` via `verify_phase8_demo.mjs`:
- **Admin Login (`POST /api/auth/login`)**: `200` — `/api/analytics/dashboard` returned `{ patients: 3, doctors: 3, appointments: 3, prescriptions: 1, beds: 17 }`; `/api/beds/stats` returned `total: 17`.
- **Doctor Login (`POST /api/auth/login`)**: `200` — `/api/auth/me` resolved `Doctor` profile; `/api/appointments/doctor/:id/dashboard` -> `200`; `/api/appointments` -> `200` (`count: 1`).
- **Patient Login (`POST /api/auth/login`)**: `200` — `/api/auth/me` resolved `Patient` profile; `/api/appointments` -> `200` (`count: 1`); `/api/prescriptions` -> `200` (`count: 1`); `/api/beds` -> `200` (`count: 17`, `patient === undefined`).

---

## 5. How to Switch Between Demo Mode and Original Database

### Start in Demo Mode (`smart_hospital_demo`)
```powershell
# Terminal 1 (Backend in Demo Mode)
cd backend
npm run dev:demo

# Terminal 2 (Frontend)
cd frontend
npm run dev
```
*(Or set `DB_MODE=demo` in `backend/.env` and run `npm run dev`.)*

### Return to Original Database (`test`)
```powershell
# Terminal 1 (Backend using default MONGODB_URI)
cd backend
npm run dev

# Terminal 2 (Frontend)
cd frontend
npm run dev
```
*(Ensure `DB_MODE` is not set to `demo` in `backend/.env`.)*
