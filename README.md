## MediSlot — Clinic Appointment Booking System

**Course:** ITUE301 · Open-Book Practical Examination · CSPIT, CHARUSAT  
**Student Roll No:** 24IT010 (Set B)

MediSlot is a full-stack clinic appointment booking platform built with **React (Vite)**, **Node.js / Express**, and **MongoDB (Mongoose)**. Patients can register, browse doctors, view live video-discount fee calculations, book non-clashing clinic slots, filter/cancel appointments, and doctors can manage availability and advance visit statuses.

---

## Project Structure

```text
itue301-exam-24IT010-A1/
├── backend/
│   ├── config/db.js
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── utils/cache.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyAppointmentsPage.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## How to Run Locally

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit backend/.env with your MONGO_URI and JWT_SECRET
npm install
npm run seed
npm start
```
The API server listens on `http://localhost:5000` (base path `/api/v1`).

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000/api/v1
npm install
npm run dev
```

### Seeded Demo Accounts
- **Patient:** `patient@medislot.com` / `Password123` (`role: patient`)
- **Doctor:** `doctor@medislot.com` / `Password123` (`role: doctor`)

---

## REST API & Richardson Maturity Model

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a patient (`role` forced to `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and issue 1h JWT (`id`, `role`) |
| `GET` | `/api/v1/doctors` | Public | List doctors with fees (60s `node-cache`, `X-Cache` header) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient | Validate body, prevent slot clash, compute fee, emit reminder |
| `GET` | `/api/v1/appointments/my` | Patient | List logged-in patient's appointments (newest first) |
| `GET` | `/api/v1/appointments` | Doctor | List clinic appointments for status management |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner | Cancel own `booked` appointment (403 if not owner) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Advance status forward (`booked -> checked-in -> in-consultation -> completed`) |

**Richardson Maturity Model Level:** **Level 2 (HTTP Verbs & Status Codes)**.  
The API organizes endpoints around distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments/:id/cancel`) and uses proper HTTP methods (`GET`, `POST`, `PATCH`) along with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), without implementing Level 3 HATEOAS hypermedia links.

---

## Lazy Loading & Bundle Size Evidence (Task 2)

`DoctorPanel` is loaded via `React.lazy(() => import('./pages/DoctorPanel'))` wrapped in `<Suspense fallback={...}>`, producing a separate Vite build chunk (`dist/assets/DoctorPanel-h9uq4mCA.js` — `4.08 kB`, gzip `1.44 kB`) that downloads only when `/doctor` is opened.

| Build Configuration | Main JS Bundle File | Main JS Bundle Size (Raw / Gzip) | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- | :--- |
| **Before** (eager import) | `dist/assets/index-C_gvaQ5F.js` | `243.78 kB` (`81.07 kB` gzip) | None (bundled in main JS) |
| **After** (`React.lazy` + `Suspense`) | `dist/assets/index-BWkildqf.js` | `241.03 kB` (`80.87 kB` gzip) | `4.08 kB` (`1.44 kB` gzip) |

---

## Caching Performance Evidence (Task 5b)

Measured against `GET /api/v1/doctors` (cache invalidated via `PATCH /api/v1/doctors/:id` between MISS runs):

| Trial | Cache `MISS` (ms) | Cache `HIT` (ms) |
| :--- | :---: | :---: |
| Run 1 | `21.82` | `1.99` |
| Run 2 | `19.48` | `2.74` |
| Run 3 | `24.71` | `1.12` |
| **Average** | **`22.00 ms`** | **`1.95 ms`** |

*(Server-side `requestLogger` processing time likewise dropped from an average of `20.75 ms` on MISS to `0.70 ms` on HIT.)*

**Interpretation:** Cache hits eliminate the network round-trip and query execution against MongoDB Atlas by serving the doctor list directly from process memory, reducing response latency by over 11x.

---

## Asynchronous Event-Driven Reminder Evidence (Task 5c)

When `POST /api/v1/appointments` saves a booking, it emits `appointment-booked` on the shared `AppointmentEventEmitter` instance and immediately returns HTTP `201` without awaiting the 2-second SMS reminder listener:

```text
[REMINDER] start | 2026-12-08T08:37:16.723Z | Sending SMS for MS1796719036658513 (Dr. Aarav Mehta, 2026-12-21 at 10:30)
[POST] [/api/v1/appointments] [201] [112.48 ms]
...
[REMINDER] done  | 2026-12-08T08:37:18.740Z | SMS sent for MS1796719036658513
```

---

## Scaling Analysis (Task 5d)

Running 3 MediSlot backend instances behind a load balancer breaks three in-process assumptions because each instance has isolated memory. First, `node-cache` becomes inconsistent across nodes (invalidating `doctors:all` on instance A leaves stale availability on instances B and C) and must be replaced with a shared external cache like **Redis**. Second, the in-process `EventEmitter` only notifies listeners in the same process and drops pending reminders if that instance crashes, so it should be replaced with a durable message queue (e.g., **BullMQ/Redis** or **RabbitMQ**) consumed by background workers. Third, the read-then-write slot-clash check (`findOne` then `create`) suffers from a race condition when two requests hit different instances simultaneously, which should be solved at the database layer using a **MongoDB partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status !== 'cancelled'` (or a distributed lock), keeping every API instance completely **stateless**.
