package com.example.dropurl_backend.controller;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dropurl_backend.Service.UrlService;

@RestController
@RequestMapping("/api")
public class UrlController {

    private final UrlService urlService;

    public UrlController(UrlService urlService) {
        this.urlService = urlService;
    }

    @PostMapping("/shorten")
    public ResponseEntity<Map<String, String>> shortenUrl(@RequestBody Map<String, Object> request) {
        String originalUrl = (String) request.get("url");
        String customAlias = (String) request.get("customAlias");
        Long userId = null;
        if (request.containsKey("userId") && request.get("userId") != null) {
            userId = Long.valueOf(request.get("userId").toString());
        }
        LocalDateTime expiresAt = null;
        if (request.containsKey("expiresAt") && request.get("expiresAt") != null) {
            String raw = request.get("expiresAt").toString();
            expiresAt = LocalDateTime.parse(raw.length() == 16 ? raw + ":00" : raw);
        }

        if (originalUrl == null || originalUrl.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "URL is required"));
        }

        try {
            String shortCode = urlService.shortenUrl(originalUrl, customAlias, userId, expiresAt);
            return ResponseEntity.ok(Map.of("shortCode", shortCode, "shortUrl", "/api/" + shortCode));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{shortCode}")
    public ResponseEntity<Void> redirect(@PathVariable String shortCode) {
        return urlService.getOriginalUrl(shortCode)
                .map(url -> {
                    HttpHeaders headers = new HttpHeaders();
                    headers.setLocation(URI.create(url));
                    return new ResponseEntity<Void>(headers, HttpStatus.FOUND);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/stats/{shortCode}")
    public ResponseEntity<Map<String, Object>> getStats(@PathVariable String shortCode) {
        return urlService.getStats(shortCode)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/urls/recent")
    public ResponseEntity<List<Map<String, Object>>> getRecentUrls() {
        return ResponseEntity.ok(urlService.getRecentUrls());
    }

    @GetMapping("/urls/user/{userId}")
    public ResponseEntity<List<Map<String, Object>>> getUrlsByUser(@PathVariable Long userId) {
        return ResponseEntity.ok(urlService.getUrlsByUser(userId));
    }

    @DeleteMapping("/urls")
    public ResponseEntity<Void> deleteAllUrls() {
        urlService.deleteAllUrls();
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/urls/{shortCode}")
    public ResponseEntity<Void> deleteUrl(@PathVariable String shortCode) {
        boolean deleted = urlService.deleteUrl(shortCode);
        return deleted ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}