# Phase 2: Code, API, and Integration Audit — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-15  
**Database:** MongoDB Atlas (`ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net`, DB: `test`)

---

## Task 1: Backend Code Audit

### 1.1 Routes, Controllers, Models & Middleware
- **Auth (`/api/auth`)**: `POST /register`, `POST /login`, `GET /me`, `GET /users` (admin), `POST /doctors` (admin). Uses `registerValidation`, `loginValidation`, `createDoctorAccountValidation`, `protect`, `authorize`.
- **Patients (`/api/patients`)**: `GET /` (admin, doctor), `GET /:id` (admin, doctor, patient + ownership check), `POST /` (admin + `patientValidation`), `PUT /:id` (admin), `DELETE /:id` (admin), `POST /:id/medical-history` (admin, doctor), `DELETE /:id/medical-history/:historyId` (admin, doctor).
- **Doctors (`/api/doctors`)**: `GET /` (public), `GET /:id` (public), `POST /` (admin + `doctorValidation`), `PUT /:id` (admin), `DELETE /:id` (admin), `PATCH /:id/availability` (admin, doctor + ownership check).
- **Appointments (`/api/appointments`)**: `GET /` (scoped by role), `GET /doctor/:doctorId/dashboard` (admin, doctor + ownership check), `GET /:id` (ownership check), `POST /` (admin, patient + `appointmentValidation` + ownership check), `PUT /:id/cancel`, `PUT /:id/reschedule`, `PUT /:id/complete`, `POST /:id/reminder`.
- **Beds (`/api/beds`)**: `GET /`, `GET /stats`, `GET /:id` (patient PII omitted for `patient` role), `POST /` (admin + `bedValidation`), `PUT /:id`, `DELETE /:id`, `PUT /:id/assign`, `PUT /:id/release` (admin).
- **Analytics (`/api/analytics`)**: `GET /dashboard`, `GET /monthly`, `GET /departments` (admin, doctor).
- **Prescriptions (`/api/prescriptions`)**: `GET /`, `GET /patient/:patientId`, `GET /:id`, `POST /` (admin, doctor + `prescriptionValidation`), `DELETE /:id` (admin, doctor).

### 1.2 Backend Issues Identified
1. **Express 4 Async Error Handling Gap**: `backend/package.json` uses Express `4.21.0`, which does not automatically forward rejected promises from `async` handlers to [errorHandler.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/middleware/errorHandler.js). Controllers lack `try/catch` or an `asyncHandler` wrapper—an invalid `ObjectId` (`CastError`) or `ValidationError` on an unvalidated route can cause an unhandled rejection.
2. **Missing Validation on Update/Patch Routes**: `PUT /patients/:id`, `PUT /doctors/:id`, `PUT /beds/:id`, `POST /patients/:id/medical-history`, and `PUT /appointments/:id/reschedule` lack `express-validator` chains.
3. **Mass Assignment**: `createPatient`, `updatePatient`, `createDoctor`, `updateDoctor`, `updateBed`, `addMedicalHistory`, and `createPrescription` pass `req.body` directly to Mongoose without field whitelisting.
4. **Appointment Date Conflict Timezone Mismatch**: [appointmentController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/appointmentController.js) checks `date: new Date(date)` (exact timestamp equality), which can miss conflicts between local midnight and UTC midnight dates.
5. **Deleting Occupied Beds**: [bedController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/bedController.js) allows deleting a bed while `status === 'occupied'`.
6. **Unused / Orphaned Code**: `GET /api/auth/users` and `DELETE /api/patients/:id/medical-history/:historyId` have no frontend consumers; `appointmentsByDept` in `getDepartmentStats` is unused by `Analytics.jsx`.

---

## Task 2: Frontend–Backend Integration Audit

- **API Client ([api.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/services/api.js))**: Uses `VITE_API_URL` (fallback `http://localhost:5000/api`), attaches `Authorization: Bearer <token>`, and redirects to `/login` on `401` after clearing `localStorage`. Vite dev proxy (`/api` -> `http://localhost:5000`) and backend CORS (`CLIENT_URL`) are aligned.
- **Loading & Error States**: All pages use `LoadingSpinner` and `AlertMessage`, though `Dashboard.jsx` and `Analytics.jsx` log errors to `console.error` without displaying a user-facing `AlertMessage`.
- **Integration Bugs Found**:
  1. **`Dashboard.jsx` Patient Race Condition**: `useEffect(..., [user])` runs before `profile` is hydrated by `fetchMe()`, causing patient appointments not to load on initial refresh.
  2. **`Patients.jsx` Unused Constant & Missing Delete History UI**: `DEPARTMENTS` is unused; no UI button calls `DELETE /api/patients/:id/medical-history/:historyId`.
  3. **`Doctors.jsx` `NaN` & Account Gap**: Clearing `experience` calls `parseInt('')` -> `NaN`; `Doctors.jsx` calls `POST /api/doctors` (no `User` login created) instead of `POST /api/auth/doctors`.
  4. **`DoctorDashboard.jsx` Availability Gap**: No UI toggle calls `PATCH /api/doctors/:id/availability`.
  5. **`Analytics.jsx` Hardcoded Years**: Year dropdown is hardcoded to `[2024, 2025, 2026]`.
  6. **`Layout.jsx` / `index.css` Mobile Navigation**: Sidebar is hidden at `<= 768px` with no toggle button.
  7. **`generatePDF.js`**: No page-break handling for long medication lists/notes and no null guards on `patient`/`doctor` fields.

---

## Task 3: Feature Workflow Audit

| # | Workflow | Frontend Component(s) | Backend Route & Controller | DB Model(s) | Status |
|---|---|---|---|---|---|
| 1 | **Patient Registration & Login** | `Register.jsx`, `Login.jsx`, `AuthContext.jsx` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` (`authController.js`) | `User`, `Patient` | **Works** |
| 2 | **Doctor Creation & Login** | `Doctors.jsx` (profile only), `Login.jsx` | `POST /api/auth/doctors` (`authController.js`), `POST /api/doctors` (`doctorController.js`) | `User`, `Doctor` | **Partial** (Backend `POST /api/auth/doctors` works; `Doctors.jsx` doesn't expose password/account creation yet) |
| 3 | **Patient Management** | `Patients.jsx` | `/api/patients/*` (`patientController.js`) | `Patient` | **Partial** (CRUD + add history work; delete history UI missing) |
| 4 | **Doctor Management** | `Doctors.jsx` | `/api/doctors/*` (`doctorController.js`) | `Doctor` | **Partial** (CRUD works; availability UI & `experience` NaN fix needed) |
| 5 | **Appointment Booking & Management** | `BookAppointment.jsx`, `Appointments.jsx`, `DoctorDashboard.jsx` | `/api/appointments/*` (`appointmentController.js`) | `Appointment`, `Patient`, `Doctor` | **Partial** (Works; date conflict check has UTC/local mismatch) |
| 6 | **Bed Management** | `Beds.jsx` | `/api/beds/*` (`bedController.js`) | `Bed`, `Patient` | **Works** (Minor: occupied bed deletion should be blocked) |
| 7 | **Prescription & PDF Generation** | `Prescriptions.jsx`, `generatePDF.js` | `/api/prescriptions/*` (`prescriptionController.js`) | `Prescription`, `Patient`, `Doctor` | **Partial** (Works for short lists; PDF needs pagination) |
| 8 | **Analytics Dashboard** | `Analytics.jsx` | `/api/analytics/*` (`analyticsController.js`) | `Patient`, `Doctor`, `Appointment`, `Bed`, `Prescription` | **Works** (Minor: hardcoded years, unused `appointmentsByDept`) |
| 9 | **Email Notifications** | Triggered by `BookAppointment.jsx` / `Appointments.jsx` | `emailService.js` called in `appointmentController.js` | `Appointment`, `Patient`, `Doctor` | **Partial** (Dev console fallback works; HTML escaping & reschedule wording needed) |
| 10 | **Socket.IO Real-Time Updates** | `socket.js`, `Beds.jsx`, `AuthContext.jsx` | `server.js` + `bedController.js` (`emitBedUpdate`) | `Bed`, `User` | **Works** (Authenticated `bedDashboard` room, PII stripped, disconnects on logout) |

---

## Task 4: Database Integration (Live MongoDB Atlas)

Executed directly against MongoDB Atlas (`ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net`, DB: `test`) with zero modification to existing user/patient records:
- **Connection & Persistence**: `mongoose.connect(process.env.MONGODB_URI)` succeeded (`ATLAS_CONNECTED: ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net DB: test`).
- **Existing Model Counts**: `users: 2, patients: 2, doctors: 0, appointments: 0, beds: 0, prescriptions: 0`.
- **Safe Write / Read / Delete Probe**: Created temporary `Patient` (`qa_probe_<ts>@test.local`), verified `findById` matched, and deleted only that temporary record (`deletedCount: 1`).
- **Schema Validation & Error Handling**: `Patient.create({ name: 'Invalid Probe' })` threw `ValidationError`; `Patient.findById('not-a-valid-object-id')` threw `CastError`.
- **References & Population**: `Patient.findOne().populate('user', 'name email role')` resolved `hasPopulatedUser: true`.
- **Backend Startup & Endpoints**: Started `server.js` with `connectDB()`; `GET /api/health` -> `200`, `GET /api/doctors` -> `200`, `GET /api/patients` (unauthenticated) -> `401`.

---

## Task 5: Security Regression & Additional Vulnerabilities

- **Security Test Suite (`cd backend; npm test`)**: **25/25 passing** across all 5 suites (`1.91s`), confirming all P0 fixes (doctor registration restriction, patient/appointment/prescription/doctor IDOR checks, bed PII stripping, Socket.IO JWT auth & `bedDashboard` room isolation) remain intact.
- **Additional Non-P0 Security Hardening Needed**:
  1. Add `helmet`, `express-rate-limit` (on `/api/auth/login` and `/api/auth/register`), and NoSQL query sanitization.
  2. Whitelist `req.body` fields in `updatePatient`, `updateDoctor`, `updateBed`, `addMedicalHistory`, and `createPrescription`.
  3. Escape HTML-interpolated fields in `emailService.js`.
  4. Wrap all Express 4 async controllers in an `asyncHandler` utility so `CastError`/`ValidationError` never become unhandled rejections.

---

## Task 6: Root `package.json` Investigation

- **Finding**: Root [package.json](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/package.json) declares `express ^5.2.1`, `mongoose ^9.8.1`, `bcryptjs ^3.0.3`, `mongodb ^7.4.0`, and `dotenv ^17.4.2`, with no `scripts` or source files at root. Neither `backend/` nor `frontend/` imports from root `node_modules` (each has its own `package.json` and `node_modules/`).
- **Is it required?**: **No** — it is an accidental/leftover root installation that conflicts with `backend/package.json` (`express 4`, `mongoose 8`, `bcryptjs 2`).
- **Safe Recommendation**: Remove `dependencies`/`devDependencies` from root `package.json` (or replace it with convenience scripts like `"dev:backend": "npm --prefix backend run dev"` and `"dev:frontend": "npm --prefix frontend run dev"`), leaving `backend/` and `frontend/` installations untouched.
