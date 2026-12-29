package com.example.tts.dto;

public class TtsResponse {
    private boolean success;
    private String audioUrl;
    private String format;
    private String voice;
    private String language;
    private String provider;

    public TtsResponse(boolean success, String audioUrl, String format,
                       String voice, String language, String provider) {
        this.success = success;
        this.audioUrl = audioUrl;
        this.format = format;
        this.voice = voice;
        this.language = language;
        this.provider = provider;
    }

    public boolean isSuccess() { return success; }
    public String getAudioUrl() { return audioUrl; }
    public String getFormat() { return format; }
    public String getVoice() { return voice; }
    public String getLanguage() { return language; }
    public String getProvider() { return provider; }
}
