package com.meditrack.service;

import com.meditrack.entity.AccountStatus;
import com.meditrack.entity.AuditLog;
import com.meditrack.entity.Role;
import com.meditrack.entity.User;
import com.meditrack.repository.AuditLogRepository;
import com.meditrack.repository.DoctorRepository;
import com.meditrack.repository.PatientRepository;
import com.meditrack.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AuditLogRepository auditLogRepository;

    public AdminService(UserRepository userRepository,
                        PatientRepository patientRepository,
                        DoctorRepository doctorRepository,
                        AuditLogRepository auditLogRepository) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public List<User> getPendingUsers(Role role) {
        if (role != null) {
            return userRepository.findByRoleAndStatus(role, AccountStatus.PENDING);
        }
        return userRepository.findByStatus(AccountStatus.PENDING);
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public Map<String, Object> updateAccountStatus(Long userId, AccountStatus newStatus, String adminEmail) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.getRole() == Role.ADMIN) {
            throw new RuntimeException("Cannot modify admin account status");
        }

        user.setStatus(newStatus);
        userRepository.save(user);

        auditLogRepository.save(new AuditLog(
                adminEmail != null ? adminEmail : "admin@meditrack.com",
                "ADMIN",
                "STATUS_CHANGED_" + newStatus.name(),
                "Target user: " + user.getEmail() + " (" + user.getRole() + ")"
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "User status updated to " + newStatus);
        res.put("userId", user.getId());
        res.put("email", user.getEmail());
        res.put("status", user.getStatus());
        return res;
    }

    public Map<String, Object> getDashboardStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("totalPatients", patientRepository.count());
        stats.put("totalDoctors", doctorRepository.count());
        stats.put("pendingApprovals", userRepository.findByStatus(AccountStatus.PENDING).size());
        return stats;
    }

    public List<AuditLog> getAuditLogs() {
        return auditLogRepository.findAllByOrderByTimestampDesc();
    }
}