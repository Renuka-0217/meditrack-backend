package com.meditrack.controller;

import com.meditrack.entity.Doctor;
import com.meditrack.entity.Role;
import com.meditrack.entity.User;
import com.meditrack.repository.DoctorRepository;
import com.meditrack.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final UserRepository userRepository;
    private final DoctorRepository doctorRepository;
    private final PasswordEncoder passwordEncoder;

    public AccountController(
            UserRepository userRepository,
            DoctorRepository doctorRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.doctorRepository = doctorRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private User currentUser(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return null;
        }
        return userRepository.findByEmail(authentication.getName()).orElse(null);
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            Authentication authentication,
            @RequestBody Map<String, String> body
    ) {
        User user = currentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }

        if (user.getRole() == Role.DOCTOR) {
            // Email, user id, and doctor license number remain locked for doctors
            Doctor doctor = doctorRepository.findByUser(user).orElse(null);
            if (doctor != null) {
                String nextAddress = body.get("clinicAddress") != null
                        ? body.get("clinicAddress")
                        : body.get("hospitalAddress");
                if (nextAddress != null) {
                    doctor.setClinicAddress(nextAddress.trim());
                }
                if (body.get("hospitalName") != null && !body.get("hospitalName").isBlank()) {
                    doctor.setHospitalName(body.get("hospitalName").trim());
                }
                if (body.get("specialization") != null && !body.get("specialization").isBlank()) {
                    doctor.setSpecialization(body.get("specialization").trim());
                }
                doctorRepository.save(doctor);
            }
        } else {
            if (body.get("fullName") != null && !body.get("fullName").isBlank()) {
                user.setFullName(body.get("fullName").trim());
            }
            if (body.get("phone") != null) {
                user.setPhone(body.get("phone").trim());
            }
            if (body.get("email") != null && !body.get("email").isBlank()) {
                String nextEmail = body.get("email").trim();
                if (!nextEmail.equalsIgnoreCase(user.getEmail()) && userRepository.findByEmail(nextEmail).isPresent()) {
                    return ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(Map.of("error", "Email is already in use by another account."));
                }
                user.setEmail(nextEmail);
            }
            userRepository.save(user);
        }

        return ResponseEntity.ok(Map.of(
                "message", "Profile updated successfully.",
                "id", user.getId(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "phone", user.getPhone() != null ? user.getPhone() : "",
                "role", user.getRole().name()
        ));
    }

    @PutMapping("/change-password")
    public ResponseEntity<?> changePassword(
            Authentication authentication,
            @RequestBody Map<String, String> body
    ) {
        User user = currentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }

        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");

        if (currentPassword == null || currentPassword.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Current password is required."));
        }
        if (newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "New password must be at least 6 characters."));
        }
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Current password is incorrect."));
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        return ResponseEntity.ok(Map.of("message", "Password verified and updated successfully."));
    }
}