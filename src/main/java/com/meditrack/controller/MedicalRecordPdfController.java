package com.meditrack.controller;

import com.meditrack.entity.MedicalRecord;
import com.meditrack.repository.MedicalRecordRepository;
import com.meditrack.service.MedicalRecordPdfService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/records")
@CrossOrigin(origins = "*")
public class MedicalRecordPdfController {

    private final MedicalRecordPdfService pdfService;
    private final MedicalRecordRepository medicalRecordRepository;

    public MedicalRecordPdfController(
            MedicalRecordPdfService pdfService,
            MedicalRecordRepository medicalRecordRepository
    ) {
        this.pdfService = pdfService;
        this.medicalRecordRepository = medicalRecordRepository;
    }

    @GetMapping("/{recordId}/pdf")
    public ResponseEntity<byte[]> downloadSingleRecordPdf(
            Authentication auth,
            @PathVariable Long recordId
    ) {
        String username = requireAuthenticatedUsername(auth);

        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medical record not found"));

        if (!canAccessRecord(auth, username, record)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not authorized to export this record");
        }

        byte[] pdfBytes = pdfService.generateRecordsPdf(
                "Single Medical Record — ID #" + recordId + " (Exported by " + username + ")",
                List.of(record)
        );

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=meditrack-record-" + recordId + ".pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    @PostMapping("/pdf")
    public ResponseEntity<byte[]> downloadCombinedRecordsPdf(
            Authentication auth,
            @RequestBody List<Long> recordIds
    ) {
        String username = requireAuthenticatedUsername(auth);

        if (recordIds == null || recordIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select at least one record ID");
        }

        List<MedicalRecord> authorizedRecords = medicalRecordRepository.findAllByIdIn(recordIds)
                .stream()
                .filter(rec -> canAccessRecord(auth, username, rec))
                .toList();

        if (authorizedRecords.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No authorized medical records found for export");
        }

        byte[] pdfBytes = pdfService.generateRecordsPdf(
                "Combined Medical Records Export (Exported by " + username + ")",
                authorizedRecords
        );

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=meditrack-records-export.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    private String requireAuthenticatedUsername(Authentication auth) {
        if (auth == null || auth.getName() == null || auth.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return auth.getName();
    }

    private boolean canAccessRecord(Authentication auth, String username, MedicalRecord record) {
        if (record == null) {
            return false;
        }
        // Will be updated with exact Patient / Doctor / Role checks once you share Patient.java and Doctor.java
        return auth.isAuthenticated() && username != null;
    }
}