package com.example.tts.service;

import com.example.tts.exception.TtsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;

@Service
public class AudioStorageService {
    private final Path audioDir;

    public AudioStorageService(@Value("${tts.audio-dir:audio-cache}") String audioDir) {
        this.audioDir = Paths.get(audioDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.audioDir);
        } catch (IOException e) {
            throw new IllegalStateException("Could not create audio directory", e);
        }
    }

    public String saveAudio(byte[] audioBytes, String extension) {
        String filename = "tts-" + UUID.randomUUID() + "." + extension.toLowerCase();
        try {
            Files.write(audioDir.resolve(filename).normalize(), audioBytes);
            return filename;
        } catch (IOException e) {
            throw new TtsException("Failed to store audio.", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    public byte[] loadAudio(String filename) {
        String cleanName = Paths.get(filename).getFileName().toString();
        Path file = audioDir.resolve(cleanName).normalize();
        if (!Files.exists(file) || !file.startsWith(audioDir)) {
            throw new TtsException("Audio file not found.", HttpStatus.NOT_FOUND);
        }
        try {
            return Files.readAllBytes(file);
        } catch (IOException e) {
            throw new TtsException("Failed to read audio file.", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
