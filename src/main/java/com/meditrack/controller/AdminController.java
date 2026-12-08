package com.meditrack.controller;

import com.meditrack.entity.AccountStatus;
import com.meditrack.entity.Role;
import com.meditrack.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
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
            @RequestHeader(value = "X-User-Email", required = false) String adminEmail,
            Authentication authentication) {
        try {
            String resolvedAdminEmail = (adminEmail != null && !adminEmail.isBlank())
                    ? adminEmail
                    : (authentication != null && authentication.getName() != null
                        ? authentication.getName()
                        : "admin@meditrack.com");

            return ResponseEntity.ok(adminService.updateAccountStatus(userId, status, resolvedAdminEmail));
        } catch (Exception e) {
            e.printStackTrace();
            String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            return ResponseEntity.badRequest().body(Map.of("error", msg));
        }
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<?> getAuditLogs() {
        return ResponseEntity.ok(adminService.getAuditLogs());
    }
}