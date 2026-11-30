package com.techlab.backend.config;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path currentDir = Paths.get("").toAbsolutePath();
        Path imgDir;
        if (Files.exists(currentDir.resolve("img"))) {
            imgDir = currentDir.resolve("img");
        } else if (currentDir.getParent() != null && Files.exists(currentDir.getParent().resolve("img"))) {
            imgDir = currentDir.getParent().resolve("img");
        } else {
            imgDir = currentDir.resolve("img");
        }

        String uri = imgDir.toUri().toString();
        if (!uri.endsWith("/")) {
            uri += "/";
        }

        registry.addResourceHandler("/img/**")
                .addResourceLocations(uri);
    }
}
