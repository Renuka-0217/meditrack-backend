package com.meditrack.controller;

import com.meditrack.dto.DoctorRegisterRequest;
import com.meditrack.dto.LoginRequest;
import com.meditrack.dto.PatientRegisterRequest;
import com.meditrack.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> registerGeneric(@RequestBody Map<String, Object> payload) {
        try {
            String role = payload.get("role") != null
                    ? String.valueOf(payload.get("role")).trim().toUpperCase()
                    : "PATIENT";

            if ("DOCTOR".equals(role)) {
                DoctorRegisterRequest docReq = new DoctorRegisterRequest();
                docReq.setFullName(getString(payload, "fullName", "name"));
                docReq.setEmail(getString(payload, "email"));
                docReq.setPassword(getString(payload, "password"));
                docReq.setPhone(getString(payload, "phone", "phoneNumber"));
                docReq.setGender(getString(payload, "gender"));
                String dobStr = getString(payload, "dateOfBirth", "dob");
                if (!dobStr.isEmpty()) {
                    try {
                        docReq.setDateOfBirth(LocalDate.parse(dobStr.substring(0, 10)));
                    } catch (Exception ignored) {
                        // Leave null if date format is invalid
                    }
                }
                docReq.setSpecialization(getString(payload, "specialization"));
                docReq.setLicenseNumber(getString(payload, "licenseNumber", "medicalLicenseNumber"));
                docReq.setHospitalName(getString(payload, "hospitalName"));
                String exp = getString(payload, "experienceYears");
                if (!exp.isEmpty()) {
                    docReq.setExperienceYears(Integer.parseInt(exp));
                }
                return ResponseEntity.ok(authService.registerDoctor(docReq));
            } else {
                PatientRegisterRequest patReq = new PatientRegisterRequest();
                patReq.setFullName(getString(payload, "fullName", "name"));
                patReq.setEmail(getString(payload, "email"));
                patReq.setPassword(getString(payload, "password"));
                patReq.setPhone(getString(payload, "phone", "phoneNumber"));
                String dobStr = getString(payload, "dateOfBirth", "dob");
                if (!dobStr.isEmpty()) {
                    try {
                        patReq.setDateOfBirth(LocalDate.parse(dobStr.substring(0, 10)));
                    } catch (Exception ignored) {
                        // Leave null if date format is invalid
                    }
                }
                patReq.setGender(getString(payload, "gender"));
                patReq.setBloodGroup(getString(payload, "bloodGroup"));
                patReq.setAddress(getString(payload, "address"));
                return ResponseEntity.ok(authService.registerPatient(patReq));
            }
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    private String getString(Map<String, Object> map, String... keys) {
        for (String key : keys) {
            Object val = map.get(key);
            if (val != null && !String.valueOf(val).trim().isEmpty()) {
                return String.valueOf(val).trim();
            }
        }
        return "";
    }

    @PostMapping("/register/patient")
    public ResponseEntity<?> registerPatient(@RequestBody PatientRegisterRequest request) {
        try {
            return ResponseEntity.ok(authService.registerPatient(request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/register/doctor")
    public ResponseEntity<?> registerDoctor(@RequestBody DoctorRegisterRequest request) {
        try {
            return ResponseEntity.ok(authService.registerDoctor(request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            return ResponseEntity.ok(authService.login(request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
