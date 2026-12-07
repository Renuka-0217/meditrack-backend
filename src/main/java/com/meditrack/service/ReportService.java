package com.meditrack.service;

import com.meditrack.entity.*;
import com.meditrack.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ReportService {

    @Value("${meditrack.upload.dir:uploads/reports}")
    private String uploadDir;

    private final MedicalReportRepository reportRepository;
    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final RecordAccessRepository recordAccessRepository;
    private final AuditLogRepository auditLogRepository;

    public ReportService(MedicalReportRepository reportRepository,
                         UserRepository userRepository,
                         PatientRepository patientRepository,
                         DoctorRepository doctorRepository,
                         RecordAccessRepository recordAccessRepository,
                         AuditLogRepository auditLogRepository) {
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.recordAccessRepository = recordAccessRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public MedicalReport uploadReport(String uploaderEmail, String patientCode, String title, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new RuntimeException("Please select a valid file to upload");
        }

        User uploader = userRepository.findByEmail(uploaderEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Patient patient;
        if (uploader.getRole() == Role.PATIENT) {
            patient = patientRepository.findByUser(uploader)
                    .orElseThrow(() -> new RuntimeException("Patient profile not found"));
        } else if (uploader.getRole() == Role.DOCTOR) {
            Doctor doctor = doctorRepository.findByUser(uploader)
                    .orElseThrow(() -> new RuntimeException("Doctor profile not found"));
            patient = patientRepository.findByPatientCode(patientCode)
                    .orElseThrow(() -> new RuntimeException("Patient not found"));
            RecordAccess access = recordAccessRepository.findByPatientAndDoctor(patient, doctor)
                    .orElseThrow(() -> new RuntimeException("No record access for this patient"));
            if (access.getStatus() != AccessStatus.GRANTED && access.getStatus() != AccessStatus.EMERGENCY) {
                throw new RuntimeException("Record access is " + access.getStatus());
            }
        } else {
            throw new RuntimeException("Only patients or authorized doctors can upload reports");
        }

        try {
            Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
            Files.createDirectories(uploadPath);

            String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "report.pdf";
            String displayName = (title != null && !title.isBlank()) ? title + "_" + originalName : originalName;
            String storedName = UUID.randomUUID() + "_" + originalName.replaceAll("\\s+", "_");
            Path targetLocation = uploadPath.resolve(storedName);
            Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

            MedicalReport report = new MedicalReport();
            report.setPatient(patient);
            report.setFileName(displayName);
            report.setFilePath(targetLocation.toString());
            report.setUploadedBy(uploader);
            report.setUploadedAt(LocalDateTime.now());

            MedicalReport saved = reportRepository.save(report);

            auditLogRepository.save(new AuditLog(
                    uploaderEmail,
                    uploader.getRole().name(),
                    "REPORT_UPLOADED",
                    "Patient: " + patient.getPatientCode() + " | File: " + displayName
            ));

            return saved;
        } catch (IOException e) {
            throw new RuntimeException("Failed to store report file: " + e.getMessage());
        }
    }

    public List<MedicalReport> getPatientReports(String requesterEmail, String patientCode) {
        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Patient patient;
        if (requester.getRole() == Role.PATIENT) {
            patient = patientRepository.findByUser(requester)
                    .orElseThrow(() -> new RuntimeException("Patient profile not found"));
        } else {
            Doctor doctor = doctorRepository.findByUser(requester)
                    .orElseThrow(() -> new RuntimeException("Doctor profile not found"));
            patient = patientRepository.findByPatientCode(patientCode)
                    .orElseThrow(() -> new RuntimeException("Patient not found"));
            RecordAccess access = recordAccessRepository.findByPatientAndDoctor(patient, doctor)
                    .orElseThrow(() -> new RuntimeException("No record access for this patient"));
            if (access.getStatus() != AccessStatus.GRANTED && access.getStatus() != AccessStatus.EMERGENCY) {
                throw new RuntimeException("Record access is " + access.getStatus());
            }
        }

        return reportRepository.findByPatientOrderByUploadedAtDesc(patient);
    }

    public MedicalReport getReportEntity(Long reportId) {
        return reportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));
    }

    public Resource loadReportAsResource(String requesterEmail, Long reportId) {
        MedicalReport report = getReportEntity(reportId);
        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (requester.getRole() == Role.PATIENT) {
            Patient patient = patientRepository.findByUser(requester)
                    .orElseThrow(() -> new RuntimeException("Patient profile not found"));
            if (!report.getPatient().getId().equals(patient.getId())) {
                throw new RuntimeException("Unauthorized to download this report");
            }
        } else if (requester.getRole() == Role.DOCTOR) {
            Doctor doctor = doctorRepository.findByUser(requester)
                    .orElseThrow(() -> new RuntimeException("Doctor profile not found"));
            RecordAccess access = recordAccessRepository.findByPatientAndDoctor(report.getPatient(), doctor)
                    .orElseThrow(() -> new RuntimeException("Unauthorized to download this report"));
            if (access.getStatus() != AccessStatus.GRANTED && access.getStatus() != AccessStatus.EMERGENCY) {
                throw new RuntimeException("Record access is " + access.getStatus());
            }
        }

        try {
            Path filePath = Paths.get(report.getFilePath()).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            if (resource.exists()) {
                return resource;
            }
            throw new RuntimeException("Report file not found on server");
        } catch (MalformedURLException e) {
            throw new RuntimeException("Invalid file path");
        }
    }
}