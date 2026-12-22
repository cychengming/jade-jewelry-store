package com.yuexi.jadestore.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ProductDtos {

    private ProductDtos() {}

    public record PaginatedResponse<T>(
            List<T> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}

    public record ProductVariantDto(
            UUID id,
            String sku,
            String labelEn,
            String labelZh,
            long priceCentsUsd,
            int stockQty,
            int reservedQty,
            int availableQty,
            int version
    ) {}

    public record ProductMediaDto(
            UUID id,
            String mediaType,
            String providerId,
            String playbackUrl,
            String thumbnailUrl,
            String status,
            Integer durationSeconds,
            String captionEn,
            String captionZh,
            int sortOrder
    ) {}

    public record ProductCertificateDto(
            UUID id,
            String certNumber,
            String issuerNameEn,
            String issuerNameZh,
            LocalDate issuedDate,
            String imageUrl,
            String verifiedNoteEn,
            String verifiedNoteZh
    ) {}

    public record ProductResponse(
            UUID id,
            String slug,
            String titleEn,
            String titleZh,
            String descriptionEn,
            String descriptionZh,
            String category,
            String material,
            String originEn,
            String originZh,
            String gradeEn,
            String gradeZh,
            String dimensionsText,
            BigDecimal weightGrams,
            boolean isUnique,
            String status,
            boolean featured,
            List<ProductVariantDto> variants,
            List<ProductMediaDto> media,
            ProductCertificateDto certificate,
            Instant createdAt
    ) {}

    public record AdminVariantInput(
            @NotBlank
            @Size(max = 64)
            @Pattern(regexp = "^[A-Za-z0-9-]+$", message = "SKU must contain only letters, digits, and hyphens.")
            String sku,

            @Size(max = 80)
            String labelEn,

            @Size(max = 80)
            String labelZh,

            @Positive(message = "Price in USD cents must be positive.")
            long priceCentsUsd,

            @Min(0)
            @Max(10000)
            int stockQty
    ) {}

    public record AdminMediaInput(
            @NotBlank @Pattern(regexp = "^(IMAGE|VIDEO)$") String mediaType,
            @Size(max = 128) String providerId,
            @NotBlank String playbackUrl,
            @NotBlank String thumbnailUrl,
            @Size(max = 32) String status,
            Integer durationSeconds,
            @Size(max = 255) String captionEn,
            @Size(max = 255) String captionZh,
            Integer sortOrder
    ) {}

    public record AdminCertificateInput(
            @NotBlank @Size(max = 80) String certNumber,
            @Size(max = 160) String issuerNameEn,
            @Size(max = 160) String issuerNameZh,
            LocalDate issuedDate,
            @NotBlank String imageUrl,
            @Size(max = 400) String verifiedNoteEn,
            @Size(max = 400) String verifiedNoteZh
    ) {}

    public record AdminProductUpsertRequest(
            @Size(max = 140)
            @Pattern(regexp = "^$|^[a-z0-9-]+$", message = "Slug must be lowercase letters, digits, and hyphens.")
            String slug,

            @Size(max = 120)
            String titleEn,

            @Size(max = 60)
            String titleZh,

            @Size(max = 4000)
            String descriptionEn,

            @Size(max = 4000)
            String descriptionZh,

            @NotBlank
            @Pattern(regexp = "^(BANGLE|PENDANT|RING|EARRINGS|NECKLACE)$")
            String category,

            @NotBlank
            @Pattern(regexp = "^(BURMESE_JADEITE|HETIAN_NEPHRITE|GOLD_JADE)$")
            String material,

            @Size(max = 120)
            String originEn,

            @Size(max = 120)
            String originZh,

            @Size(max = 120)
            String gradeEn,

            @Size(max = 120)
            String gradeZh,

            @Size(max = 160)
            String dimensionsText,

            @NotNull
            @DecimalMin(value = "0.1", message = "Weight must be at least 0.1 grams.")
            BigDecimal weightGrams,

            boolean isUnique,

            @NotBlank
            @Pattern(regexp = "^(DRAFT|PUBLISHED|SOLD_OUT|ARCHIVED)$")
            String status,

            boolean featured,

            @NotEmpty
            @Valid
            List<AdminVariantInput> variants,

            @Valid
            List<AdminMediaInput> media,

            @Valid
            AdminCertificateInput certificate
    ) {
        public AdminProductUpsertRequest(
                String slug,
                String titleEn,
                String titleZh,
                String descriptionEn,
                String descriptionZh,
                String category,
                String material,
                String originEn,
                String originZh,
                String gradeEn,
                String gradeZh,
                String dimensionsText,
                BigDecimal weightGrams,
                boolean isUnique,
                String status,
                boolean featured,
                List<AdminVariantInput> variants
        ) {
            this(slug, titleEn, titleZh, descriptionEn, descriptionZh, category, material,
                    originEn, originZh, gradeEn, gradeZh, dimensionsText, weightGrams,
                    isUnique, status, featured, variants, null, null);
        }
    }

    public record StatusPatchRequest(
            @NotBlank
            @Pattern(regexp = "^(DRAFT|PUBLISHED|SOLD_OUT|ARCHIVED)$")
            String status
    ) {}

    public record InventoryAdjustmentItem(
            @NotNull UUID variantId,
            @Min(0) @Max(10000) int targetStockQty,
            @Min(0) @Max(10000) int targetReservedQty,
            @Min(0) int expectedVersion
    ) {}

    public record InventoryAdjustRequest(
            @NotEmpty @Valid List<InventoryAdjustmentItem> updates,
            @NotBlank @Size(max = 120) String reason,
            @Size(max = 255) String note
    ) {}

    public record ShippingZoneDto(
            String code,
            String nameEn,
            String nameZh,
            String regionsEn,
            String regionsZh,
            long flatRateCents,
            long freeThresholdCents,
            String estimatedDaysEn,
            String estimatedDaysZh,
            boolean enabled
    ) {}
}
