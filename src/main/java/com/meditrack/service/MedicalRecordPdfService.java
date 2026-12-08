package com.meditrack.service;

import com.meditrack.entity.MedicalRecord;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
public class MedicalRecordPdfService {

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");

    public byte[] generateRecordsPdf(String titleText, List<MedicalRecord> records) {
        List<String> lines = new ArrayList<>();
        lines.add("MediTrack - Medical Record Export");
        lines.add(sanitizePdfText(titleText));
        lines.add("------------------------------------------------------------");

        if (records == null || records.isEmpty()) {
            lines.add("No medical records available for export.");
        } else {
            for (MedicalRecord rec : records) {
                String dateStr = rec.getVisitDate() != null
                        ? rec.getVisitDate().format(DATE_FORMAT)
                        : "Date not recorded";
                lines.add("Record #" + rec.getId() + " | " + dateStr);
                lines.add("  Diagnosis: " + safeText(rec.getDiagnosis()));
                lines.add("  Symptoms: " + safeText(rec.getSymptoms()));
                lines.add("  Prescription: " + safeText(rec.getPrescription()));
                lines.add("  Clinical Notes: " + safeText(rec.getClinicalNotes()));
                lines.add("------------------------------------------------------------");
            }
        }

        return buildSimplePdf(lines);
    }

    private byte[] buildSimplePdf(List<String> lines) {
        StringBuilder streamContent = new StringBuilder();
        streamContent.append("BT\n/F1 11 Tf\n50 760 Td\n15 TL\n");
        for (int i = 0; i < lines.size(); i++) {
            String escaped = escapePdfLiteral(lines.get(i));
            if (i == 0) {
                streamContent.append("(").append(escaped).append(") Tj\n");
            } else {
                streamContent.append("T* (").append(escaped).append(") Tj\n");
            }
        }
        streamContent.append("ET\n");

        byte[] streamBytes = streamContent.toString().getBytes(StandardCharsets.ISO_8859_1);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        List<Integer> offsets = new ArrayList<>();

        writeAscii(out, "%PDF-1.4\n");

        offsets.add(out.size());
        writeAscii(out, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

        offsets.add(out.size());
        writeAscii(out, "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

        offsets.add(out.size());
        writeAscii(out, "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n");

        offsets.add(out.size());
        writeAscii(out, "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");

        offsets.add(out.size());
        writeAscii(out, "5 0 obj\n<< /Length " + streamBytes.length + " >>\nstream\n");
        out.write(streamBytes, 0, streamBytes.length);
        writeAscii(out, "\nendstream\nendobj\n");

        int xrefStart = out.size();
        writeAscii(out, "xref\n0 " + (offsets.size() + 1) + "\n");
        writeAscii(out, "0000000000 65535 f \n");
        for (int offset : offsets) {
            writeAscii(out, String.format("%010d 00000 n \n", offset));
        }

        writeAscii(out, "trailer\n<< /Size " + (offsets.size() + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefStart + "\n%%EOF\n");
        return out.toByteArray();
    }

    private void writeAscii(ByteArrayOutputStream out, String text) {
        byte[] bytes = text.getBytes(StandardCharsets.US_ASCII);
        out.write(bytes, 0, bytes.length);
    }

    private String escapePdfLiteral(String input) {
        return sanitizePdfText(input)
                .replace("\\", "\\\\")
                .replace("(", "\\(")
                .replace(")", "\\)");
    }

    private String sanitizePdfText(String input) {
        if (input == null) return "";
        return input.replaceAll("[^\\x20-\\x7E]", " ");
    }

    private String safeText(String input) {
        return (input == null || input.isBlank()) ? "Not specified" : sanitizePdfText(input.trim());
    }
}