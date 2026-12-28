package com.meditrack.service;

import com.meditrack.entity.*;
import com.meditrack.repository.*;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class PatientService {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final RecordAccessRepository recordAccessRepository;
    private final AuditLogRepository auditLogRepository;

    public PatientService(UserRepository userRepository,
                          PatientRepository patientRepository,
                          MedicalRecordRepository medicalRecordRepository,
                          RecordAccessRepository recordAccessRepository,
                          AuditLogRepository auditLogRepository) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.recordAccessRepository = recordAccessRepository;
        this.auditLogRepository = auditLogRepository;
    }

    private Patient getPatientByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return patientRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Patient profile not found"));
    }

    public Map<String, Object> getDashboard(String email) {
        Patient patient = getPatientByEmail(email);
        List<MedicalRecord> records = medicalRecordRepository.findByPatientOrderByVisitDateDesc(patient);
        List<RecordAccess> accessRequests = recordAccessRepository.findByPatientOrderByRequestedAtDesc(patient);

        Map<String, Object> data = new HashMap<>();
        data.put("patient", patient);
        data.put("recordsCount", records.size());
        data.put("records", records);
        data.put("accessRequests", accessRequests);
        return data;
    }

    public Patient updateProfile(String email, Map<String, String> updates) {
        Patient patient = getPatientByEmail(email);
        if (updates == null) {
            return patient;
        }
        if (updates.containsKey("address")) {
            patient.setAddress(updates.get("address"));
        }
        if (updates.containsKey("emergencyContact")) {
            patient.setEmergencyContact(updates.get("emergencyContact"));
        }
        if (updates.containsKey("allergies")) {
            patient.setAllergies(updates.get("allergies"));
        }
        if (updates.containsKey("criticalNote")) {
            patient.setCriticalNote(updates.get("criticalNote"));
        }
        if (updates.containsKey("chronicConditions")) {
            patient.setChronicConditions(updates.get("chronicConditions"));
        }
        if (updates.containsKey("bloodGroup")) {
            patient.setBloodGroup(updates.get("bloodGroup"));
        }
        if (updates.containsKey("gender")) {
            patient.setGender(updates.get("gender"));
        }
        return patientRepository.save(patient);
    }

    public Map<String, Object> respondToAccessRequest(String email, Long requestId, AccessStatus decision) {
        Patient patient = getPatientByEmail(email);
        RecordAccess access = recordAccessRepository.findById(requestId)
                .orElseThrow(() -> new RuntimeException("Access request not found"));

        if (!access.getPatient().getId().equals(patient.getId())) {
            throw new RuntimeException("Unauthorized to update this request");
        }

        access.setStatus(decision);
        recordAccessRepository.save(access);

        auditLogRepository.save(new AuditLog(
                email,
                "PATIENT",
                "ACCESS_" + decision.name(),
                "Doctor: " + access.getDoctor().getUser().getEmail()
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Access status updated to " + decision);
        res.put("requestId", access.getId());
        res.put("status", access.getStatus());
        return res;
    }
}
