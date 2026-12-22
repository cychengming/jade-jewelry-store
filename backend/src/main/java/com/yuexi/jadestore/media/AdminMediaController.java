package com.yuexi.jadestore.media;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/media")
public class AdminMediaController {

    public record ImageUploadRequest(
            @NotBlank String folder,
            @NotBlank String contentType,
            @Positive long contentLengthBytes
    ) {}

    public record VideoUploadRequest(
            @Min(10) @Max(180) int maxDurationSeconds
    ) {}

    private final MediaStorageProvider mediaStorageProvider;

    public AdminMediaController(MediaStorageProvider mediaStorageProvider) {
        this.mediaStorageProvider = mediaStorageProvider;
    }

    @PostMapping("/image-upload-url")
    public MediaStorageProvider.PresignedUploadResponse createImageUploadUrl(
            @Valid @RequestBody ImageUploadRequest req
    ) {
        return mediaStorageProvider.createImageUploadUrl(
                req.folder(),
                req.contentType(),
                req.contentLengthBytes()
        );
    }

    @PostMapping("/video-upload-url")
    public MediaStorageProvider.PresignedUploadResponse createVideoUploadUrl(
            @Valid @RequestBody VideoUploadRequest req
    ) {
        return mediaStorageProvider.createVideoDirectUploadUrl(req.maxDurationSeconds());
    }
}
