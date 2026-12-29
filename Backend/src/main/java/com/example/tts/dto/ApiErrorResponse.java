package com.example.tts.dto;

import java.time.Instant;

public class ApiErrorResponse {
    private boolean success = false;
    private int status;
    private String error;
    private String message;
    private Instant timestamp = Instant.now();

    public ApiErrorResponse(int status, String error, String message) {
        this.status = status;
        this.error = error;
        this.message = message;
    }

    public boolean isSuccess() { return success; }
    public int getStatus() { return status; }
    public String getError() { return error; }
    public String getMessage() { return message; }
    public Instant getTimestamp() { return timestamp; }
}
