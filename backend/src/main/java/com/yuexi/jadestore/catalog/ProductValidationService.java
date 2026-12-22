package com.yuexi.jadestore.catalog;

import com.yuexi.jadestore.catalog.ProductDtos.AdminCertificateInput;
import com.yuexi.jadestore.catalog.ProductDtos.AdminMediaInput;
import com.yuexi.jadestore.catalog.ProductDtos.AdminProductUpsertRequest;
import com.yuexi.jadestore.catalog.ProductDtos.AdminVariantInput;
import com.yuexi.jadestore.config.GlobalExceptionHandler.UnprocessableEntityException;
import com.yuexi.jadestore.config.TextSanitizer;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Enforces Section 6.4 of the blueprint:
 * - Plain-text sanitization on all bilingual fields (no HTML/script injection).
 * - Draft vs. Publish-Gate completeness across both EN and ZH.
 * - Hybrid unique 1/1 jade stock constraint (stock_qty in {0, 1}).
 */
@Service
public class ProductValidationService {

    public AdminProductUpsertRequest sanitizeAndValidate(
            AdminProductUpsertRequest req,
            boolean hasAtLeastOneReadyPhoto
    ) {
        List<AdminVariantInput> cleanVariants = req.variants().stream()
                .map(v -> new AdminVariantInput(
                        TextSanitizer.sanitizeSingleLine(v.sku()).toUpperCase(),
                        TextSanitizer.sanitizeSingleLine(v.labelEn()),
                        TextSanitizer.sanitizeSingleLine(v.labelZh()),
                        v.priceCentsUsd(),
                        v.stockQty()
                ))
                .toList();

        List<AdminMediaInput> cleanMedia = req.media() == null ? null : req.media().stream()
                .map(m -> new AdminMediaInput(
                        m.mediaType(),
                        m.providerId() == null ? null : TextSanitizer.sanitizeSingleLine(m.providerId()),
                        m.playbackUrl().trim(),
                        m.thumbnailUrl().trim(),
                        (m.status() == null || m.status().isBlank()) ? "READY" : m.status().trim().toUpperCase(),
                        m.durationSeconds(),
                        TextSanitizer.sanitizeSingleLine(m.captionEn()),
                        TextSanitizer.sanitizeSingleLine(m.captionZh()),
                        m.sortOrder()
                ))
                .toList();

        AdminCertificateInput cleanCert = req.certificate() == null ? null : new AdminCertificateInput(
                TextSanitizer.sanitizeSingleLine(req.certificate().certNumber()),
                TextSanitizer.sanitizeSingleLine(req.certificate().issuerNameEn()),
                TextSanitizer.sanitizeSingleLine(req.certificate().issuerNameZh()),
                req.certificate().issuedDate(),
                req.certificate().imageUrl().trim(),
                TextSanitizer.sanitizeSingleLine(req.certificate().verifiedNoteEn()),
                TextSanitizer.sanitizeSingleLine(req.certificate().verifiedNoteZh())
        );

        AdminProductUpsertRequest cleaned = new AdminProductUpsertRequest(
                TextSanitizer.sanitizeSingleLine(req.slug()).toLowerCase(),
                TextSanitizer.sanitizeSingleLine(req.titleEn()),
                TextSanitizer.sanitizeSingleLine(req.titleZh()),
                TextSanitizer.sanitizeMultiLine(req.descriptionEn()),
                TextSanitizer.sanitizeMultiLine(req.descriptionZh()),
                req.category(),
                req.material(),
                TextSanitizer.sanitizeSingleLine(req.originEn()),
                TextSanitizer.sanitizeSingleLine(req.originZh()),
                TextSanitizer.sanitizeSingleLine(req.gradeEn()),
                TextSanitizer.sanitizeSingleLine(req.gradeZh()),
                TextSanitizer.sanitizeSingleLine(req.dimensionsText()),
                req.weightGrams(),
                req.isUnique(),
                req.status(),
                req.featured(),
                cleanVariants,
                cleanMedia,
                cleanCert
        );

        List<String> errors = new ArrayList<>();

        // Structural invariant for One-of-a-Kind Jade (always enforced, even in DRAFT)
        if (cleaned.isUnique()) {
            if (cleaned.variants().size() != 1) {
                errors.add("One-of-a-kind unique jade pieces must have exactly 1 default variant.");
            } else if (cleaned.variants().getFirst().stockQty() > 1) {
                errors.add("One-of-a-kind unique jade pieces must have stockQty of 0 or 1.");
            }
        }

        // Strict Publish-Gate: both EN & ZH copy must be complete when publishing
        if ("PUBLISHED".equals(cleaned.status())) {
            if (cleaned.titleEn().isBlank()) {
                errors.add("English Title is required to publish.");
            }
            if (cleaned.titleZh().isBlank()) {
                errors.add("Chinese Title (中文标题) is required to publish.");
            }
            if (cleaned.descriptionEn().isBlank()) {
                errors.add("English Description is required to publish.");
            }
            if (cleaned.descriptionZh().isBlank()) {
                errors.add("Chinese Description (中文详情) is required to publish.");
            }
            if (cleaned.originEn().isBlank() || cleaned.originZh().isBlank()) {
                errors.add("Both English and Chinese Origin fields are required to publish.");
            }
            if (cleaned.gradeEn().isBlank() || cleaned.gradeZh().isBlank()) {
                errors.add("Both English and Chinese Grade/Treatment fields are required to publish.");
            }
            for (int i = 0; i < cleaned.variants().size(); i++) {
                AdminVariantInput v = cleaned.variants().get(i);
                if (v.labelEn().isBlank() || v.labelZh().isBlank()) {
                    errors.add("Variant #" + (i + 1) + " (" + v.sku() + ") requires both English and Chinese option labels.");
                }
            }
            if (!hasAtLeastOneReadyPhoto) {
                errors.add("At least one READY 1:1 product photo is required before publishing.");
            }
        }

        if (!errors.isEmpty()) {
            throw new UnprocessableEntityException(
                    "Product failed bilingual or inventory validation.",
                    errors
            );
        }
        return cleaned;
    }
}
