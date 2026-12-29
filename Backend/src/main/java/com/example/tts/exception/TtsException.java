package com.example.tts.exception;

import org.springframework.http.HttpStatus;

public class TtsException extends RuntimeException {
    private final HttpStatus status;

    public TtsException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() { return status; }
}
