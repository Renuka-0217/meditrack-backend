package com.meditrack.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = "*")
public class AiHealthAssistantController {

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    public static class ChatReply {
        private String reply;

        public ChatReply() {
        }

        public ChatReply(String reply) {
            this.reply = reply;
        }

        public String getReply() {
            return reply;
        }

        public void setReply(String reply) {
            this.reply = reply;
        }
    }

    @PostMapping("/chat")
    public ChatReply chatWithAssistant(
            Authentication auth,
            @RequestBody Map<String, Object> payload
    ) {
        if (auth == null || auth.getName() == null || auth.getName().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        String message = "";
        String context = "";
        if (payload != null) {
            if (payload.get("message") != null) {
                message = String.valueOf(payload.get("message")).trim();
            }
            if (payload.get("context") != null) {
                context = String.valueOf(payload.get("context")).trim();
            }
        }

        if (message.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty");
        }

        if (geminiApiKey != null && !geminiApiKey.trim().isEmpty()) {
            try {
                String liveReply = callGeminiApi(message, context);
                if (liveReply != null && !liveReply.trim().isEmpty()) {
                    return new ChatReply(liveReply);
                }
            } catch (Exception ignored) {
                // Fall back cleanly to built-in assistant if offline or API key is unset/limited
            }
        }

        return new ChatReply(buildSmartClinicalFallback(message, context));
    }

    private String callGeminiApi(String userMessage, String recordContext) throws Exception {
        String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key="
                + geminiApiKey.trim();

        String systemPrompt = "You are MediTrack AI Health Assistant. Explain medical terms, prescriptions, "
                + "and visit summaries in simple, reassuring language. Never diagnose definitively or replace "
                + "a licensed doctor; advise consulting a physician for urgent symptoms.\n\n"
                + (recordContext.isEmpty() ? "" : "Patient Record Context:\n" + recordContext + "\n\n")
                + "User Question: " + userMessage;

        String jsonBody = "{\"contents\":[{\"parts\":[{\"text\":\""
                + escapeJson(systemPrompt)
                + "\"}]}]}";

        URL url = URI.create(endpoint).toURL();
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(12000);
        conn.setDoOutput(true);

        try (OutputStream os = conn.getOutputStream()) {
            os.write(jsonBody.getBytes(StandardCharsets.UTF_8));
        }

        int code = conn.getResponseCode();
        InputStream stream = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
        if (stream == null) {
            conn.disconnect();
            return null;
        }

        StringBuilder responseText = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                responseText.append(line).append('\n');
            }
        }
        conn.disconnect();

        if (code < 200 || code >= 300) {
            return null;
        }

        return extractTextFromGeminiJson(responseText.toString());
    }

    private String escapeJson(String text) {
        if (text == null) {
            return "";
        }
        return text
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "");
    }

    private String extractTextFromGeminiJson(String json) {
        if (json == null || json.isEmpty()) {
            return null;
        }
        String marker = "\"text\":";
        int idx = json.indexOf(marker);
        if (idx == -1) {
            return null;
        }
        int startQuote = json.indexOf('"', idx + marker.length());
        if (startQuote == -1) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        boolean escaped = false;
        for (int i = startQuote + 1; i < json.length(); i++) {
            char c = json.charAt(i);
            if (escaped) {
                if (c == 'n') sb.append('\n');
                else if (c == 't') sb.append('\t');
                else sb.append(c);
                escaped = false;
            } else if (c == '\\') {
                escaped = true;
            } else if (c == '"') {
                break;
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private String buildSmartClinicalFallback(String message, String context) {
        String lower = message.toLowerCase(Locale.ROOT);

        if (lower.contains("question") || lower.contains("next visit") || lower.contains("prepare") || lower.contains("ask my doctor")) {
            if (context.isEmpty()) {
                return "Before your next doctor consultation, consider asking:\n"
                        + "1. What is the most likely cause of my symptoms?\n"
                        + "2. Are any blood tests or scans needed?\n"
                        + "3. How should I take my prescribed medicines and what side effects should I watch for?";
            }
            return "Based on your loaded medical chart, here are helpful questions for your next doctor visit:\n\n"
                    + "1. Should I continue or adjust the prescriptions noted in my recent visits?\n"
                    + "2. Which warning symptoms mean I should schedule an earlier follow-up?\n"
                    + "3. Are any follow-up tests needed based on my past diagnoses?\n\n"
                    + "Your Current Chart Summary:\n" + context;
        }

        if (lower.contains("prescription")
                || lower.contains("medicine")
                || lower.contains("medication")
                || lower.contains("dose")
                || lower.contains("rx")) {
            return "Always follow your physician's dosage instructions and timing (before or after meals). "
                    + (context.isEmpty()
                        ? "Once a doctor logs a prescription in your chart, ask me again to review it."
                        : "\n\nHere are the notes and prescriptions currently on your chart:\n" + context + "\n\n")
                    + "Book a follow-up with your prescribing doctor if you experience side effects or miss a dose.";
        }

        if (lower.contains("summarize")
                || lower.contains("summary")
                || lower.contains("history")
                || lower.contains("record")
                || lower.contains("past")
                || lower.contains("visit")
                || lower.contains("previous")
                || lower.contains("last")
                || lower.contains("diagnosis")
                || lower.contains("checkup")
                || lower.contains("doctor")
                || lower.contains("chart")) {
            if (context.isEmpty()) {
                return "You don't have any medical records loaded in your timeline yet. Once a doctor adds a visit note or prescription, ask me again and I'll summarize your diagnoses and medications clearly.";
            }
            return "Here is a summary of your past visits and clinical notes from MediTrack:\n\n"
                    + context
                    + "\n\nTip: You can export these records anytime using 'Download PDF' or compare two visits side-by-side.";
        }

        if (lower.contains("symptom")
                || lower.contains("fever")
                || lower.contains("pain")
                || lower.contains("headache")
                || lower.contains("cough")
                || lower.contains("weakness")) {
            return "Track when the symptoms started, how severe they are, and any triggers or temperature readings so you can share them during your OPD visit. "
                    + "Seek immediate in-person medical care if you experience chest pain, trouble breathing, high persistent fever, or sudden severe weakness.";
        }

        if (!context.isEmpty()) {
            return "Here is what I found in your MediTrack health record:\n\n"
                    + context
                    + "\n\nYou can also ask me to explain your prescriptions or prepare questions for your next doctor visit.";
        }

        return "I'm your MediTrack AI Health Assistant. I can help you:\n"
                + "• Summarize your past visits, diagnoses, and prescriptions\n"
                + "• Explain medical terms from your visit notes\n"
                + "• Prepare questions before your next doctor consultation\n\n"
                + "Try asking: \"Tell me my past visits\" or \"Explain my prescriptions\".";
    }
}