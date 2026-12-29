package com.example.tts.model;

public class Voice {
    private String id;
    private String name;
    private String language;
    private String languageName;
    private String gender;
    private String accent;
    private String style;
    private String providerVoiceId;

    public Voice() {}

    public Voice(String id, String name, String language, String languageName,
                 String gender, String accent, String style, String providerVoiceId) {
        this.id = id;
        this.name = name;
        this.language = language;
        this.languageName = languageName;
        this.gender = gender;
        this.accent = accent;
        this.style = style;
        this.providerVoiceId = providerVoiceId;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getLanguage() { return language; }
    public String getLanguageName() { return languageName; }
    public String getGender() { return gender; }
    public String getAccent() { return accent; }
    public String getStyle() { return style; }
    public String getProviderVoiceId() { return providerVoiceId; }
}
