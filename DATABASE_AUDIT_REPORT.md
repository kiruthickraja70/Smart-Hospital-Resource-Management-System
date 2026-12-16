# Database Audit Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-16  
**Audit Mode:** Strictly **READ-ONLY** (no records inserted, updated, or deleted; seed script not executed).

---

## 1. Active MongoDB Database & Collections

- **Cluster Host:** `ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net`
- **Active Database Name:** `test` *(Mongoose defaults to `test` because `MONGODB_URI` in `backend/.env` does not specify a custom database path such as `/smart-hospital`.)*
- **Databases on Cluster:** `test` (565,248 bytes), `admin` (0 bytes), `local` (0 bytes) — confirming there is no other populated application database on this cluster.
- **Collections in `test`:** `users`, `patients`, `doctors`, `appointments`, `beds`, `prescriptions`.

---

## 2. Document Counts (Read-Only)

| Collection / Model | Document Count | Notes |
|---|---|---|
| `users` (`User`) | **2** | Both users have `role: "patient"` (`0` `admin`, `0` `doctor`). |
| `patients` (`Patient`) | **2** | Linked to the 2 patient user accounts. |
| `doctors` (`Doctor`) | **0** | Empty collection. |
| `appointments` (`Appointment`) | **0** | Empty collection. |
| `beds` (`Bed`) | **0** | Empty collection. |
| `prescriptions` (`Prescription`) | **0** | Empty collection. |

---

## 3. Backend API & Frontend Dashboard Verification

- **Same Database Verified:** Calling `GET http://localhost:5000/api/doctors` on the running backend returned `status: 200, count: 0`, matching `Doctor.countDocuments() === 0` in the `test` database.
- **Dashboard API Response Mapping:**
  - `GET /api/analytics/dashboard` ([analyticsController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/analyticsController.js#L7-L38)) returns `{ totalPatients, totalDoctors, totalAppointments, totalPrescriptions, beds, appointmentStats, bedByCategory }` directly from `countDocuments()` and `aggregate()`.
  - `GET /api/beds/stats` ([bedController.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/controllers/bedController.js#L103-L128)) returns `{ total, occupied, available, occupancyRate, byCategory }`.
  - [Dashboard.jsx](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/pages/Dashboard.jsx#L58-L100) accurately maps and renders `stats.*` and `bedStats.*` when present.
- **Role-Based Filtering:**
  - [analyticsRoutes.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/routes/analyticsRoutes.js#L7) restricts `/api/analytics/*` to `admin` and `doctor` roles.
  - [Dashboard.jsx](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/frontend/src/pages/Dashboard.jsx#L22-L38) skips `/api/analytics/dashboard` for `patient` users and scopes appointments to `patient=${profile._id}`.

---

## 4. Exact Cause of Zero Counts on Dashboard

1. **Unseeded Database (Primary Cause):** The `doctors`, `appointments`, `beds`, and `prescriptions` collections in the `test` database are completely empty (`0` documents). The database has not been seeded.
2. **Patient-Only Existing Users (Secondary Cause):** The only 2 accounts in `users` have `role: "patient"`. When logged in as a `patient`, `Dashboard.jsx` hides the 4 admin/doctor KPI cards (`Total Patients`, `Total Doctors`, `Appointments`, `Prescriptions`) by design and only shows `Bed Occupancy Overview` (`0/0` beds) and `Upcoming Appointments` (`0` appointments).

---

## 5. Seed Script Inspection ([backend/seed/seedData.js](file:///c:/Users/kiruthickraja/OneDrive/Desktop/project01/project1/backend/seed/seedData.js))

- **Status:** Exists (`npm run seed` in `backend/`).
- **Data Created:** `1` Admin, `3` Doctors, `3` Patients, `3` Appointments, `17` Beds (`5` ICU, `8` General, `4` Emergency), and `1` Prescription.
- **Caution:** `seedData.js` executes `deleteMany()` on all 6 collections before inserting sample data, so running it will erase the 2 existing `patient` records currently in `test`.

---

## 6. Recommendations

1. **Specify Database Name in `backend/.env` (Optional, Recommended for Clarity):** Add `/smart-hospital` before `?` in `MONGODB_URI` if you prefer a dedicated database name instead of the default `test` database.
2. **Populate Development Data:**
   - If the 2 existing patient records are test-only and can be replaced, run `cd backend && npm run seed` to populate all 6 collections with sample Admin, Doctor, Patient, Appointment, Bed, and Prescription records.
   - If you want to preserve the 2 existing patient records, create an `admin` account or add doctors, beds, and appointments manually without running `seedData.js`.
