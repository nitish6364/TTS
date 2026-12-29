package com.example.tts.service;

import com.example.tts.dto.TtsRequest;
import com.example.tts.dto.TtsResponse;
import com.example.tts.exception.TtsException;
import com.example.tts.model.Voice;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

@Service
public class TtsService {
    @Value("${tts.provider:mock}")
    private String provider;

    @Value("${tts.max-text-length:5000}")
    private int maxTextLength;

    private final VoiceCatalogService voiceCatalogService;
    private final AudioStorageService audioStorageService;

    public TtsService(VoiceCatalogService voiceCatalogService, AudioStorageService audioStorageService) {
        this.voiceCatalogService = voiceCatalogService;
        this.audioStorageService = audioStorageService;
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

        byte[] audioBytes = generateDemoWav(text);
        String filename = audioStorageService.saveAudio(audioBytes, "wav");
        return new TtsResponse(true, "/audio/" + filename, "wav", voice.getId(), voice.getLanguage(), provider);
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
