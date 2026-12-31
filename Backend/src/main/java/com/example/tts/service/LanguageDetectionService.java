package com.example.tts.service;

import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Set;

@Service
public class LanguageDetectionService {

    private static final Set<String> MARATHI_WORDS = Set.of(
            "आहे", "आहेत", "तुमचं", "तुमचे", "आमच्या", "काय", "नाही", "मध्ये", "साठी", "करून", "मी", "तू"
    );

    private static final Set<String> HINDI_WORDS = Set.of(
            "है", "हैं", "का", "की", "के", "में", "आपका", "आपकी", "स्वागत", "और", "यह", "नहीं"
    );

    private static final Set<String> FRENCH_WORDS = Set.of(
            "bonjour", "salut", "merci", "avec", "pour", "dans", "vous", "est", "une", "des", "bienvenue", "français"
    );

    private static final Set<String> GERMAN_WORDS = Set.of(
            "hallo", "danke", "und", "ist", "der", "die", "das", "mit", "für", "ein", "eine", "willkommen"
    );

    private static final Set<String> SPANISH_WORDS = Set.of(
            "hola", "gracias", "por", "para", "con", "una", "unos", "bienvenido", "aplicación", "texto", "español"
    );

    public String detectLanguage(String text) {
        if (text == null || text.isBlank()) {
            return "en-US";
        }

        int kannada = 0;
        int devanagari = 0;
        int latin = 0;

        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch >= '\u0C80' && ch <= '\u0CFF') {
                kannada++;
            } else if (ch >= '\u0900' && ch <= '\u097F') {
                devanagari++;
            } else if (Character.isLetter(ch)) {
                latin++;
            }
        }

        if (kannada > 0 && kannada >= devanagari) {
            return "kn-IN";
        }

        if (devanagari > 0) {
            return detectDevanagariLanguage(text);
        }

        if (latin > 0) {
            return detectLatinLanguage(text);
        }

        return "en-US";
    }

    private String detectDevanagariLanguage(String text) {
        int marathiScore = text.indexOf('ळ') >= 0 ? 3 : 0;
        int hindiScore = 0;

        for (String token : splitWords(text)) {
            if (MARATHI_WORDS.contains(token)) {
                marathiScore += 2;
            }
            if (HINDI_WORDS.contains(token)) {
                hindiScore += 2;
            }
        }

        return marathiScore > hindiScore ? "mr-IN" : "hi-IN";
    }

    private String detectLatinLanguage(String text) {
        String lower = text.toLowerCase(Locale.ROOT);

        int frScore = countChars(lower, "çœêëîïôùû") * 2;
        int deScore = countChars(lower, "ßäöü") * 2;
        int esScore = countChars(lower, "ñ¿¡") * 2;

        for (String token : splitWords(lower)) {
            if (FRENCH_WORDS.contains(token)) frScore += 2;
            if (GERMAN_WORDS.contains(token)) deScore += 2;
            if (SPANISH_WORDS.contains(token)) esScore += 2;
        }

        if (frScore > deScore && frScore > esScore && frScore > 0) return "fr-FR";
        if (deScore > frScore && deScore > esScore && deScore > 0) return "de-DE";
        if (esScore > frScore && esScore > deScore && esScore > 0) return "es-ES";

        return "en-US";
    }

    private int countChars(String text, String chars) {
        int count = 0;
        for (int i = 0; i < text.length(); i++) {
            if (chars.indexOf(text.charAt(i)) >= 0) {
                count++;
            }
        }
        return count;
    }

    private String[] splitWords(String text) {
        return text.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{M}]+");
    }
}