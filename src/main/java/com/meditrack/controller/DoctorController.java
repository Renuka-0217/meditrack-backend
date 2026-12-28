package com.meditrack.controller;

import com.meditrack.dto.MedicalRecordRequest;
import com.meditrack.service.DoctorService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/doctor")
@CrossOrigin(origins = "*")
public class DoctorController {

    private final DoctorService doctorService;

    public DoctorController(DoctorService doctorService) {
        this.doctorService = doctorService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard(Authentication auth) {
        try {
            return ResponseEntity.ok(doctorService.getDashboard(auth.getName()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(Authentication auth, @RequestBody Map<String, Object> body) {
        try {
            return ResponseEntity.ok(doctorService.updateDoctorProfile(auth.getName(), body));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/access/{accessId}/approve")
    public ResponseEntity<?> approvePatientRequest(Authentication auth, @PathVariable Long accessId) {
        try {
            return ResponseEntity.ok(doctorService.approvePatientRequest(auth.getName(), accessId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/patients/search")
    public ResponseEntity<?> searchPatient(@RequestParam String patientCode) {
        try {
            return ResponseEntity.ok(doctorService.searchPatientByCode(patientCode));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/access/request")
    public ResponseEntity<?> requestAccess(Authentication auth, @RequestBody Map<String, Object> body) {
        try {
            String patientCode = (String) body.get("patientCode");
            boolean emergency = Boolean.TRUE.equals(body.get("emergency"));
            String reason = (String) body.get("reason");
            return ResponseEntity.ok(doctorService.requestAccess(auth.getName(), patientCode, emergency, reason));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/patients/{patientCode}/records")
    public ResponseEntity<?> getPatientRecords(Authentication auth, @PathVariable String patientCode) {
        try {
            return ResponseEntity.ok(doctorService.getPatientRecords(auth.getName(), patientCode));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/patients/{patientCode}/emergency")
    public ResponseEntity<?> updateEmergencyProfile(Authentication auth,
                                                    @PathVariable String patientCode,
                                                    @RequestBody Map<String, String> body) {
        try {
            String allergies = body.get("allergies");
            String criticalNote = body.get("criticalNote");
            return ResponseEntity.ok(
                    doctorService.updateEmergencyProfile(auth.getName(), patientCode, allergies, criticalNote)
            );
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/records")
    public ResponseEntity<?> addRecord(Authentication auth, @RequestBody MedicalRecordRequest request) {
        try {
            return ResponseEntity.ok(doctorService.addMedicalRecord(auth.getName(), request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
