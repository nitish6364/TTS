package com.example.tts.service;

import com.example.tts.exception.TtsException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Locale;

@Service
public class DocumentExtractionService {

    private static final long MAX_FILE_BYTES = 15L * 1024L * 1024L; // 15 MB

    @Value("${tts.max-text-length:5000}")
    private int maxTextLength;

    public ExtractionResult extractText(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new TtsException("Please choose a non-empty TXT, PDF, or DOCX file.", HttpStatus.BAD_REQUEST);
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new TtsException("File size exceeds the 15 MB limit.", HttpStatus.BAD_REQUEST);
        }

        String originalName = file.getOriginalFilename() == null ? "document" : file.getOriginalFilename().trim();
        String lowerName = originalName.toLowerCase(Locale.ROOT);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new TtsException("Failed to read uploaded file.", HttpStatus.BAD_REQUEST);
        }

        String extracted;
        if (lowerName.endsWith(".txt")) {
            extracted = new String(bytes, StandardCharsets.UTF_8);
        } else if (lowerName.endsWith(".pdf")) {
            extracted = extractPdf(bytes);
        } else if (lowerName.endsWith(".docx")) {
            extracted = extractDocx(bytes);
        } else {
            throw new TtsException(
                    "Unsupported file type. Only .txt, .pdf, and .docx files are allowed.",
                    HttpStatus.BAD_REQUEST
            );
        }

        String normalized = Normalizer.normalize(extracted, Normalizer.Form.NFC)
                .replaceAll("\\r\\n?", "\n")
                .replaceAll("[ \\t]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();

        if (normalized.isEmpty()) {
            throw new TtsException("No readable text could be extracted from the file.", HttpStatus.BAD_REQUEST);
        }

        boolean truncated = false;
        if (normalized.length() > maxTextLength) {
            normalized = normalized.substring(0, maxTextLength).trim();
            truncated = true;
        }

        return new ExtractionResult(originalName, normalized, normalized.length(), truncated);
    }

    private String extractPdf(byte[] bytes) {
        try (PDDocument document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted()) {
                throw new TtsException("Encrypted/password-protected PDFs are not supported.", HttpStatus.BAD_REQUEST);
            }
            PDFTextStripper stripper = new PDFTextStripper();
            return stripper.getText(document);
        } catch (TtsException e) {
            throw e;
        } catch (IOException e) {
            throw new TtsException("Failed to parse PDF file: " + e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    private String extractDocx(byte[] bytes) {
        try (ByteArrayInputStream in = new ByteArrayInputStream(bytes);
             XWPFDocument doc = new XWPFDocument(in);
             XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText();
        } catch (IOException e) {
            throw new TtsException("Failed to parse DOCX file: " + e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    public record ExtractionResult(String filename, String text, int characters, boolean truncated) {}
}