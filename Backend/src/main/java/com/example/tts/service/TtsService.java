package com.example.tts.service;

import com.example.tts.dto.TtsRequest;
import com.example.tts.dto.TtsResponse;
import com.example.tts.exception.TtsException;
import com.example.tts.model.Voice;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@Service
public class TtsService {
    private static final HttpClient HTTP_CLIENT = HttpClient.newHttpClient();

    @Value("${tts.provider:mock}")
    private String provider;

    @Value("${tts.api-key:}")
    private String apiKey;

    @Value("${tts.max-text-length:5000}")
    private int maxTextLength;

    private final VoiceCatalogService voiceCatalogService;
    private final AudioStorageService audioStorageService;
    private final ObjectMapper objectMapper;

    public TtsService(VoiceCatalogService voiceCatalogService,
                      AudioStorageService audioStorageService,
                      ObjectMapper objectMapper) {
        this.voiceCatalogService = voiceCatalogService;
        this.audioStorageService = audioStorageService;
        this.objectMapper = objectMapper;
    }

    public String getActiveProvider() { return provider; }

    public TtsResponse generateSpeech(TtsRequest request) {
        String text = request.getText() == null ? "" : request.getText().trim();
        if (text.isEmpty()) {
            throw new TtsException("Text cannot be empty.", HttpStatus.BAD_REQUEST);
        }
        if (text.length() > maxTextLength) {
            throw new TtsException("Text exceeds max length of " + maxTextLength, HttpStatus.BAD_REQUEST);
        }
        if (!voiceCatalogService.isLanguageSupported(request.getLanguage())) {
            throw new TtsException("Unsupported language: " + request.getLanguage(), HttpStatus.BAD_REQUEST);
        }
        Voice voice = voiceCatalogService.findVoice(request.getVoice(), request.getLanguage())
                .orElseThrow(() -> new TtsException("Invalid voice for selected language.", HttpStatus.BAD_REQUEST));

        String format = "elevenlabs".equalsIgnoreCase(provider) ? "mp3" : "wav";
        byte[] audioBytes = synthesizeAudio(text, voice);
        String filename = audioStorageService.saveAudio(audioBytes, format);
        return new TtsResponse(true, "/audio/" + filename, format, voice.getId(), voice.getLanguage(), provider);
    }

    private byte[] synthesizeAudio(String text, Voice voice) {
        if ("mock".equalsIgnoreCase(provider)) {
            return generateDemoWav(text);
        }
        if ("openai".equalsIgnoreCase(provider)) {
            requireApiKey("openai");
            return callOpenAiSpeech(text, voice);
        }
        if ("elevenlabs".equalsIgnoreCase(provider)) {
            requireApiKey("elevenlabs");
            return callElevenLabsSpeech(text, voice);
        }
        throw new TtsException("Unsupported TTS provider: " + provider, HttpStatus.BAD_REQUEST);
    }

    private void requireApiKey(String providerName) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new TtsException("TTS_API_KEY is required for " + providerName + " provider.", HttpStatus.BAD_REQUEST);
        }
    }

    private byte[] callElevenLabsSpeech(String text, Voice voice) {
        try {
            String payload = objectMapper.writeValueAsString(Map.of(
                    "text", text,
                    "model_id", "eleven_multilingual_v2"
            ));

            String voiceId = elevenLabsVoiceIdFor(voice);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.elevenlabs.io/v1/text-to-speech/" + voiceId))
                    .header("xi-api-key", apiKey)
                    .header("Accept", "audio/mpeg")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<byte[]> response = HTTP_CLIENT.send(
                    request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() >= 400) {
                String errBody = new String(response.body(), StandardCharsets.UTF_8);
                throw new TtsException(
                        "ElevenLabs error: HTTP " + response.statusCode() + " - " + errBody,
                        HttpStatus.BAD_GATEWAY);
            }
            return response.body();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new TtsException("Speech generation was interrupted.", HttpStatus.BAD_GATEWAY);
        } catch (IOException e) {
            throw new TtsException("Failed to generate speech: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
        }
    }

    private byte[] callOpenAiSpeech(String text, Voice voice) {
        try {
            String payload = objectMapper.writeValueAsString(Map.of(
                    "model", "gpt-4o-mini-tts",
                    "input", text,
                    "voice", openAiVoiceFor(voice),
                    "response_format", "wav"
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.openai.com/v1/audio/speech"))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<byte[]> response = HTTP_CLIENT.send(
                    request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() >= 400) {
                throw new TtsException(
                        "TTS provider error: HTTP " + response.statusCode(),
                        HttpStatus.BAD_GATEWAY);
            }
            return response.body();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new TtsException("Speech generation was interrupted.", HttpStatus.BAD_GATEWAY);
        } catch (IOException e) {
            throw new TtsException("Failed to generate speech: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
        }
    }

    private String openAiVoiceFor(Voice voice) {
        if ("female".equalsIgnoreCase(voice.getGender())) {
            return "coral";
        }
        if ("male".equalsIgnoreCase(voice.getGender())) {
            return "onyx";
        }
        return "alloy";
    }

    private String elevenLabsVoiceIdFor(Voice voice) {
        if ("female".equalsIgnoreCase(voice.getGender())) {
            return "hpp4J3VqNfWAUOO0d1Us";
        }
        if ("male".equalsIgnoreCase(voice.getGender())) {
            return "CwhRBWXzGAHq8TQ4Fs17";
        }
        return "hpp4J3VqNfWAUOO0d1Us";
    }

    private byte[] generateDemoWav(String text) {
        int sampleRate = 22050;
        double duration = Math.min(3.5, Math.max(1.2, text.length() * 0.04));
        int numSamples = (int) (sampleRate * duration);
        int dataSize = numSamples * 2;
        ByteBuffer buf = ByteBuffer.allocate(44 + dataSize).order(ByteOrder.LITTLE_ENDIAN);
        buf.put("RIFF".getBytes()).putInt(36 + dataSize).put("WAVE".getBytes());
        buf.put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
           .putInt(sampleRate).putInt(sampleRate * 2).putShort((short) 2).putShort((short) 16);
        buf.put("data".getBytes()).putInt(dataSize);
        for (int i = 0; i < numSamples; i++) {
            double t = (double) i / sampleRate;
            double env = Math.sin(Math.PI * i / numSamples);
            double freq = 330.0 + 110.0 * Math.sin(2.0 * Math.PI * 1.5 * t);
            buf.putShort((short) (env * 0.25 * Short.MAX_VALUE * Math.sin(2.0 * Math.PI * freq * t)));
        }
        return buf.array();
    }
}