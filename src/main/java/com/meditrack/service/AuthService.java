package com.meditrack.service;

import com.meditrack.dto.DoctorRegisterRequest;
import com.meditrack.dto.LoginRequest;
import com.meditrack.dto.PatientRegisterRequest;
import com.meditrack.entity.*;
import com.meditrack.repository.AuditLogRepository;
import com.meditrack.repository.DoctorRepository;
import com.meditrack.repository.PatientRepository;
import com.meditrack.repository.UserRepository;
import com.meditrack.security.JwtUtil;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository,
                       PatientRepository patientRepository,
                       DoctorRepository doctorRepository,
                       AuditLogRepository auditLogRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @Transactional
    public Map<String, Object> registerPatient(PatientRegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new RuntimeException("Email is already registered");
        }

        User user = new User();
        user.setFullName(req.getFullName());
        user.setEmail(req.getEmail());
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setPhone(req.getPhone());
        user.setGender(req.getGender());
        user.setDateOfBirth(req.getDateOfBirth());
        user.setRole(Role.PATIENT);
        user.setStatus(AccountStatus.PENDING);
        User savedUser = userRepository.save(user);

        String patientCode = "MED-PAT-" + (10000 + savedUser.getId());

        Patient patient = new Patient();
        patient.setUser(savedUser);
        patient.setPatientCode(patientCode);
        patient.setDateOfBirth(req.getDateOfBirth());
        patient.setGender(req.getGender());
        patient.setBloodGroup(req.getBloodGroup());
        patient.setAddress(req.getAddress());
        patient.setEmergencyContact(req.getEmergencyContact());
        patient.setAllergies(req.getAllergies());
        patient.setChronicConditions(req.getChronicConditions());
        patientRepository.save(patient);

        auditLogRepository.save(new AuditLog(
                savedUser.getEmail(),
                "PATIENT",
                "PATIENT_REGISTERED",
                "Assigned ID: " + patientCode
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Patient registered successfully. Wait for admin approval.");
        res.put("patientCode", patientCode);
        res.put("status", savedUser.getStatus());
        return res;
    }

    @Transactional
    public Map<String, Object> registerDoctor(DoctorRegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new RuntimeException("Email is already registered");
        }
        if (doctorRepository.existsByLicenseNumber(req.getLicenseNumber())) {
            throw new RuntimeException("Medical license number already exists");
        }

        User user = new User();
        user.setFullName(req.getFullName());
        user.setEmail(req.getEmail());
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setPhone(req.getPhone());
        user.setGender(req.getGender());
        user.setDateOfBirth(req.getDateOfBirth());
        user.setRole(Role.DOCTOR);
        user.setStatus(AccountStatus.PENDING);
        User savedUser = userRepository.save(user);

        Doctor doctor = new Doctor();
        doctor.setUser(savedUser);
        doctor.setLicenseNumber(req.getLicenseNumber());
        doctor.setSpecialization(req.getSpecialization());
        doctor.setExperienceYears(req.getExperienceYears());
        doctor.setHospitalName(req.getHospitalName());
        doctor.setClinicAddress(req.getClinicAddress());
        doctor.setAvailableDays(req.getAvailableDays());
        doctor.setAvailableTimeSlot(req.getAvailableTimeSlot());
        doctorRepository.save(doctor);

        auditLogRepository.save(new AuditLog(
                savedUser.getEmail(),
                "DOCTOR",
                "DOCTOR_REGISTERED",
                "License: " + req.getLicenseNumber()
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Doctor registered successfully. Wait for admin verification.");
        res.put("status", savedUser.getStatus());
        return res;
    }

    public Map<String, Object> login(LoginRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        if (user.getStatus() == AccountStatus.PENDING) {
            throw new RuntimeException("Account is pending admin approval");
        }
        if (user.getStatus() == AccountStatus.REJECTED) {
            throw new RuntimeException("Account registration was rejected");
        }
        if (user.getStatus() == AccountStatus.SUSPENDED) {
            throw new RuntimeException("Account is suspended. Contact admin.");
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Login successful");
        res.put("token", token);
        res.put("userId", user.getId());
        res.put("fullName", user.getFullName());
        res.put("email", user.getEmail());
        res.put("role", user.getRole());
        if (user.getGender() != null) {
            res.put("gender", user.getGender());
        }
        if (user.getDateOfBirth() != null) {
            res.put("dateOfBirth", user.getDateOfBirth().toString());
        }

        if (user.getRole() == Role.PATIENT) {
            patientRepository.findByUser(user).ifPresent(p -> {
                res.put("patientId", p.getId());
                res.put("patientCode", p.getPatientCode());
                if (!res.containsKey("gender") && p.getGender() != null) {
                    res.put("gender", p.getGender());
                }
                if (!res.containsKey("dateOfBirth") && p.getDateOfBirth() != null) {
                    res.put("dateOfBirth", p.getDateOfBirth().toString());
                }
            });
        } else if (user.getRole() == Role.DOCTOR) {
            doctorRepository.findByUser(user).ifPresent(d -> {
                res.put("doctorId", d.getId());
                res.put("specialization", d.getSpecialization());
            });
        }

        auditLogRepository.save(new AuditLog(
                user.getEmail(),
                user.getRole().name(),
                "USER_LOGIN",
                "Logged in with JWT"
        ));

        return res;
    }
}
