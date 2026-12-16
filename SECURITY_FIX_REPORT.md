# Security Fix Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-15  
**Scope:** P0 Security Vulnerabilities (Doctor Registration Privilege Escalation, IDOR / Missing Ownership Checks, Socket.IO Auth & `bedDashboard` Room Authorization, Patient/Hospital PII Exposure)

---

## 1. Vulnerabilities Identified

1. **Privilege Escalation via Public Doctor Registration**
   - Unauthenticated users could register directly with `role: "doctor"` via `POST /api/auth/register` and the public registration UI, gaining immediate access to patient records, medical histories, prescriptions, and analytics.
2. **Broken Object-Level Authorization (IDOR) in Patient, Appointment, Prescription, and Doctor APIs**
   - `GET /api/patients/:id` allowed any authenticated `patient` to read any other patient's record.
   - `GET /api/appointments`, `GET /api/appointments/:id`, `POST /api/appointments`, `PUT /api/appointments/:id/cancel`, `PUT /api/appointments/:id/reschedule`, `PUT /api/appointments/:id/complete`, `POST /api/appointments/:id/reminder`, and `GET /api/appointments/doctor/:doctorId/dashboard` lacked object-level ownership checks.
   - `GET /api/prescriptions`, `GET /api/prescriptions/:id`, `GET /api/prescriptions/patient/:patientId`, `POST /api/prescriptions`, and `DELETE /api/prescriptions/:id` lacked object-level ownership checks.
   - `PATCH /api/doctors/:id/availability` allowed any `doctor` to modify another doctor's availability status without ownership or enum validation.
3. **Unauthenticated Socket.IO & Unauthorized Room/PII Exposure**
   - Socket.IO accepted unauthenticated connections, allowed anyone to join `bedDashboard`, and `bedController.js` broadcast `bedUpdate` globally (`ioInstance.emit`) with populated patient `{ name, phone }`.
   - `GET /api/beds` and `GET /api/beds/:id` populated patient PII (`name`, `phone`, `email`) for `patient`-role callers.
4. **Sensitive Database URI Logged at Startup**
   - `backend/server.js` logged `process.env.MONGODB_URI` to stdout on startup.

---

## 2. Root Causes

- **Permissive Registration Logic**: `registerValidation` accepted `['admin', 'doctor', 'patient']` and `authController.register` only downgraded `admin` to `patient`, leaving `doctor` open to self-registration.
- **Role-Only or Missing Route Middleware**: Route middleware checked `protect` (authentication) or broad `authorize(...)` roles without verifying that the `req.user` owned the target `Patient`, `Doctor`, `Appointment`, or `Prescription` document.
- **Unsecured WebSocket Handshake & Over-Broad Queries**: Socket.IO had no `io.use(...)` JWT verification middleware, `bedController.js` used global `io.emit()` instead of `io.to('bedDashboard').emit()` with sanitized payloads, and bed read queries populated `patient` regardless of `req.user.role`.

---

## 3. Files Modified & Added

### Modified Files
- [backend/utils/validators.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/utils/validators.js)
- [backend/controllers/authController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/authController.js)
- [backend/routes/authRoutes.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/routes/authRoutes.js)
- [backend/controllers/patientController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/patientController.js)
- [backend/controllers/doctorController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/doctorController.js)
- [backend/controllers/appointmentController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/appointmentController.js)
- [backend/controllers/prescriptionController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/prescriptionController.js)
- [backend/controllers/bedController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/bedController.js)
- [backend/server.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/server.js)
- [backend/package.json](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/package.json)
- [frontend/src/pages/Register.jsx](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/pages/Register.jsx)
- [frontend/src/services/socket.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/services/socket.js)
- [frontend/src/context/AuthContext.jsx](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/context/AuthContext.jsx)

### Added Files
- [backend/tests/security.test.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/tests/security.test.js)

---

## 4. Changes Implemented

1. **Doctor Registration Restricted to Admins**:
   - Updated `registerValidation` in `backend/utils/validators.js` so `role` (if supplied) must equal `'patient'`.
   - Updated `register` in `backend/controllers/authController.js` to reject non-patient roles with `403` and always create `'patient'` accounts.
   - Added admin-only `POST /api/auth/doctors` (`protect`, `authorize('admin')`, `createDoctorAccountValidation`) in `authRoutes.js` and `createDoctorAccount` in `authController.js`.
   - Removed the `Doctor` role dropdown from `frontend/src/pages/Register.jsx`.

2. **Object-Level Ownership & RBAC Checks**:
   - `patientController.js`: `getPatient` verifies `patient.user` matches `req.user._id` for `patient` callers (`403` otherwise).
   - `doctorController.js`: `updateAvailability` validates `['available', 'unavailable', 'on_leave']` (`400`) and verifies `doctor.user` matches `req.user._id` for `doctor` callers (`403`).
   - `appointmentController.js`: Scoped `getAppointments` to the caller's own `patient` or `doctor` profile; enforced `canAccessAppointment` on `getAppointment`, `cancelAppointment`, `rescheduleAppointment`, `completeAppointment`, and `sendReminder`; prevented patients from booking for other patients in `createAppointment`; restricted `getDoctorDashboard` to the doctor's own `doctorId` (or `admin`).
   - `prescriptionController.js`: Scoped `getPrescriptions` to the caller's profile; enforced `canAccessPrescription` on `getPrescription`; restricted `getPatientPrescriptionHistory` for `patient` callers to their own `patientId`; prevented `doctor` callers from creating or deleting prescriptions belonging to another doctor.

3. **Bed PII Protection & Socket.IO Authentication**:
   - `bedController.js`: `getBeds` and `getBed` omit `patient`, `occupiedAt`, and `notes` for non-staff (`patient`) users; `emitBedUpdate` targets `ioInstance.to('bedDashboard')` and strips patient PII from the broadcast payload.
   - `backend/server.js`: Added `io.use(...)` JWT verification checking `User.findById(decoded.id)` and `user.isActive`; authorized `joinBedDashboard` room membership; removed `console.log("MongoDB URI:", ...)` startup log; guarded `connectDB()` and `server.listen()` when `NODE_ENV === 'test'`.
   - `frontend/src/services/socket.js` & `AuthContext.jsx`: Passed `auth: { token }` on Socket.IO connection and disconnected socket on `logout()`.

---

## 5. Tests Performed

Executed `npm test` (`node --test tests/*.test.js`) in `backend/` using Node.js `v24.18.0` against the Express HTTP server and Socket.IO server (with Mongoose model queries stubbed in-memory to isolate security logic without mutating any live database):

1. **Doctor Registration Restriction (5 tests)**:
   - Public `POST /api/auth/register` with `role: 'doctor'` -> `400`
   - Public `POST /api/auth/register` with `role: 'admin'` -> `400`
   - Public `POST /api/auth/register` as patient -> `201`
   - Non-admin `POST /api/auth/doctors` -> `403`
   - Admin `POST /api/auth/doctors` -> `201`
2. **Patient API IDOR & Ownership (3 tests)**:
   - `patient1` reading `patient2` -> `403`
   - `patient1` reading own record -> `200`
   - `doctor1` reading `patient2` -> `200`
3. **Appointment API IDOR & Ownership (7 tests)**:
   - `GET /api/appointments?patient=<patient2>` as `patient1` returns only `patient1` appointments -> `200`
   - `patient1` reading `appointment2` -> `403`
   - `patient1` booking for `patient2` -> `403`
   - `patient1` cancelling `appointment2` -> `403`
   - `patient1` cancelling own `appointment1` -> `200`
   - `doctor1` accessing `doctor2` dashboard -> `403`
   - `doctor1` accessing own dashboard -> `200`
4. **Prescription & Doctor Availability IDOR (6 tests)**:
   - `patient1` reading `prescription2` -> `403`
   - `patient1` reading `patient2` prescription history -> `403`
   - `patient1` reading own `prescription1` -> `200`
   - `doctor1` updating `doctor2` availability -> `403`
   - `doctor1` updating own availability -> `200`
   - `admin` updating any doctor availability -> `200`
5. **Bed PII Protection & Socket.IO Auth (4 tests)**:
   - `GET /api/beds` as `patient1` selects `-patient -occupiedAt -notes` -> `200`
   - Unauthenticated Socket.IO connection rejected (`Authentication error`)
   - Inactive-user Socket.IO connection rejected (`Authentication error`)
   - Authenticated admin Socket.IO connection succeeds and `joinBedDashboard` returns `{ success: true }`

---

## 6. Test Results

- **Command**: `cd backend; npm test`
- **Suites**: 5
- **Total Tests**: 25
- **Passed**: 25
- **Failed**: 0
- **Cancelled / Skipped**: 0
- **Duration**: ~2.06s

---

## 7. Remaining Security Risks (Out of P0 Scope)

1. **Express 4 Async Error Handling**: Controllers still lack `try/catch` or an `asyncHandler` wrapper; invalid `ObjectId` parameters can trigger unhandled rejections.
2. **Mass Assignment on `PUT`/`POST` Endpoints**: `updatePatient`, `updateDoctor`, `updateBed`, `addMedicalHistory`, and `createPrescription` still pass `req.body` directly to Mongoose without field whitelisting.
3. **Missing Security Hardening Middleware**: No `helmet`, no `express-rate-limit` on `/api/auth/login` or `/api/auth/register`, and no NoSQL query sanitization (`express-mongo-sanitize`).
4. **Email HTML Escaping**: `backend/utils/emailService.js` interpolates user-supplied strings into HTML templates without escaping.
5. **Doctor-Patient Relationship Scoping**: Currently any `doctor` can read any `patient` record (`GET /api/patients/:id`); if stricter clinical isolation is required, doctor access should be scoped to assigned/appointed patients.
