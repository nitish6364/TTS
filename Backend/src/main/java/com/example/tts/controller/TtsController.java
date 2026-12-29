package com.example.tts.controller;

import com.example.tts.dto.TtsRequest;
import com.example.tts.dto.TtsResponse;
import com.example.tts.model.Voice;
import com.example.tts.service.AudioStorageService;
import com.example.tts.service.TtsService;
import com.example.tts.service.VoiceCatalogService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
public class TtsController {
    private final TtsService ttsService;
    private final VoiceCatalogService voiceCatalogService;
    private final AudioStorageService audioStorageService;

    public TtsController(TtsService ttsService, VoiceCatalogService voiceCatalogService, AudioStorageService audioStorageService) {
        this.ttsService = ttsService;
        this.voiceCatalogService = voiceCatalogService;
        this.audioStorageService = audioStorageService;
    }

    @PostMapping("/api/tts")
    public ResponseEntity<TtsResponse> generateSpeech(@Valid @RequestBody TtsRequest request) {
        return ResponseEntity.ok(ttsService.generateSpeech(request));
    }

    @GetMapping("/api/voices")
    public ResponseEntity<List<Voice>> getVoices(@RequestParam(required = false) String language) {
        return ResponseEntity.ok(voiceCatalogService.getVoicesByLanguage(language));
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "Text-to-Speech Backend",
                "provider", ttsService.getActiveProvider()
        ));
    }

    @GetMapping("/audio/{filename}")
    public ResponseEntity<byte[]> getAudio(@PathVariable String filename) {
        byte[] bytes = audioStorageService.loadAudio(filename);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/wav"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(bytes);
    }
}