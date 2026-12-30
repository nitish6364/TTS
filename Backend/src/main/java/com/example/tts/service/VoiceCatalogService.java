package com.example.tts.service;

import com.example.tts.model.Voice;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class VoiceCatalogService {
    private final List<Voice> voices = List.of(

        //English (US) Voices

        //  new Voice("en-US-female-1", "Bella (Female)", "en-US",
        //     "English (US)", "Female", "American", "Professional",
        //     "hpp4J3VqNfWAUOO0d1Us"),
        // new Voice("en-US-female-2", "Sarah (Female)", "en-US",
        //     "English (US)", "Female", "American", "Confident",
        //     "EXAVITQu4vr4xnSDxMaL"),

        // new Voice("en-US-male-1", "Roger (Male)", "en-US",
        //     "English (US)", "Male", "American", "Casual",
        //     "CwhRBWXzGAHq8TQ4Fs17"),

        // new Voice("en-US-male-2", "Charlie (Male)", "en-US",
        //     "English (US)", "Male", "Australian", "Energetic",
        //     "IKne3meq5aSn9XLyUdCD"),

        // Hindi Voices
        // new Voice("hi-IN-female-1", "Hindi Female", "hi-IN",
        //     "Hindi", "Female", "Indian", "Natural",
        //     "XcWoPxj7pwnIgM3dQnWv"),

        // new Voice("hi-IN-male-1", "Hindi Male", "hi-IN",
        //     "Hindi", "Male", "Indian", "Natural",
        //     "7qBNUtXRGP0jPi0H4r8k"),

        // Kannada Voices
        // new Voice("kn-IN-female-1", "Kannada Female", "kn-IN",
        //     "Kannada", "Female", "Indian", "Natural",
        //     "CxwzWSKWeWomdpIJDaJY"),

        // new Voice("kn-IN-male-1", "Kannada Male", "kn-IN",
        //     "Kannada", "Male", "Indian", "Natural",
        //     "GZ06CDMlnfEWHVD8qkrc"),

        // // Marathi Voices
        // new Voice("mr-IN-female-1", "Marathi Female", "mr-IN",
        //     "Marathi", "Female", "Indian", "Natural",
        //     "vHO4BTO5f9fzbiKoMFtM"),

        // new Voice("mr-IN-male-1", "Marathi Male", "mr-IN",
        //     "Marathi", "Male", "Indian", "Natural",
        //     "XojLQa9P0siCvWxwzJTB"),

        // French Voices
        // new Voice("fr-FR-female-1", "French Female", "fr-FR",
        //     "French", "Female", "French", "Warm",
        //     "ucMmKRQbfDEYyb2IIGax"),

        // new Voice("fr-FR-male-1", "French Male", "fr-FR",
        //     "French", "Male", "French", "Professional",
        //     "ecxPjiGTvAfpGEams6ec"),

        // German Voices
        // new Voice("de-DE-female-1", "German Female", "de-DE",
        //     "German", "Female", "German", "Natural",
        //     "mVbAlj7Ku1fm95gTbitL"),

        // new Voice("de-DE-male-1", "German Male", "de-DE",
        //     "German", "Male", "German", "Professional",
        //     "z1EhmmPwF0ENGYE8dBE6"),

        // Spanish Voices
        // new Voice("es-ES-female-1", "Spanish Female", "es-ES",
        //     "Spanish", "Female", "Spanish", "Expressive",
        //     "nTkjq09AuYgsNR8E4sDe"),

        // new Voice("es-ES-male-1", "Spanish Male", "es-ES",
        //     "Spanish", "Male", "Spanish", "Natural",
        //     "5IVIDaJ9euE4sYMwKwGA"),


            new Voice("en-US-male-1", "Bella (Female)", "en-US", "English (US)", "Female", "American", "Narration", "hpp4J3VqNfWAUOO0d1Us"),
            new Voice("en-US-male-1", "Sarah (Female)", "en-US", "English (US)", "Female", "American", "Narration", "EXAVITQu4vr4xnSDxMaL"),
            new Voice("en-US-male-1", "Roger (Male)", "en-US", "English (US)", "Male", "American", "Narration", "CwhRBWXzGAHq8TQ4Fs17"),
            new Voice("en-US-male-1", "Charlie (Male)", "en-US", "English (US)", "Male", "American", "Narration", "IKne3meq5aSn9XLyUdCD"),
            
            new Voice("hi-IN-female-1", "Mani (Female)", "hi-IN", "Hindi", "Female", "Indian", "Natural", "XcWoPxj7pwnIgM3dQnWv"),
            new Voice("kn-IN-female-1", "Kavya (Female)", "kn-IN", "Kannada", "Female", "Indian", "Natural", "CxwzWSKWeWomdpIJDaJY"),
            
            new Voice("kn-IN-female-1", "Raju (Male)", "kn-IN", "Kannada", "Female", "Indian", "Natural", "GZ06CDMlnfEWHVD8qkrc"),

            new Voice("mr-IN-female-1", "Sneha (Female)", "mr-IN", "Marathi", "Female", "Indian", "Natural", "vHO4BTO5f9fzbiKoMFtM"),
            new Voice("fr-FR-female-1", "Camille (Female)", "fr-FR", "French", "Female", "French", "Warm", "ucMmKRQbfDEYyb2IIGax"),

            new Voice("de-DE-male-1", "Lukas (Male)", "de-DE", "German", "Male", "German", "Professional", "mVbAlj7Ku1fm95gTbitL"),
            new Voice("es-ES-female-1", "Sofia (Female)", "es-ES", "Spanish", "Female", "Spanish", "Expressive", "nTkjq09AuYgsNR8E4sDe")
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
