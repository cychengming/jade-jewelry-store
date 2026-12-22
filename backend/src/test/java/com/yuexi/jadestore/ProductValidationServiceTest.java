package com.yuexi.jadestore;

import com.yuexi.jadestore.catalog.ProductDtos.AdminProductUpsertRequest;
import com.yuexi.jadestore.catalog.ProductDtos.AdminVariantInput;
import com.yuexi.jadestore.catalog.ProductValidationService;
import com.yuexi.jadestore.config.GlobalExceptionHandler.UnprocessableEntityException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductValidationServiceTest {

    private final ProductValidationService validator = new ProductValidationService();

    @Test
    void stripsHtmlAndScriptTagsAndPreservesLineBreaks() {
        AdminProductUpsertRequest req = new AdminProductUpsertRequest(
                "imperial-bangle",
                "<b>Imperial</b> Emerald Bangle <script>alert(1)</script>",
                "冰种阳绿翡翠手镯",
                "Line one.\r\n\r\n<script>evil()</script>Line two.",
                "第一段。\r\n\r\n第二段。",
                "BANGLE",
                "BURMESE_JADEITE",
                "Myanmar",
                "缅甸老坑",
                "Grade-A",
                "天然A货",
                "56.2 mm",
                new BigDecimal("54.6"),
                true,
                "PUBLISHED",
                false,
                List.of(new AdminVariantInput("yx-bg-001", "56.2 mm", "56.2圈口", 485000, 1))
        );

        AdminProductUpsertRequest cleaned = validator.sanitizeAndValidate(req, true);
        assertThat(cleaned.titleEn()).isEqualTo("Imperial Emerald Bangle");
        assertThat(cleaned.descriptionEn()).isEqualTo("Line one.\n\nLine two.");
        assertThat(cleaned.variants().getFirst().sku()).isEqualTo("YX-BG-001");
    }

    @Test
    void allowsIncompleteBilingualFieldsWhenSavedAsDraft() {
        AdminProductUpsertRequest draft = new AdminProductUpsertRequest(
                "draft-piece",
                "Work in progress bangle",
                "",
                "",
                "",
                "BANGLE",
                "BURMESE_JADEITE",
                "",
                "",
                "",
                "",
                "56 mm",
                new BigDecimal("50.0"),
                true,
                "DRAFT",
                false,
                List.of(new AdminVariantInput("YX-DR-1", "Default", "", 150000, 1))
        );

        AdminProductUpsertRequest result = validator.sanitizeAndValidate(draft, false);
        assertThat(result.status()).isEqualTo("DRAFT");
    }

    @Test
    void blocksPublishingWhenChineseCopyOrReadyPhotoIsMissing() {
        AdminProductUpsertRequest incomplete = new AdminProductUpsertRequest(
                "missing-zh",
                "Imperial Jadeite Bangle",
                "",
                "Fine natural jadeite.",
                "",
                "BANGLE",
                "BURMESE_JADEITE",
                "Myanmar",
                "",
                "Grade-A",
                "",
                "56 mm",
                new BigDecimal("50.0"),
                true,
                "PUBLISHED",
                false,
                List.of(new AdminVariantInput("YX-BG-99", "56 mm", "", 220000, 1))
        );

        assertThatThrownBy(() -> validator.sanitizeAndValidate(incomplete, false))
                .isInstanceOf(UnprocessableEntityException.class)
                .satisfies(ex -> {
                    var uee = (UnprocessableEntityException) ex;
                    assertThat(uee.getErrors()).anyMatch(e -> e.contains("Chinese Title"));
                    assertThat(uee.getErrors()).anyMatch(e -> e.contains("READY 1:1 product photo"));
                });
    }

    @Test
    void rejectsUniqueJadeWithStockGreaterThanOne() {
        AdminProductUpsertRequest badStock = new AdminProductUpsertRequest(
                "bad-unique",
                "Unique Bangle",
                "孤品手镯",
                "Desc EN",
                "描述",
                "BANGLE",
                "BURMESE_JADEITE",
                "Myanmar",
                "缅甸",
                "Grade-A",
                "天然A货",
                "56 mm",
                new BigDecimal("52.0"),
                true,
                "DRAFT",
                false,
                List.of(new AdminVariantInput("YX-BG-2", "56 mm", "56圈口", 200000, 2))
        );

        assertThatThrownBy(() -> validator.sanitizeAndValidate(badStock, true))
                .isInstanceOf(UnprocessableEntityException.class)
                .satisfies(ex -> assertThat(((UnprocessableEntityException) ex).getErrors())
                        .anyMatch(e -> e.contains("stockQty of 0 or 1")));
    }
}
