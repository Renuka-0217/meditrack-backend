package com.meditrack.controller;

import com.meditrack.entity.MedicalReport;
import com.meditrack.service.ReportService;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/reports")
@CrossOrigin(origins = "*")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @PostMapping("/upload")
    public ResponseEntity<?> uploadReport(Authentication auth,
                                          @RequestParam(required = false) String patientCode,
                                          @RequestParam(required = false) String title,
                                          @RequestParam("file") MultipartFile file) {
        try {
            return ResponseEntity.ok(reportService.uploadReport(auth.getName(), patientCode, title, file));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> listReports(Authentication auth,
                                         @RequestParam(required = false) String patientCode) {
        try {
            return ResponseEntity.ok(reportService.getPatientReports(auth.getName(), patientCode));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/download/{reportId}")
    public ResponseEntity<?> downloadReport(Authentication auth, @PathVariable Long reportId) {
        try {
            MedicalReport report = reportService.getReportEntity(reportId);
            Resource resource = reportService.loadReportAsResource(auth.getName(), reportId);
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_OCTET_STREAM)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + report.getFileName() + "\"")
                    .body(resource);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}