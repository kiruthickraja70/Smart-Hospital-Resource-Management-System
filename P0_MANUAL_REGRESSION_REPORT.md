# P0 Manual & Regression Test Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-15  
**Test Environment:**
- Node.js `v24.18.0`, Express HTTP + Socket.IO server (`backend/server.js`)
- Automated security test suite (`cd backend; npm test` — 25/25 passing)
- Live HTTP + Socket.IO regression script (`regression_check.mjs` against Express + Socket.IO with Mongoose model queries stubbed in-memory)
- Frontend production build (`cd frontend; npm run build` — `vite build` succeeded in 7.96s)
- Static frontend-backend integration review

> [!IMPORTANT]
> **Execution Boundary**: Local MongoDB (`127.0.0.1:27017`) is not running in this environment, and no interactive Chrome browser session was launched against a live database. Accordingly, **all backend API & Socket.IO scenarios were executed against the live Express + Socket.IO server with Mongoose queries stubbed in-memory**, and **frontend integration was verified via `vite build` + static contract inspection**. Browser-level UI clicks against a live MongoDB instance are explicitly marked as **Not Executed (Requires Live DB + Browser)**.

---

## 1. Scenario-by-Scenario Regression Results

| # | Test Case | Expected Result | Actual Result | Status | Evidence |
|---|---|---|---|---|---|
| 1 | **Patient logs in and accesses only their own information** | Patient login succeeds; `GET /api/patients/:ownId`, `GET /api/appointments`, and `GET /api/prescriptions` return only the logged-in patient's records. | `GET /api/patients/:ownId` returned `200`; `GET /api/appointments` returned only `patient1`'s 1 appointment; `GET /api/prescriptions/:ownId` returned `200`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suites 2, 3, 4 |
| 2 | **Patient cannot access another patient's records by changing URL or API ID** | `GET /api/patients/:otherId`, `GET /api/appointments/:otherId`, `GET /api/appointments?patient=:otherId`, `POST /api/appointments` for `:otherId`, `PUT /api/appointments/:otherId/cancel` all return `403` (or filter to own records). | `GET /api/patients/:patient2` -> `403`; `GET /api/appointments/:apt2` -> `403`; `GET /api/appointments?patient=:patient2` -> filtered to `patient1` only (`count: 1`); `POST /api/appointments` for `patient2` -> `403`; `PUT /api/appointments/:apt2/cancel` -> `403`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suites 2 & 3 |
| 3 | **Patient cannot create or manage doctor accounts** | Public `POST /api/auth/register` with `role: "doctor"` or `"admin"` is rejected; `POST /api/auth/doctors` as patient returns `403`; `Register.jsx` does not expose `doctor` role. | `POST /api/auth/register` (`role: "doctor"` / `"admin"`) -> `400`; `POST /api/auth/doctors` as `patient1` -> `403`; `Register.jsx` only renders patient registration fields. | **PASS** (API Executed + UI Inspected) | `backend/tests/security.test.js` Suite 1; `frontend/src/pages/Register.jsx` |
| 4 | **Admin can create doctor accounts** | Admin calling `POST /api/auth/doctors` with valid payload creates a `doctor` user and `Doctor` profile (`201`). | `POST /api/auth/doctors` with admin token returned `201` with `data.user.role === "doctor"`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suite 1 |
| 5 | **Doctor accesses only authorized patient and appointment information** | Doctor can read patient records (`GET /api/patients/:id` -> `200`) and own dashboard (`GET /api/appointments/doctor/:ownDocId/dashboard` -> `200`), but is blocked from another doctor's dashboard (`403`). | `doctor1` reading `patient2` -> `200`; `doctor1` accessing own dashboard -> `200`; `doctor1` accessing `doctor2` dashboard -> `403`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suites 2 & 3 |
| 6 | **Doctor cannot change another doctor's availability** | `PATCH /api/doctors/:otherId/availability` as `doctor1` returns `403`; updating own availability returns `200`; admin updating any doctor returns `200`. | `doctor1` -> `doctor2` returned `403`; `doctor1` -> `doctor1` returned `200` (`on_leave`); `admin` -> `doctor2` returned `200`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suite 4 |
| 7 | **Unauthorized users cannot access prescriptions** | `patient1` requesting `patient2`'s prescription by ID or history returns `403`. | `GET /api/prescriptions/:rx2` as `patient1` -> `403`; `GET /api/prescriptions/patient/:patient2` as `patient1` -> `403`. | **PASS** (API Executed) | `backend/tests/security.test.js` Suite 4 |
| 8 | **Socket.IO rejects invalid or missing JWT tokens** | Socket.IO handshake without token, with invalid token, or for inactive user is rejected with `Authentication error`. | Unauthenticated connection rejected (`Authentication error`); inactive user token rejected (`Authentication error`). | **PASS** (Socket Executed) | `backend/tests/security.test.js` Suite 5 |
| 9 | **Unauthorized sockets cannot join `bedDashboard` room** | Unauthenticated sockets cannot connect at all; authenticated sockets not emitting `joinBedDashboard` do not receive `bedDashboard` room broadcasts. | Unauthenticated socket rejected at handshake; `clientNotInRoom` (connected without `joinBedDashboard`) received `null` when `bedUpdate` was emitted. | **PASS** (Socket Executed) | `backend/tests/security.test.js` Suite 5; `regression_check.mjs` |
| 10 | **Bed updates delivered to authorized dashboard clients without exposing patient info** | `PUT /api/beds/:id/assign` emits `bedUpdate` to `bedDashboard` containing `{ bed: { _id, bedNumber, category, ward, status }, action }` with `bed.patient === undefined`; `GET /api/beds` as patient omits `patient`, `occupiedAt`, `notes`. | `clientInRoom` received `{ bed: { _id, bedNumber: "ICU-01", category: "ICU", ward: "ICU Ward A", status: "occupied" }, action: "assigned" }` (`patient === undefined`); `GET /api/beds` as `patient1` selected `-patient -occupiedAt -notes`. | **PASS** (API & Socket Executed) | `regression_check.mjs`; `backend/tests/security.test.js` Suite 5 |
| 11 | **Logout disconnects the socket** | Calling `logout()` in `AuthContext.jsx` invokes `disconnectSocket()`, closing the Socket.IO client and resetting `socket = null`. | `clientInRoom.disconnect()` sets `clientInRoom.connected === false`; `AuthContext.jsx` imports and calls `disconnectSocket()` in `logout()`. | **PASS** (Socket Executed + UI Code Verified) | `regression_check.mjs`; `frontend/src/context/AuthContext.jsx#L54-L59` |
| 12 | **Existing appointment, patient, doctor, and bed management workflows still function** | Patient list/create, doctor list, appointment book/reschedule/complete, and bed assign/release/stats return `200`/`201`. | `GET /api/patients` (`200`), `POST /api/patients` (`201`), `GET /api/doctors` (`200`), `POST /api/appointments` (`201`), `PUT /api/appointments/:id/reschedule` (`200`), `PUT /api/appointments/:id/complete` (`200`), `PUT /api/beds/:id/assign` (`200`), `PUT /api/beds/:id/release` (`200`), `GET /api/beds/stats` (`200`). | **PASS** (API Executed) | `regression_check.mjs` |

---

## 2. Frontend & Backend Integration Verification

| Integration Area | Verification Method | Result | Notes |
|---|---|---|---|
| **Frontend Build** | `cd frontend; npm run build` | **PASS** | 502 modules transformed; `dist/` built cleanly in 7.96s with zero import/syntax errors. |
| **Auth & Registration** | Code inspection (`Register.jsx`, `AuthContext.jsx`, `api.js`) | **PASS** | `Register.jsx` sends `{ name, email, password, phone, role: 'patient' }`, matching `registerValidation`. |
| **Socket.IO Token Handshake** | Code inspection (`socket.js`, `AuthContext.jsx`, `Beds.jsx`) | **PASS** | `getSocket()` passes `auth: { token: localStorage.getItem('token') }`; `logout()` calls `disconnectSocket()`. |
| **Patient / Doctor / Prescription APIs** | Code inspection (`BookAppointment.jsx`, `Appointments.jsx`, `DoctorDashboard.jsx`, `Prescriptions.jsx`) | **PASS** | Frontend passes `profile._id` on patient/doctor actions, matching backend ownership checks. |
| **Live Browser E2E against MongoDB** | Not executed | **NOT EXECUTED** | Requires running MongoDB + Vite dev server + browser session; deferred to live environment smoke test. |

---

## 3. Remaining Issues Observed

1. **Admin Doctor Creation UI Gap**: `POST /api/auth/doctors` is implemented and tested on the backend, but `frontend/src/pages/Doctors.jsx` still only calls `POST /api/doctors` (which creates a `Doctor` record without a `User` login account).
2. **Database & Browser E2E Verification Pending**: All executed tests used in-memory Mongoose stubs because local MongoDB (`127.0.0.1:27017`) is not running in this environment. A final smoke test against MongoDB Atlas / local MongoDB and a live browser is recommended before merging to `main`.
3. **Non-P0 Items Unchanged**: Express 4 `asyncHandler` wrappers, `req.body` field whitelisting, `helmet`/rate-limiting, and mobile sidebar toggle remain out of scope of the P0 security patch.
