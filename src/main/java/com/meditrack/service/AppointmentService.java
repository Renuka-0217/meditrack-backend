package com.meditrack.service;

import com.meditrack.dto.AppointmentRequest;
import com.meditrack.entity.*;
import com.meditrack.repository.*;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AuditLogRepository auditLogRepository;

    public AppointmentService(AppointmentRepository appointmentRepository,
                              UserRepository userRepository,
                              PatientRepository patientRepository,
                              DoctorRepository doctorRepository,
                              AuditLogRepository auditLogRepository) {
        this.appointmentRepository = appointmentRepository;
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public List<Doctor> getApprovedDoctors() {
        return doctorRepository.findAll().stream()
                .filter(doc -> doc.getUser().getStatus() == AccountStatus.APPROVED)
                .collect(Collectors.toList());
    }

    public Appointment bookAppointment(String patientEmail, AppointmentRequest req) {
        User user = userRepository.findByEmail(patientEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Patient patient = patientRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Patient profile not found"));

        Doctor doctor = doctorRepository.findById(req.getDoctorId())
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        if (doctor.getUser().getStatus() != AccountStatus.APPROVED) {
            throw new RuntimeException("Selected doctor is not approved yet");
        }

        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(req.getAppointmentDate());
        appointment.setTimeSlot(req.getTimeSlot());
        appointment.setReason(req.getReason());
        appointment.setStatus(AppointmentStatus.PENDING);

        Appointment saved = appointmentRepository.save(appointment);

        auditLogRepository.save(new AuditLog(
                patientEmail,
                "PATIENT",
                "APPOINTMENT_BOOKED",
                "Doctor: " + doctor.getUser().getFullName() + " on " + req.getAppointmentDate()
        ));

        return saved;
    }

    public List<Appointment> getPatientAppointments(String patientEmail) {
        User user = userRepository.findByEmail(patientEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Patient patient = patientRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Patient profile not found"));
        return appointmentRepository.findByPatientOrderByAppointmentDateDesc(patient);
    }

    public List<Appointment> getDoctorAppointments(String doctorEmail) {
        User user = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Doctor doctor = doctorRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Doctor profile not found"));
        return appointmentRepository.findByDoctorOrderByAppointmentDateDesc(doctor);
    }

    public Map<String, Object> updateAppointmentStatus(String actorEmail, Long appointmentId, AppointmentStatus status) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        boolean isPatientOwner = appointment.getPatient().getUser().getEmail().equals(actorEmail);
        boolean isDoctorOwner = appointment.getDoctor().getUser().getEmail().equals(actorEmail);

        if (!isPatientOwner && !isDoctorOwner) {
            throw new RuntimeException("Unauthorized to update this appointment");
        }

        if (isPatientOwner && status != AppointmentStatus.CANCELLED) {
            throw new RuntimeException("Patients can only cancel appointments");
        }

        appointment.setStatus(status);
        appointmentRepository.save(appointment);

        auditLogRepository.save(new AuditLog(
                actorEmail,
                isDoctorOwner ? "DOCTOR" : "PATIENT",
                "APPOINTMENT_" + status.name(),
                "Appointment ID: " + appointmentId
        ));

        Map<String, Object> res = new HashMap<>();
        res.put("message", "Appointment status updated to " + status);
        res.put("appointmentId", appointment.getId());
        res.put("status", appointment.getStatus());
        return res;
    }
}