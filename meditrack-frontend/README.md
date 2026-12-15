# MediTrack — Real-Time Patient-Centric Record Tracking System

**Your health story. One connected place.**

MediTrack is a full-stack Electronic Health Record (EHR) and outpatient appointment web application built with **Java 17 & Spring Boot 3** on the backend and **React, Vite & Tailwind CSS** on the frontend.

---

## 1. What MediTrack Does

In traditional clinics and hospitals, patient prescriptions and visit notes are often spread across paper files or kept in hospital systems where patients have little control over who sees their medical history.

MediTrack puts the patient at the center of their health records:
- Every patient gets a unique **Digital Health Pass (`MED-PAT`)**.
- Medical records stay **private by default**—a doctor can open a patient's medical history only after the patient grants permission.
- Every appointment, diagnosis, and prescription connects into a single **Living Health Timeline** that patients can view anytime or print/save as a PDF.

---

## 2. How Frontend and Backend Work Together

```text
React Frontend (Port 5173)                    Spring Boot Backend (Port 8081)
- Home & Interactive Wellness Tools       -->  - Spring Security + JWT Token Filter
- Login & Role Registration             -->  - Role-Based REST Controllers
- Patient, Doctor & Admin Portals       -->  - Appointment, Consent & Record Logic
- Living Health Timeline & ID Card      -->  - Spring Data JPA + Database
```

1. **Login & Token:** When a user signs in on `/login`, the backend checks their credentials and account approval status, then sends back a **JWT token** and their role (`PATIENT`, `DOCTOR`, or `ADMIN`).
2. **Authorized Requests:** The frontend saves the token in `localStorage` and sends `Authorization: Bearer <token>` with protected requests.
3. **Role Protection:** Both the React routes (`ProtectedRoute`) and Spring Security restrict access so users only reach pages and endpoints meant for their role.

---

## 3. Backend Guide (`Java 17 + Spring Boot 3`)

The backend runs on **`https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081`** and handles security, database records, appointment booking, record permissions, and emergency access checks.

### Main Backend Features
- **JWT Login & Password Hashing:** Passwords are encrypted with `BCryptPasswordEncoder`, and requests are verified using stateless JWT tokens.
- **Account Approval Flow (`PENDING` -> `APPROVED`):** Newly registered patients and doctors start as `PENDING` until an administrator approves them.
- **Unique `MED-PAT` IDs:** Approved patients receive a portable `MED-PAT` identifier used for clinical lookups instead of exposing internal database IDs.
- **Consent & Emergency Access:**
  - Patients can grant or revoke a doctor's access to their medical records.
  - In urgent medical cases, an approved doctor can use **Emergency Access** to view vital patient history right away, and the system records an alert for the admin.

### Backend REST API Endpoints

| Role | Endpoint | Method | What It Does |
| :--- | :--- | :--- | :--- |
| Public | `/api/auth/register` | `POST` | Registers a new Patient or Doctor account (`PENDING`) |
| Public | `/api/auth/login` | `POST` | Logs in a user and returns a JWT token and role |
| Patient | `/api/patient/profile` | `GET` | Gets patient profile details, blood group, and `MED-PAT` ID |
| Patient | `/api/patient/doctors` | `GET` | Lists approved specialist doctors |
| Patient | `/api/patient/appointments` | `GET`, `POST` | Views patient appointments or books a new visit |
| Patient | `/api/patient/records` | `GET` | Views patient diagnoses and prescriptions |
| Patient | `/api/patient/consents` | `GET`, `POST`, `DELETE` | Views, grants, or revokes doctor access to records |
| Doctor | `/api/doctor/appointments` | `GET` | Views scheduled outpatient visits for the doctor |
| Doctor | `/api/doctor/appointments/{id}/status` | `PUT` | Updates an appointment status (such as `COMPLETED`) |
| Doctor | `/api/doctor/patients/{code}` | `GET` | Opens patient history by `MED-PAT` ID when permitted |
| Doctor | `/api/doctor/patients/{code}/emergency` | `POST` | Opens patient history in an emergency and logs an alert |
| Doctor | `/api/doctor/records` | `POST` | Saves a diagnosis, prescription, and clinical notes |
| Admin | `/api/admin/users` | `GET` | Lists registered users across roles |
| Admin | `/api/admin/users/{id}/status` | `PUT` | Approves (`APPROVED`) or suspends (`SUSPENDED`) accounts |
| Admin | `/api/admin/audit-logs` | `GET` | Lists recorded system actions and emergency alerts |

---

## 4. Frontend Guide (`React + Vite + Tailwind CSS`)

The frontend runs on **`https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:5173`** and uses a dark obsidian theme (`#070B14`) with teal, cyan, and violet accents.

### Pages (`meditrack-frontend/src/pages/`)
- **`Home.jsx` (`/`):** Landing page with a custom care-pathway graphic, floating `MED-PAT` Health Pass preview, **Interactive Wellness Hub** (Symptom & Doctor Finder, Live BMI Calculator, Daily Water Tracker), Living Health Timeline preview, Specialist filter, and FAQ.
- **`Login.jsx` (`/login`):** Sign-in and registration screen with role-specific fields (Doctor specialty & medical license number; Patient blood group).
- **`PatientDashboard.jsx` (`/patient`):** Shows the Digital Health Pass, Living Health Timeline, **Print / Save PDF** option for prescriptions, outpatient booking form, and doctor access controls.
- **`DoctorDashboard.jsx` (`/doctor`):** Shows the outpatient visit queue, `MED-PAT` chart lookup (standard access and emergency access), patient timeline, and prescription form.
- **`AdminDashboard.jsx` (`/admin`):** Shows account counts, pending approvals, user management table, and system/emergency activity logs.

### Reusable Components (`meditrack-frontend/src/components/`)
- **`LivingTimeline.jsx`:** Displays chronological health milestones with expandable details.
- **`PatientIdCard.jsx`:** Displays the `MED-PAT` code, blood group, account status, and active doctor access count.

---

## 5. Folder Structure

```text
meditrack-backend/
├── src/main/java/...                  # Spring Boot controllers, services, models & security
├── src/main/resources/
│   └── application.properties         # Port (8081), database & JWT settings
├── pom.xml                            # Maven dependencies
├── meditrack-frontend/
│   ├── index.html                     # Tab title, custom MT icon & fonts
│   ├── package.json                   # Frontend dependencies
│   └── src/
│       ├── App.jsx                    # Routes & role-based route protection
│       ├── index.css                  # Base styling & animations
│       ├── components/
│       │   ├── LivingTimeline.jsx
│       │   └── PatientIdCard.jsx
│       └── pages/
│           ├── Home.jsx
│           ├── Login.jsx
│           ├── PatientDashboard.jsx
│           ├── DoctorDashboard.jsx
│           └── AdminDashboard.jsx
└── README.md
```

---

## 6. How to Run Locally

### 1. Start the Backend (`https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081`)
```bash
./mvnw spring-boot:run
```

### 2. Start the Frontend (`https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:5173`)
```bash
cd meditrack-frontend
npm install
npm run dev
```

Open **`https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:5173`** in your browser.

---

## 7. Quick End-to-End Flow

1. Register a **Doctor** and a **Patient** on `/login?mode=register` (both start as `PENDING`).
2. Sign in as **Admin** (`/admin`) and approve both accounts.
3. Sign in as **Patient** (`/patient`), note your `MED-PAT` ID, book an appointment, and grant record access to the doctor.
4. Sign in as **Doctor** (`/doctor`), look up the patient's `MED-PAT` ID, and save a diagnosis and prescription.
5. Sign back in as **Patient** (`/patient`) to view the updated Living Health Timeline and print or save prescriptions as PDF.