package com.meditrack.service;

import com.meditrack.dto.MedicalRecordRequest;
import com.meditrack.entity.*;
import com.meditrack.repository.*;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class DoctorService {

    private final UserRepository userRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final RecordAccessRepository recordAccessRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final AuditLogRepository auditLogRepository;

    public DoctorService(UserRepository userRepository,
                         DoctorRepository doctorRepository,
                         PatientRepository patientRepository,
                         RecordAccessRepository recordAccessRepository,
                         MedicalRecordRepository medicalRecordRepository,
                         AuditLogRepository auditLogRepository) {
        this.userRepository = userRepository;
        this.doctorRepository = doctorRepository;
        this.patientRepository = patientRepository;
        this.recordAccessRepository = recordAccessRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.auditLogRepository = auditLogRepository;
    }

    private Doctor getDoctorByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return doctorRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Doctor profile not found"));
    }

    public Map<String, Object> getDashboard(String email) {
        Doctor doctor = getDoctorByEmail(email);
        List<RecordAccess> activeAccess = recordAccessRepository.findByDoctorAndStatusIn(
                doctor, List.of(AccessStatus.GRANTED, AccessStatus.EMERGENCY)
        );
        List<RecordAccess> allAccess = recordAccessRepository.findByDoctorAndStatusIn(
                doctor, List.of(AccessStatus.PENDING, AccessStatus.GRANTED, AccessStatus.EMERGENCY)
        );

        User docUser = doctor.getUser();
        Map<String, Object> res = new HashMap<>();
        res.put("doctor", doctor);
        res.put("gender", docUser != null ? docUser.getGender() : null);
        res.put("dateOfBirth", (docUser != null && docUser.getDateOfBirth() != null)
                ? docUser.getDateOfBirth().toString()
                : null);
        res.put("authorizedPatientsCount", activeAccess.size());
        res.put("authorizedPatients", activeAccess);
        res.put("patientRequests", allAccess);
        return res;
    }

    public Map<String, Object> updateDoctorProfile(String doctorEmail, Map<String, Object> body) {
        Doctor doctor = getDoctorByEmail(doctorEmail);

        if (body.get("specialization") != null) {
            doctor.setSpecialization(String.valueOf(body.get("specialization")).trim());
        }
        if (body.get("hospitalName") != null) {
            doctor.setHospitalName(String.valueOf(body.get("hospitalName")).trim());
        }
        Object nextAddress = body.get("clinicAddress") != null
                ? body.get("clinicAddress")
                : body.get("hospitalAddress");
        if (nextAddress != null) {
            doctor.setClinicAddress(String.valueOf(nextAddress).trim());
        }

        Doctor saved = doctorRepository.save(doctor);

        auditLogRepository.save(new AuditLog(
                doctorEmail,
                "DOCTOR",
                "DOCTOR_PROFILE_UPDATED",
                "Updated hospital/address for doctor: " + doctorEmail
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Doctor profile updated.");
        res.put("doctor", saved);
        return res;
    }

    public Map<String, Object> approvePatientRequest(String doctorEmail, Long accessId) {
        Doctor doctor = getDoctorByEmail(doctorEmail);
        RecordAccess access = recordAccessRepository.findById(accessId)
                .orElseThrow(() -> new RuntimeException("Request not found"));

        if (!access.getDoctor().getId().equals(doctor.getId())) {
            throw new RuntimeException("Unauthorized to accept this request");
        }

        access.setStatus(AccessStatus.GRANTED);
        recordAccessRepository.save(access);

        auditLogRepository.save(new AuditLog(
                doctorEmail,
                "DOCTOR",
                "PATIENT_REQUEST_ACCEPTED",
                "Accepted consultation/chart request for patient: " + access.getPatient().getPatientCode()
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Patient request accepted! You can now open their clinical chart.");
        res.put("status", access.getStatus());
        return res;
    }

    public Map<String, Object> searchPatientByCode(String patientCode) {
        Patient patient = patientRepository.findByPatientCode(patientCode)
                .orElseThrow(() -> new RuntimeException("No patient found with ID: " + patientCode));

        Map<String, Object> summary = new HashMap<>();
        summary.put("patientId", patient.getId());
        summary.put("patientCode", patient.getPatientCode());
        summary.put("fullName", patient.getUser().getFullName());
        summary.put("gender", patient.getGender());
        summary.put("dateOfBirth", patient.getDateOfBirth() != null ? patient.getDateOfBirth().toString() : null);
        summary.put("bloodGroup", patient.getBloodGroup());
        summary.put("address", patient.getAddress());
        summary.put("emergencyContact", patient.getEmergencyContact());
        summary.put("allergies", patient.getAllergies());
        summary.put("criticalNote", patient.getCriticalNote());
        return summary;
    }

    public Map<String, Object> requestAccess(String doctorEmail, String patientCode, boolean emergency, String reason) {
        Doctor doctor = getDoctorByEmail(doctorEmail);
        Patient patient = patientRepository.findByPatientCode(patientCode)
                .orElseThrow(() -> new RuntimeException("Patient not found"));

        RecordAccess access = recordAccessRepository.findByPatientAndDoctor(patient, doctor)
                .orElse(new RecordAccess());

        access.setPatient(patient);
        access.setDoctor(doctor);
        access.setRequestedAt(LocalDateTime.now());

        if (emergency) {
            if (reason == null || reason.isBlank()) {
                throw new RuntimeException("Emergency reason is mandatory for break-glass access");
            }
            access.setStatus(AccessStatus.EMERGENCY);
        } else {
            access.setStatus(AccessStatus.PENDING);
        }

        recordAccessRepository.save(access);

        auditLogRepository.save(new AuditLog(
                doctorEmail,
                "DOCTOR",
                emergency ? "EMERGENCY_ACCESS_USED" : "RECORD_ACCESS_REQUESTED",
                "Patient: " + patientCode + (emergency ? " | Reason: " + reason : "")
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", emergency ? "Emergency access granted and logged for admin review" : "Access request sent to patient");
        res.put("status", access.getStatus());
        return res;
    }

    public Map<String, Object> getPatientRecords(String doctorEmail, String patientCode) {
        getDoctorByEmail(doctorEmail);
        Patient patient = patientRepository.findByPatientCode(patientCode)
                .orElseThrow(() -> new RuntimeException("Patient not found"));

        List<MedicalRecord> records = medicalRecordRepository.findByPatientOrderByVisitDateDesc(patient);

        Map<String, Object> res = new HashMap<>();
        res.put("patient", patient);
        res.put("accessMode", "DIRECT_DOCTOR_ACCESS");
        res.put("records", records);
        return res;
    }

    public Map<String, Object> updateEmergencyProfile(String doctorEmail, String patientCode, String allergies, String criticalNote) {
        getDoctorByEmail(doctorEmail);
        Patient patient = patientRepository.findByPatientCode(patientCode)
                .orElseThrow(() -> new RuntimeException("Patient not found"));

        if (allergies != null) {
            patient.setAllergies(allergies);
        }
        if (criticalNote != null) {
            patient.setCriticalNote(criticalNote);
        }
        patientRepository.save(patient);

        auditLogRepository.save(new AuditLog(
                doctorEmail,
                "DOCTOR",
                "EMERGENCY_PROFILE_UPDATED",
                "Patient: " + patient.getPatientCode() + " | Updated allergies & critical note"
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("patientCode", patient.getPatientCode());
        res.put("allergies", patient.getAllergies());
        res.put("criticalNote", patient.getCriticalNote());
        return res;
    }

    public MedicalRecord addMedicalRecord(String doctorEmail, MedicalRecordRequest req) {
        Doctor doctor = getDoctorByEmail(doctorEmail);
        Patient patient = patientRepository.findByPatientCode(req.getPatientCode())
                .orElseThrow(() -> new RuntimeException("Patient not found"));
        Patient freshPatient = patientRepository.findById(patient.getId()).orElse(patient);

        MedicalRecord record = new MedicalRecord();
        record.setPatient(freshPatient);
        record.setDoctor(doctor);
        record.setDiagnosis(req.getDiagnosis());
        record.setSymptoms(req.getSymptoms());
        record.setWeightKg(req.getWeightKg());
        record.setPrescription(req.getPrescription());
        record.setAdditionalInstructions(req.getAdditionalInstructions());
        record.setPatientAddressSnapshot(freshPatient.getAddress());
        record.setDoctorHospitalNameSnapshot(doctor.getHospitalName());
        record.setDoctorHospitalAddressSnapshot(doctor.getClinicAddress());
        record.setVisitDate(req.getVisitDate() != null ? req.getVisitDate() : LocalDateTime.now());

        MedicalRecord saved = medicalRecordRepository.save(record);

        auditLogRepository.save(new AuditLog(
                doctorEmail,
                "DOCTOR",
                "MEDICAL_RECORD_ADDED",
                "Patient: " + freshPatient.getPatientCode() + " | Diagnosis: " + req.getDiagnosis()
        ));

        return saved;
    }
}
