package com.meditrack.controller;

import com.meditrack.dto.AppointmentRequest;
import com.meditrack.entity.AppointmentStatus;
import com.meditrack.service.AppointmentService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
@CrossOrigin(origins = "*")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    @GetMapping("/doctors")
    public ResponseEntity<?> getApprovedDoctors() {
        return ResponseEntity.ok(appointmentService.getApprovedDoctors());
    }

    @PostMapping("/book")
    public ResponseEntity<?> bookAppointment(Authentication auth, @RequestBody AppointmentRequest request) {
        try {
            return ResponseEntity.ok(appointmentService.bookAppointment(auth.getName(), request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/patient")
    public ResponseEntity<?> getPatientAppointments(Authentication auth) {
        try {
            return ResponseEntity.ok(appointmentService.getPatientAppointments(auth.getName()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/doctor")
    public ResponseEntity<?> getDoctorAppointments(Authentication auth) {
        try {
            return ResponseEntity.ok(appointmentService.getDoctorAppointments(auth.getName()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{appointmentId}/status")
    public ResponseEntity<?> updateStatus(Authentication auth,
                                          @PathVariable Long appointmentId,
                                          @RequestParam AppointmentStatus status) {
        try {
            return ResponseEntity.ok(appointmentService.updateAppointmentStatus(auth.getName(), appointmentId, status));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}