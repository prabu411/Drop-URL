package com.example.dropurl_backend.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dropurl_backend.Entity.Url;
import com.example.dropurl_backend.repository.UrlRepository;

@Service
public class UrlService {

    private static final String CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    private static final int SHORT_CODE_LENGTH = 6;
    private static final SecureRandom random = new SecureRandom();

    private final UrlRepository urlRepository;

    public UrlService(UrlRepository urlRepository) {
        this.urlRepository = urlRepository;
    }

    public String shortenUrl(String originalUrl, String customAlias, Long userId, LocalDateTime expiresAt) {
        if (customAlias != null && !customAlias.isBlank()) {
            String alias = customAlias.trim();
            if (alias.length() < 3 || alias.length() > 20) {
                throw new IllegalArgumentException("Custom alias must be 3-20 characters long");
            }
            if (!alias.matches("[A-Za-z0-9_-]+")) {
                throw new IllegalArgumentException(
                        "Custom alias can only contain letters, numbers, hyphens, and underscores");
            }
            if (urlRepository.existsByShortCode(alias)) {
                throw new IllegalArgumentException("This alias is already taken");
            }
            urlRepository.save(new Url(alias, originalUrl, userId, expiresAt));
            return alias;
        }
        String shortCode = generateUniqueShortCode();
        urlRepository.save(new Url(shortCode, originalUrl, userId, expiresAt));
        return shortCode;
    }

    public Optional<String> getOriginalUrl(String shortCode) {
        return urlRepository.findByShortCode(shortCode)
                .filter(url -> !url.isExpired())
                .map(url -> {
                    url.setClickCount(url.getClickCount() + 1);
                    urlRepository.save(url);
                    return url.getOriginalUrl();
                });
    }

    private Map<String, Object> toMap(Url url) {
        Map<String, Object> map = new java.util.HashMap<>();
        map.put("shortCode", url.getShortCode());
        map.put("originalUrl", url.getOriginalUrl());
        map.put("clickCount", url.getClickCount());
        map.put("createdAt", url.getCreatedAt().toString());
        map.put("shortUrl", "/api/" + url.getShortCode());
        map.put("expired", url.isExpired());
        if (url.getExpiresAt() != null) {
            map.put("expiresAt", url.getExpiresAt().toString());
        }
        return map;
    }

    public Optional<Map<String, Object>> getStats(String shortCode) {
        return urlRepository.findByShortCode(shortCode).map(this::toMap);
    }

    public List<Map<String, Object>> getRecentUrls() {
        return urlRepository.findTop10ByOrderByCreatedAtDesc().stream()
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getUrlsByUser(Long userId) {
        return urlRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    public void deleteAllUrls() {
        urlRepository.deleteAll();
    }

    @Transactional
    public boolean deleteUrl(String shortCode) {
        if (!urlRepository.existsByShortCode(shortCode)) {
            return false;
        }
        urlRepository.deleteByShortCode(shortCode);
        return true;
    }

    private String generateUniqueShortCode() {
        String shortCode;
        do {
            shortCode = generateRandomCode();
        } while (urlRepository.existsByShortCode(shortCode));
        return shortCode;
    }

    private String generateRandomCode() {
        StringBuilder sb = new StringBuilder(SHORT_CODE_LENGTH);
        for (int i = 0; i < SHORT_CODE_LENGTH; i++) {
            sb.append(CHARACTERS.charAt(random.nextInt(CHARACTERS.length())));
        }
        return sb.toString();
    }
}