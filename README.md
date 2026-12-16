# Smart Hospital Resource Management System

A full-stack MERN application for managing hospital resources including patients, doctors, appointments, beds, prescriptions, and analytics with real-time updates.

## Features

- JWT Authentication with role-based access control (`Admin`, `Doctor`, `Patient`) and object-level ownership enforcement
- **Patient Management** — CRUD, search, and medical history tracking
- **Doctor Management** — Admin-provisioned doctor accounts, department assignment, and availability status
- **Appointment Management** — Book, cancel, reschedule, complete, and doctor schedule dashboard
- **Real-Time Bed Management** — ICU, General, and Emergency beds with authenticated Socket.IO live updates
- **Analytics Dashboard** — Interactive Chart.js visualizations, monthly reports, and occupancy metrics
- **PDF Prescriptions** — Create prescriptions and export multi-page PDFs via `jsPDF`
- **Email Notifications** — Appointment confirmation, reminder, and cancellation emails via Nodemailer

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Bootstrap 5, Chart.js, jsPDF |
| Backend | Node.js, Express.js, Helmet, express-rate-limit |
| Database | MongoDB Atlas (Mongoose) |
| Auth | JWT + bcrypt |
| Real-Time | Socket.IO |
| Email | Nodemailer |

## Application Screenshots

### 1. Login Page

![Login Page](screenshots/01_login.png)

Role-based sign-in screen supporting Admin, Doctor, and Patient authentication with demo mode account hints.

### 2. Registration Page

![Registration Page](screenshots/02_register.png)

Public patient registration page with form validation and automatic patient profile creation.

### 3. Admin Dashboard

![Admin Dashboard](screenshots/03_admin_dashboard.png)

Centralized overview displaying total patients, doctors, appointments, prescriptions, bed occupancy, and upcoming appointments.

### 4. Patient Management

![Patient Management](screenshots/04_admin_patients.png)

Searchable patient directory with full CRUD operations and medical history record management.

### 5. Doctor Management

![Doctor Management](screenshots/05_admin_doctors.png)

Admin view for provisioning doctor login accounts, managing specializations, departments, and availability status.

### 6. Appointment Management

![Appointment Management](screenshots/06_admin_appointments.png)

Appointment table with status filtering, rescheduling, cancellation, completion, and email reminder actions.

### 7. Bed Management

![Bed Management](screenshots/07_admin_beds.png)

Real-time bed allocation board across ICU, General, and Emergency wards powered by authenticated Socket.IO updates.

### 8. Prescription Management

![Prescription Management](screenshots/08_admin_prescriptions.png)

Digital prescription cards with medication details, role-scoped access, and on-demand PDF export.

### 9. Analytics Dashboard

![Analytics Dashboard](screenshots/09_admin_analytics.png)

Interactive Chart.js dashboard showing bed occupancy, appointment status breakdown, monthly trends, and doctors by department.

### 10. Doctor Dashboard

![Doctor Dashboard](screenshots/10_doctor_dashboard.png)

Dedicated doctor schedule view featuring today's appointments, upcoming visits, and a live availability status toggle.

### 11. Patient Appointment Booking

![Patient Appointment Booking](screenshots/11_patient_book_appointment.png)

Patient-facing booking form filtered to available doctors with date, time, and visit reason validation.

### 12. Mobile Responsive View

![Mobile Responsive View](screenshots/12_mobile_responsive.png)

Responsive mobile layout with a collapsible navigation drawer for seamless access on smaller screens.

## Installation

1. Install dependencies in both `backend` and `frontend` folders using `npm install`.
2. Copy `.env.example` to `.env` in both `backend/` and `frontend/` and configure your environment variables.
3. Populate the isolated demo database (`smart_hospital_demo`) with `npm run seed:demo` inside `backend/`.
4. Run the application in separate terminals:
   - **Backend (Demo Mode):** `cd backend && npm run dev:demo`
   - **Backend (Default DB):** `cd backend && npm run dev`
   - **Frontend:** `cd frontend && npm run dev`

- Frontend runs at `http://localhost:5173`
- Backend API runs at `http://localhost:5000/api`

## Role Permissions

| Feature | Admin | Doctor | Patient |
|---------|-------|--------|---------|
| Dashboard | Yes | Yes | Yes |
| Manage Patients | Full CRUD | View + History | Own record only |
| Manage Doctors | Full CRUD + Accounts | Update own availability | No |
| Appointments | All | Own schedule | Own |
| Book Appointment | Yes | No | Yes |
| Bed Management | Full | View (with patient info) | View availability (no PII) |
| Prescriptions | Create / View / Delete | Create / View / Delete own | View own + PDF |
| Analytics | Yes | Yes | No |

## API Documentation

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for the complete endpoint reference.

## Production Build

Run `npm run build` in `frontend/` and `npm start` (or `npm run start:demo`) in `backend/`.
Serve the `frontend/dist` folder with any static host (SPA fallback configs included for Vercel and Netlify) and point `CLIENT_URL` to your frontend URL.

## License

MIT
