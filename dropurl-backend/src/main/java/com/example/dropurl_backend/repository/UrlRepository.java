package com.example.dropurl_backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.dropurl_backend.Entity.Url;

@Repository
public interface UrlRepository extends JpaRepository<Url, Long> {
    Optional<Url> findByShortCode(String shortCode);

    boolean existsByShortCode(String shortCode);

    List<Url> findTop10ByOrderByCreatedAtDesc();

    List<Url> findByUserIdOrderByCreatedAtDesc(Long userId);

    void deleteByShortCode(String shortCode);
}
