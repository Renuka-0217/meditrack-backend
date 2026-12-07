package com.meditrack.controller;

import com.meditrack.entity.AccountStatus;
import com.meditrack.entity.Role;
import com.meditrack.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "*")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/stats")
    public ResponseEntity<?> getStats() {
        return ResponseEntity.ok(adminService.getDashboardStats());
    }

    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers() {
        return ResponseEntity.ok(adminService.getAllUsers());
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingUsers(@RequestParam(required = false) Role role) {
        return ResponseEntity.ok(adminService.getPendingUsers(role));
    }

    @PutMapping("/users/{userId}/status")
    public ResponseEntity<?> updateUserStatus(
            @PathVariable Long userId,
            @RequestParam AccountStatus status,
            @RequestHeader(value = "X-User-Email", required = false) String adminEmail) {
        try {
            return ResponseEntity.ok(adminService.updateAccountStatus(userId, status, adminEmail));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<?> getAuditLogs() {
        return ResponseEntity.ok(adminService.getAuditLogs());
    }
}