package com.example.tts.service;

import com.example.tts.dto.TtsRequest;
import com.example.tts.dto.TtsResponse;
import com.example.tts.exception.TtsException;
import com.example.tts.model.Voice;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class TtsService {
    private static final HttpClient HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    // Minimal silent/valid MP3 frame header fallback for offline/quota-free UI testing only
    private static final byte[] MOCK_MP3_BYTES = new byte[]{
            (byte) 0xFF, (byte) 0xFB, (byte) 0x90, 0x00
    };

    @Value("${tts.provider:elevenlabs}")
    private String provider;

    @Value("${tts.fallback-to-mock:false}")
    private boolean fallbackToMock;

    @Value("${tts.api-key:}")
    private String apiKey;

    @Value("${tts.max-text-length:5000}")
    private int maxTextLength;

    @Value("${tts.elevenlabs.model-id:eleven_multilingual_v2}")
    private String elevenLabsModelId;

    private final VoiceCatalogService voiceCatalogService;
    private final AudioStorageService audioStorageService;
    private final LanguageDetectionService languageDetectionService;
    private final ObjectMapper objectMapper;

    public TtsService(VoiceCatalogService voiceCatalogService,
                      AudioStorageService audioStorageService,
                      LanguageDetectionService languageDetectionService,
                      ObjectMapper objectMapper) {
        this.voiceCatalogService = voiceCatalogService;
        this.audioStorageService = audioStorageService;
        this.languageDetectionService = languageDetectionService;
        this.objectMapper = objectMapper;
    }

    public String getActiveProvider() {
        return provider;
    }

    public TtsResponse generateSpeech(TtsRequest request) {
        if (request == null) {
            throw new TtsException("Request cannot be null.", HttpStatus.BAD_REQUEST);
        }

        String rawText = request.getText() == null ? "" : request.getText().trim();
        String text = Normalizer.normalize(rawText, Normalizer.Form.NFC);
        if (text.isEmpty()) {
            throw new TtsException("Text cannot be empty.", HttpStatus.BAD_REQUEST);
        }
        if (text.length() > maxTextLength) {
            throw new TtsException("Text exceeds max length of " + maxTextLength, HttpStatus.BAD_REQUEST);
        }

        String requestedLanguage = request.getLanguage();
        String resolvedLanguage = (requestedLanguage == null
                || requestedLanguage.isBlank()
                || "auto".equalsIgnoreCase(requestedLanguage.trim()))
                ? languageDetectionService.detectLanguage(text)
                : requestedLanguage.trim();

        if (!voiceCatalogService.isLanguageSupported(resolvedLanguage)) {
            throw new TtsException("Unsupported language: " + resolvedLanguage, HttpStatus.BAD_REQUEST);
        }

        Voice voice = voiceCatalogService.findVoice(request.getVoice(), resolvedLanguage)
                .or(() -> voiceCatalogService.findDefaultVoiceForLanguage(resolvedLanguage))
                .orElseThrow(() -> new TtsException("Invalid voice for selected language.", HttpStatus.BAD_REQUEST));

        String activeProvider = provider == null ? "elevenlabs" : provider.trim().toLowerCase();
        byte[] mp3Bytes;
        String usedProvider = activeProvider;

        if ("mock".equals(activeProvider)) {
            mp3Bytes = MOCK_MP3_BYTES;
        } else {
            try {
                mp3Bytes = synthesizeElevenLabs(text, voice);
                usedProvider = "elevenlabs";
            } catch (TtsException ex) {
                if (fallbackToMock && ex.getStatus() == HttpStatus.PAYMENT_REQUIRED) {
                    mp3Bytes = MOCK_MP3_BYTES;
                    usedProvider = "mock";
                } else {
                    throw ex;
                }
            }
        }

        String filename = audioStorageService.saveAudio(mp3Bytes, "mp3");
        return new TtsResponse(
                true,
                "/audio/" + filename,
                "mp3",
                voice.getId(),
                voice.getLanguage(),
                usedProvider
        );
    }

    private byte[] synthesizeElevenLabs(String text, Voice voice) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new TtsException(
                    "TTS_API_KEY is required for ElevenLabs.",
                    HttpStatus.BAD_REQUEST
            );
        }

        try {
            Map<String, Object> bodyMap = new LinkedHashMap<>();
            bodyMap.put("text", text);
            bodyMap.put("model_id", elevenLabsModelId);
            String payload = objectMapper.writeValueAsString(bodyMap);

            String voiceId = elevenLabsVoiceIdFor(voice);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.elevenlabs.io/v1/text-to-speech/" + voiceId))
                    .timeout(Duration.ofSeconds(60))
                    .header("xi-api-key", apiKey.trim())
                    .header("Accept", "audio/mpeg")
                    .header("Content-Type", "application/json; charset=utf-8")
                    .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<byte[]> response = HTTP_CLIENT.send(
                    request, HttpResponse.BodyHandlers.ofByteArray()
            );

            if (response.statusCode() >= 400) {
                String errBody = response.body() == null
                        ? ""
                        : new String(response.body(), StandardCharsets.UTF_8);
                ParsedElevenLabsError parsed = parseError(errBody);

                HttpStatus status = "quota_exceeded".equalsIgnoreCase(parsed.code())
                        ? HttpStatus.PAYMENT_REQUIRED
                        : HttpStatus.BAD_GATEWAY;

                throw new TtsException(
                        "ElevenLabs quota/API error (" + parsed.code() + "): " + parsed.message(),
                        status
                );
            }

            if (response.body() == null || response.body().length == 0) {
                throw new TtsException("ElevenLabs returned empty audio.", HttpStatus.BAD_GATEWAY);
            }

            return response.body();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new TtsException("Speech generation was interrupted.", HttpStatus.BAD_GATEWAY);
        } catch (IOException e) {
            throw new TtsException("Failed to call ElevenLabs: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
        }
    }

    private ParsedElevenLabsError parseError(String errBody) {
        if (errBody == null || errBody.isBlank()) {
            return new ParsedElevenLabsError("unknown", "Empty error response");
        }
        try {
            JsonNode root = objectMapper.readTree(errBody);
            JsonNode detail = root.path("detail");
            String code = detail.path("code").asText(root.path("code").asText("unknown"));
            String message = detail.path("message").asText(errBody);
            return new ParsedElevenLabsError(code, message);
        } catch (Exception ignored) {
            String code = errBody.contains("quota_exceeded") ? "quota_exceeded" : "unknown";
            return new ParsedElevenLabsError(code, errBody);
        }
    }

    private record ParsedElevenLabsError(String code, String message) {}

    private String elevenLabsVoiceIdFor(Voice voice) {
        String id = voice.getId() == null ? "" : voice.getId().toLowerCase();
        return switch (id) {
            case "en-us-female-1" -> "hpp4J3VqNfWAUOO0d1Us"; // Bella
            case "en-us-female-2" -> "EXAVITQu4vr4xnSDxMaL"; // Sarah
            case "en-us-male-1"   -> "CwhRBWXzGAHq8TQ4Fs17"; // Roger
            case "en-us-male-2"   -> "IKne3meq5aSn9XLyUdCD"; // Charlie
            default -> "female".equalsIgnoreCase(voice.getGender())
                    ? "hpp4J3VqNfWAUOO0d1Us"
                    : "CwhRBWXzGAHq8TQ4Fs17";
        };
    }
}