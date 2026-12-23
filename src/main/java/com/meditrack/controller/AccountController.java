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

import java.time.LocalDate;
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

    private String asTrimmedString(Object value) {
        if (value == null) return null;
        String s = String.valueOf(value).trim();
        return s.isEmpty() ? "" : s;
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            Authentication authentication,
            @RequestBody Map<String, Object> body
    ) {
        User user = currentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }

        String genderVal = asTrimmedString(body.get("gender"));
        if (genderVal != null && !genderVal.isBlank()) {
            user.setGender(genderVal);
        }

        String dobVal = asTrimmedString(body.get("dateOfBirth"));
        if (dobVal == null || dobVal.isBlank()) {
            dobVal = asTrimmedString(body.get("dob"));
        }
        if (dobVal != null && !dobVal.isBlank()) {
            try {
                user.setDateOfBirth(LocalDate.parse(dobVal.substring(0, 10)));
            } catch (Exception ignored) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Invalid dateOfBirth format. Use YYYY-MM-DD."));
            }
        }

        if (user.getRole() == Role.DOCTOR) {
            // Email, user id, and doctor license number remain locked for doctors
            Doctor doctor = doctorRepository.findByUser(user).orElse(null);
            if (doctor != null) {
                String nextAddress = body.get("clinicAddress") != null
                        ? asTrimmedString(body.get("clinicAddress"))
                        : asTrimmedString(body.get("hospitalAddress"));
                if (nextAddress != null) {
                    doctor.setClinicAddress(nextAddress);
                }
                String hospitalName = asTrimmedString(body.get("hospitalName"));
                if (hospitalName != null && !hospitalName.isBlank()) {
                    doctor.setHospitalName(hospitalName);
                }
                String specialization = asTrimmedString(body.get("specialization"));
                if (specialization != null && !specialization.isBlank()) {
                    doctor.setSpecialization(specialization);
                }
                doctorRepository.save(doctor);
            }
        } else {
            String fullName = asTrimmedString(body.get("fullName"));
            if (fullName != null && !fullName.isBlank()) {
                user.setFullName(fullName);
            }
            String phone = asTrimmedString(body.get("phone"));
            if (phone != null) {
                user.setPhone(phone);
            }
            String nextEmail = asTrimmedString(body.get("email"));
            if (nextEmail != null && !nextEmail.isBlank()) {
                if (!nextEmail.equalsIgnoreCase(user.getEmail()) && userRepository.findByEmail(nextEmail).isPresent()) {
                    return ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(Map.of("error", "Email is already in use by another account."));
                }
                user.setEmail(nextEmail);
            }
        }

        userRepository.save(user);

        return ResponseEntity.ok(Map.of(
                "message", "Profile updated successfully.",
                "id", user.getId(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "phone", user.getPhone() != null ? user.getPhone() : "",
                "gender", user.getGender() != null ? user.getGender() : "",
                "dateOfBirth", user.getDateOfBirth() != null ? user.getDateOfBirth().toString() : "",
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
