package com.example.dropurl_backend.Service;

import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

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

    public String shortenUrl(String originalUrl, String customAlias, Long userId) {
        // Validate custom alias if provided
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
            Url url = new Url(alias, originalUrl, userId);
            urlRepository.save(url);
            return alias;
        }
        String shortCode = generateUniqueShortCode();
        Url url = new Url(shortCode, originalUrl, userId);
        urlRepository.save(url);
        return shortCode;
    }

    public Optional<String> getOriginalUrl(String shortCode) {
        return urlRepository.findByShortCode(shortCode)
                .map(url -> {
                    url.setClickCount(url.getClickCount() + 1);
                    urlRepository.save(url);
                    return url.getOriginalUrl();
                });
    }

    public Optional<Map<String, Object>> getStats(String shortCode) {
        return urlRepository.findByShortCode(shortCode)
                .map(url -> Map.of(
                        "shortCode", url.getShortCode(),
                        "originalUrl", url.getOriginalUrl(),
                        "clickCount", url.getClickCount(),
                        "createdAt", url.getCreatedAt().toString()));
    }

    public List<Map<String, Object>> getRecentUrls() {
        return urlRepository.findTop10ByOrderByCreatedAtDesc().stream()
                .map(url -> Map.<String, Object>of(
                        "shortCode", url.getShortCode(),
                        "originalUrl", url.getOriginalUrl(),
                        "clickCount", url.getClickCount(),
                        "createdAt", url.getCreatedAt().toString(),
                        "shortUrl", "/api/" + url.getShortCode()))
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getUrlsByUser(Long userId) {
        return urlRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(url -> Map.<String, Object>of(
                        "shortCode", url.getShortCode(),
                        "originalUrl", url.getOriginalUrl(),
                        "clickCount", url.getClickCount(),
                        "createdAt", url.getCreatedAt().toString(),
                        "shortUrl", "/api/" + url.getShortCode()))
                .collect(Collectors.toList());
    }

    public void deleteAllUrls() {
        urlRepository.deleteAll();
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