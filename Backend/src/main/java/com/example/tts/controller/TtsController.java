package com.example.tts.controller;

import com.example.tts.dto.TtsRequest;
import com.example.tts.dto.TtsResponse;
import com.example.tts.model.Voice;
import com.example.tts.service.AudioStorageService;
import com.example.tts.service.DocumentExtractionService;
import com.example.tts.service.TtsService;
import com.example.tts.service.VoiceCatalogService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
public class TtsController {
    private final TtsService ttsService;
    private final VoiceCatalogService voiceCatalogService;
    private final AudioStorageService audioStorageService;
    private final DocumentExtractionService documentExtractionService;

    public TtsController(TtsService ttsService,
                         VoiceCatalogService voiceCatalogService,
                         AudioStorageService audioStorageService,
                         DocumentExtractionService documentExtractionService) {
        this.ttsService = ttsService;
        this.voiceCatalogService = voiceCatalogService;
        this.audioStorageService = audioStorageService;
        this.documentExtractionService = documentExtractionService;
    }

    @PostMapping("/api/tts")
    public ResponseEntity<TtsResponse> generateSpeech(@Valid @RequestBody TtsRequest request) {
        return ResponseEntity.ok(ttsService.generateSpeech(request));
    }

    @PostMapping(value = "/api/documents/extract", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentExtractionService.ExtractionResult> extractDocument(
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(documentExtractionService.extractText(file));
    }

    @GetMapping("/api/voices")
    public ResponseEntity<List<Voice>> getVoices(@RequestParam(required = false) String language) {
        return ResponseEntity.ok(voiceCatalogService.getVoicesByLanguage(language));
    }

    @GetMapping("/api/health")
    public ResponseEntity health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "Text-to-Speech Backend",
                "provider", ttsService.getActiveProvider()
        ));
    }

    @GetMapping("/audio/{filename}")
    public ResponseEntity<byte[]> getAudio(@PathVariable String filename) {
        byte[] bytes = audioStorageService.loadAudio(filename);
        String lower = filename.toLowerCase(Locale.ROOT);
        String mime = lower.endsWith(".wav") ? "audio/wav" : "audio/mpeg";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(mime))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(bytes);
    }
}
