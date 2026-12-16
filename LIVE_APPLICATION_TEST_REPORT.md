# Live Application Test Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-15  
**Environment:** Windows, Node.js `v24.18.0`  
**Database Check Result:** `FAILED: connect ECONNREFUSED 127.0.0.1:27017`

> [!WARNING]
> **Testing Halted Due to Unavailable MongoDB**: Live database connectivity failed with `connect ECONNREFUSED 127.0.0.1:27017`. Per QA instructions, all database-dependent live tests (Cases 2–14) were stopped and marked **NOT TESTED** rather than fabricated or substituted with stubbed results.

---

## 1. Test Case Execution Summary

| # | Test Case | Steps | Expected Result | Actual Result | Status | Responsible Files |
|---|---|---|---|---|---|---|
| 1 | **MongoDB connection and persistence** | Loaded `backend/.env` via `dotenv/config` and executed `mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })`. | Mongoose connects to MongoDB and reports host and database name. | `FAILED: connect ECONNREFUSED 127.0.0.1:27017` | **FAIL** | `backend/config/db.js`, `backend/.env` |
| 2 | **Admin login and dashboard** | Stopped (requires MongoDB). | Admin logs in and views dashboard stats. | Not executed due to MongoDB unavailability (`ECONNREFUSED 127.0.0.1:27017`). | **NOT TESTED** | `backend/controllers/authController.js`, `frontend/src/pages/Login.jsx`, `frontend/src/pages/Dashboard.jsx` |
| 3 | **Doctor login and dashboard** | Stopped (requires MongoDB). | Doctor logs in and views `DoctorDashboard`. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/authController.js`, `frontend/src/pages/DoctorDashboard.jsx` |
| 4 | **Patient login and dashboard** | Stopped (requires MongoDB). | Patient logs in and views own dashboard. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/authController.js`, `frontend/src/pages/Dashboard.jsx` |
| 5 | **Patient CRUD** | Stopped (requires MongoDB). | Create, read, update, search, delete patients and medical history. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/patientController.js`, `frontend/src/pages/Patients.jsx` |
| 6 | **Doctor CRUD** | Stopped (requires MongoDB). | Create, read, update, search, delete doctors. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/doctorController.js`, `frontend/src/pages/Doctors.jsx` |
| 7 | **Appointment booking, cancellation and rescheduling** | Stopped (requires MongoDB). | Patient books, reschedules, and cancels appointments; DB persists state. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/appointmentController.js`, `frontend/src/pages/BookAppointment.jsx`, `frontend/src/pages/Appointments.jsx` |
| 8 | **Bed allocation and release** | Stopped (requires MongoDB). | Admin creates, assigns, and releases beds; stats update. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/bedController.js`, `frontend/src/pages/Beds.jsx` |
| 9 | **Real-time Socket.IO bed updates across multiple browser sessions** | Stopped (requires MongoDB + authenticated browser sessions). | Authenticated `bedDashboard` clients receive `bedUpdate` events in real time. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/server.js`, `frontend/src/services/socket.js`, `frontend/src/pages/Beds.jsx` |
| 10 | **Patient data access restrictions** | Stopped (requires MongoDB). | Patient cannot access other patients' records, appointments, or prescriptions in live UI/API. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/patientController.js`, `appointmentController.js`, `prescriptionController.js` |
| 11 | **Prescription creation and viewing** | Stopped (requires MongoDB). | Doctor/Admin creates prescription; patient views own prescription and downloads PDF. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/prescriptionController.js`, `frontend/src/pages/Prescriptions.jsx`, `frontend/src/utils/generatePDF.js` |
| 12 | **Analytics dashboard data accuracy** | Stopped (requires MongoDB). | Charts and totals match persisted MongoDB counts. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `backend/controllers/analyticsController.js`, `frontend/src/pages/Analytics.jsx` |
| 13 | **Logout and session handling** | Stopped (requires MongoDB). | Logout clears `localStorage`, disconnects Socket.IO, and redirects to `/login`. | Not executed due to MongoDB unavailability. | **NOT TESTED** | `frontend/src/context/AuthContext.jsx`, `frontend/src/services/api.js` |
| 14 | **Responsive layout on desktop, tablet and mobile** | Stopped (authenticated views require MongoDB login). | Layout adapts cleanly across desktop, tablet, and mobile viewports. | Not executed against live app. *(Static inspection note: `frontend/src/index.css` hides `.sidebar` at `max-width: 768px` without a toggle button in `frontend/src/components/Layout.jsx`.)* | **NOT TESTED** | `frontend/src/index.css`, `frontend/src/components/Layout.jsx` |

---

## 2. How to Configure and Start MongoDB

To run the live application tests, choose one of the following options:

### Option A: Local MongoDB on Windows
1. **Install MongoDB Community Server** (if not already installed) and ensure the `MongoDB` Windows service is running:
   ```powershell
   Start-Service MongoDB
   ```
   Or start `mongod` manually with a data directory:
   ```powershell
   mongod --dbpath C:\data\db
   ```
2. **Verify `backend/.env`** has `MONGODB_URI` pointing to your local instance (e.g., `mongodb://127.0.0.1:27017/smart-hospital`), along with `JWT_SECRET` and `CLIENT_URL=http://localhost:5173`.

### Option B: MongoDB Atlas (Cloud)
1. Create a free cluster in MongoDB Atlas, add your current IP address to **Network Access**, and create a database user.
2. Update `MONGODB_URI` in `backend/.env` with your Atlas SRV connection string.

### Seeding & Starting the Application
Once MongoDB is reachable:
1. Seed initial accounts and sample data:
   ```powershell
   cd backend
   npm run seed
   ```
2. Start the backend server (Terminal 1):
   ```powershell
   cd backend
   npm run dev
   ```
3. Start the frontend dev server (Terminal 2):
   ```powershell
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser to execute live end-to-end testing.
