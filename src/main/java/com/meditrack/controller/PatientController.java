package com.meditrack.controller;

import com.meditrack.entity.AccessStatus;
import com.meditrack.service.PatientService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/patient")
@CrossOrigin(origins = "*")
public class PatientController {

    private final PatientService patientService;

    public PatientController(PatientService patientService) {
        this.patientService = patientService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard(Authentication auth) {
        try {
            return ResponseEntity.ok(patientService.getDashboard(auth.getName()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(Authentication auth, @RequestBody Map<String, String> updates) {
        try {
            return ResponseEntity.ok(patientService.updateProfile(auth.getName(), updates));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/access-requests/{requestId}")
    public ResponseEntity<?> respondToAccess(Authentication auth,
                                             @PathVariable Long requestId,
                                             @RequestParam AccessStatus status) {
        try {
            return ResponseEntity.ok(patientService.respondToAccessRequest(auth.getName(), requestId, status));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}