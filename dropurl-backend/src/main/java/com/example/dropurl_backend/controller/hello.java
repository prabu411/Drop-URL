package com.example.dropurl_backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;


@RestController
public class hello {
    @GetMapping("/")
    public String getMethodName() {
        return "Hello World!";
    }
}
