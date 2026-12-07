# MediTrack — Consent-Driven Outpatient & Clinical Record System

MediTrack is a full-stack outpatient management and electronic health record (EHR) application built with **Spring Boot** and **React**. The system enforces account verification before clinical access and requires explicit patient consent (or a logged emergency break-glass override) before a physician can read or append medical records.

## Tech Stack

- **Backend:** Java 17, Spring Boot 3, Spring Security (Stateless JWT), Spring Data JPA / Hibernate
- **Database:** MySQL / PostgreSQL
- **Frontend:** React (Vite), React Router, Tailwind CSS, Axios

## Core Architecture & Workflows

1. **Account Governance (`AccountStatus`)**
   - Patients and doctors register via `/api/auth/register/patient` and `/api/auth/register/doctor`.
   - New accounts default to `PENDING` and cannot authenticate until an administrator approves them via `/api/admin`.
   - Each approved patient is assigned a unique clinical identifier (`MED-PAT-1000X`).

2. **Outpatient Scheduling (`AppointmentService`)**
   - Patients browse `APPROVED` physicians (`/api/appointments/doctors`) and request consultation slots (`/api/appointments/book`).
   - Doctors manage their daily queue (`/api/appointments/doctor`), transitioning appointments across `PENDING` → `APPROVED` → `COMPLETED`.

3. **Record Access Control & Break-Glass Auditing (`DoctorService` & `PatientService`)**
   - Before viewing history or saving a diagnosis (`/api/doctor/records`), the service verifies an active `RecordAccess` entry (`GRANTED` or `EMERGENCY`) linking the doctor and `patientCode`.
   - Standard consent requests (`emergency: false`) appear in the patient's **Chart Consent** tab for approval or revocation.
   - Urgent consultations can trigger an `EMERGENCY` break-glass unlock, which is recorded in `audit_logs` for administrative review.

## Local Setup

### Backend (`meditrack-backend`)
1. Configure database credentials, `server.port=8081`, and JWT secret in `src/main/resources/application.properties`.
2. Run the Spring Boot application:
   ```bash
   ./mvnw spring-boot:run