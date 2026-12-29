package com.example.tts.service;

import com.example.tts.model.Voice;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class VoiceCatalogService {
    private final List<Voice> voices = List.of(
        new Voice("en-US-female-1", "Aria (Female)", "en-US", "English (US)", "Female", "American", "Natural", "21m00Tcm4TlvDq8ikWAM"),
        new Voice("en-US-male-1", "Adam (Male)", "en-US", "English (US)", "Male", "American", "Narration", "pNInz6obpgDQGcFmaJgB"),
        new Voice("hi-IN-female-1", "Ananya (Female)", "hi-IN", "Hindi", "Female", "Indian", "Natural", "hi-IN-Standard-A"),
        new Voice("kn-IN-female-1", "Kavya (Female)", "kn-IN", "Kannada", "Female", "Indian", "Natural", "kn-IN-Standard-A"),
        new Voice("mr-IN-female-1", "Sneha (Female)", "mr-IN", "Marathi", "Female", "Indian", "Natural", "mr-IN-Standard-A"),
        new Voice("fr-FR-female-1", "Camille (Female)", "fr-FR", "French", "Female", "French", "Warm", "fr-FR-Standard-A"),
        new Voice("de-DE-male-1", "Lukas (Male)", "de-DE", "German", "Male", "German", "Professional", "de-DE-Standard-B"),
        new Voice("es-ES-female-1", "Sofia (Female)", "es-ES", "Spanish", "Female", "Spanish", "Expressive", "es-ES-Standard-A")
    );

    public List<Voice> getVoicesByLanguage(String language) {
        if (language == null || language.isBlank()) return voices;
        return voices.stream()
                .filter(v -> v.getLanguage().equalsIgnoreCase(language.trim()))
                .collect(Collectors.toList());
    }

    public boolean isLanguageSupported(String language) {
        return voices.stream().anyMatch(v -> v.getLanguage().equalsIgnoreCase(language.trim()));
    }

    public Optional<Voice> findVoice(String voiceId, String language) {
        return voices.stream()
                .filter(v -> v.getId().equalsIgnoreCase(voiceId.trim())
                        && v.getLanguage().equalsIgnoreCase(language.trim()))
                .findFirst();
    }
}
