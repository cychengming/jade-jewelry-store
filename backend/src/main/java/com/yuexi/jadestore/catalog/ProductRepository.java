package com.yuexi.jadestore.catalog;

import com.yuexi.jadestore.admin.AuditLogRepository;
import com.yuexi.jadestore.catalog.ProductDtos.AdminProductUpsertRequest;
import com.yuexi.jadestore.catalog.ProductDtos.AdminVariantInput;
import com.yuexi.jadestore.catalog.ProductDtos.InventoryAdjustRequest;
import com.yuexi.jadestore.catalog.ProductDtos.InventoryAdjustmentItem;
import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.catalog.ProductDtos.ProductCertificateDto;
import com.yuexi.jadestore.catalog.ProductDtos.ProductMediaDto;
import com.yuexi.jadestore.catalog.ProductDtos.ProductResponse;
import com.yuexi.jadestore.catalog.ProductDtos.ProductVariantDto;
import com.yuexi.jadestore.catalog.ProductDtos.ShippingZoneDto;
import com.yuexi.jadestore.config.TextSanitizer;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ProductRepository {

    private final JdbcClient jdbc;
    private final AuditLogRepository auditLogRepository;

    public ProductRepository(JdbcClient jdbc, AuditLogRepository auditLogRepository) {
        this.jdbc = jdbc;
        this.auditLogRepository = auditLogRepository;
    }

    public PaginatedResponse<ProductResponse> searchCatalog(
            String query,
            String category,
            String material,
            Boolean isUnique,
            Long maxPriceCentsUsd,
            boolean includeSoldArchive,
            boolean adminView,
            String adminStatusFilter,
            int page,
            int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 50);

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        Map<String, Object> params = new HashMap<>();

        if (adminView) {
            if (adminStatusFilter != null && !adminStatusFilter.isBlank() && !"ALL".equalsIgnoreCase(adminStatusFilter)) {
                where.append(" AND p.status = :status ");
                params.put("status", adminStatusFilter.toUpperCase());
            }
        } else {
            if (includeSoldArchive) {
                where.append(" AND p.status IN ('PUBLISHED', 'SOLD_OUT') ");
            } else {
                where.append(" AND p.status = 'PUBLISHED' ");
                where.append(" AND EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND (v.stock_qty - v.reserved_qty) > 0) ");
            }
        }

        if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
            where.append(" AND p.category = :category ");
            params.put("category", category.toUpperCase());
        }
        if (material != null && !material.isBlank() && !"ALL".equalsIgnoreCase(material)) {
            where.append(" AND p.material = :material ");
            params.put("material", material.toUpperCase());
        }
        if (isUnique != null) {
            where.append(" AND p.is_unique = :isUnique ");
            params.put("isUnique", isUnique);
        }
        if (maxPriceCentsUsd != null && maxPriceCentsUsd > 0) {
            where.append(" AND EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.price_cents_usd <= :maxPrice) ");
            params.put("maxPrice", maxPriceCentsUsd);
        }
        if (query != null && !query.isBlank()) {
            where.append("""
                     AND (
                        p.title_en ILIKE :q
                        OR p.title_zh ILIKE :q
                        OR p.description_en ILIKE :q
                        OR p.description_zh ILIKE :q
                        OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.sku ILIKE :q)
                     )
                    """);
            params.put("q", "%" + query.trim() + "%");
        }

        long total = bindParams(jdbc.sql("SELECT COUNT(*) FROM products p " + where), params)
                .query(Long.class)
                .single();

        params.put("limit", safeSize);
        params.put("offset", safePage * safeSize);

        List<ProductRow> rows = bindParams(jdbc.sql("""
                SELECT p.id, p.slug, p.title_en, p.title_zh, p.description_en, p.description_zh,
                       p.category, p.material, p.origin_en, p.origin_zh, p.grade_en, p.grade_zh,
                       p.dimensions_text, p.weight_grams, p.is_unique, p.status, p.featured, p.created_at
                FROM products p
                """ + where + " ORDER BY p.featured DESC, p.created_at DESC LIMIT :limit OFFSET :offset"), params)
                .query(ProductRepository::mapProductRow)
                .list();

        List<ProductResponse> items = rows.stream().map(this::hydrate).toList();
        int totalPages = (int) Math.max(1, Math.ceil((double) total / safeSize));
        return new PaginatedResponse<>(items, safePage, safeSize, total, totalPages);
    }

    public Optional<ProductResponse> findBySlug(String slug, boolean includeNonPublic) {
        String sql = """
                SELECT id, slug, title_en, title_zh, description_en, description_zh,
                       category, material, origin_en, origin_zh, grade_en, grade_zh,
                       dimensions_text, weight_grams, is_unique, status, featured, created_at
                FROM products
                WHERE slug = :slug
                """ + (includeNonPublic ? "" : " AND status IN ('PUBLISHED', 'SOLD_OUT')");

        return jdbc.sql(sql)
                .param("slug", slug)
                .query(ProductRepository::mapProductRow)
                .optional()
                .map(this::hydrate);
    }

    public boolean hasReadyPhoto(UUID productId) {
        Long count = jdbc.sql("""
                SELECT COUNT(*) FROM product_media
                WHERE product_id = :pid AND media_type = 'IMAGE' AND status = 'READY'
                """)
                .param("pid", productId)
                .query(Long.class)
                .single();
        return count != null && count > 0;
    }

    @Transactional
    public ProductResponse createProduct(AdminProductUpsertRequest req, String adminEmail) {
        UUID productId = UUID.randomUUID();
        String slug = req.slug().isBlank()
                ? "piece-" + productId.toString().substring(0, 8)
                : req.slug();

        jdbc.sql("""
                INSERT INTO products (
                    id, slug, title_en, title_zh, description_en, description_zh,
                    category, material, origin_en, origin_zh, grade_en, grade_zh,
                    dimensions_text, weight_grams, is_unique, status, featured
                ) VALUES (
                    :id, :slug, :titleEn, :titleZh, :descEn, :descZh,
                    :category, :material, :originEn, :originZh, :gradeEn, :gradeZh,
                    :dims, :weight, :isUnique, :status, :featured
                )
                """)
                .param("id", productId)
                .param("slug", slug)
                .param("titleEn", req.titleEn())
                .param("titleZh", req.titleZh())
                .param("descEn", req.descriptionEn())
                .param("descZh", req.descriptionZh())
                .param("category", req.category())
                .param("material", req.material())
                .param("originEn", req.originEn())
                .param("originZh", req.originZh())
                .param("gradeEn", req.gradeEn())
                .param("gradeZh", req.gradeZh())
                .param("dims", req.dimensionsText())
                .param("weight", req.weightGrams())
                .param("isUnique", req.isUnique())
                .param("status", req.status())
                .param("featured", req.featured())
                .update();

        for (AdminVariantInput v : req.variants()) {
            jdbc.sql("""
                    INSERT INTO product_variants (id, product_id, sku, label_en, label_zh, price_cents_usd, stock_qty)
                    VALUES (:id, :productId, :sku, :labelEn, :labelZh, :price, :stock)
                    """)
                    .param("id", UUID.randomUUID())
                    .param("productId", productId)
                    .param("sku", v.sku())
                    .param("labelEn", v.labelEn())
                    .param("labelZh", v.labelZh())
                    .param("price", v.priceCentsUsd())
                    .param("stock", v.stockQty())
                    .update();
        }

        auditLogRepository.append(
                adminEmail,
                "PRODUCT_CREATED",
                "PRODUCT",
                slug,
                "Created product \"" + req.titleEn() + "\" (status=" + req.status() + ", unique=" + req.isUnique() + ")."
        );

        return findById(productId).orElseThrow();
    }

    @Transactional
    public ProductResponse updateStatus(UUID productId, String nextStatus, String adminEmail) {
        ProductResponse existing = findById(productId)
                .orElseThrow(() -> new NoSuchElementException("Product not found: " + productId));

        jdbc.sql("UPDATE products SET status = :status, updated_at = NOW() WHERE id = :id")
                .param("status", nextStatus)
                .param("id", productId)
                .update();

        auditLogRepository.append(
                adminEmail,
                "PRODUCT_STATUS_CHANGED",
                "PRODUCT",
                existing.slug(),
                "Status changed from " + existing.status() + " to " + nextStatus + "."
        );

        return findById(productId).orElseThrow();
    }

    /**
     * Optimistic-locked audited inventory & VIP hold adjustment (Section 4B of blueprint).
     */
    @Transactional
    public ProductResponse adjustInventory(UUID productId, InventoryAdjustRequest req, String adminEmail) {
        ProductResponse product = findById(productId)
                .orElseThrow(() -> new NoSuchElementException("Product not found: " + productId));

        String cleanReason = TextSanitizer.sanitizeSingleLine(req.reason());
        String cleanNote = TextSanitizer.sanitizeSingleLine(req.note());
        List<String> summaryParts = new ArrayList<>();

        for (InventoryAdjustmentItem item : req.updates()) {
            ProductVariantDto current = product.variants().stream()
                    .filter(v -> v.id().equals(item.variantId()))
                    .findFirst()
                    .orElseThrow(() -> new NoSuchElementException("Variant not found: " + item.variantId()));

            int nextStock = product.isUnique()
                    ? Math.min(1, Math.max(0, item.targetStockQty()))
                    : Math.max(0, item.targetStockQty());
            int nextReserved = Math.min(nextStock, Math.max(0, item.targetReservedQty()));

            int updatedRows = jdbc.sql("""
                    UPDATE product_variants
                    SET stock_qty = :stock,
                        reserved_qty = :reserved,
                        version = version + 1,
                        updated_at = NOW()
                    WHERE id = :vid AND product_id = :pid AND version = :expectedVersion
                    """)
                    .param("stock", nextStock)
                    .param("reserved", nextReserved)
                    .param("vid", item.variantId())
                    .param("pid", productId)
                    .param("expectedVersion", item.expectedVersion())
                    .update();

            if (updatedRows == 0) {
                throw new IllegalStateException(
                        "Concurrent stock update detected for SKU " + current.sku() + ". Please reload and retry."
                );
            }

            int deltaStock = nextStock - current.stockQty();
            int deltaReserved = nextReserved - current.reservedQty();

            jdbc.sql("""
                    INSERT INTO inventory_movements (variant_id, product_id, delta_stock, delta_reserved, reason, note, actor_email)
                    VALUES (:vid, :pid, :dStock, :dRes, :reason, :note, :actor)
                    """)
                    .param("vid", item.variantId())
                    .param("pid", productId)
                    .param("dStock", deltaStock)
                    .param("dRes", deltaReserved)
                    .param("reason", cleanReason)
                    .param("note", cleanNote.isBlank() ? null : cleanNote)
                    .param("actor", adminEmail)
                    .update();

            // Record explicit VIP hold row in unified inventory_reservations ledger when admin increases reserved_qty
            if (deltaReserved > 0) {
                jdbc.sql("""
                        INSERT INTO inventory_reservations (reservation_type, variant_id, quantity, status, note, expires_at)
                        VALUES ('ADMIN_VIP_HOLD', :vid, :qty, 'ACTIVE', :note, :expiresAt)
                        """)
                        .param("vid", item.variantId())
                        .param("qty", deltaReserved)
                        .param("note", cleanNote.isBlank() ? cleanReason : cleanNote)
                        .param("expiresAt", OffsetDateTime.now().plusHours(48))
                        .update();
            } else if (deltaReserved < 0) {
                jdbc.sql("""
                        UPDATE inventory_reservations
                        SET status = 'RELEASED'
                        WHERE variant_id = :vid AND reservation_type = 'ADMIN_VIP_HOLD' AND status = 'ACTIVE'
                        """)
                        .param("vid", item.variantId())
                        .update();
            }

            summaryParts.add(current.sku() + ": onHand " + current.stockQty() + "->" + nextStock
                    + ", reserved " + current.reservedQty() + "->" + nextReserved);
        }

        // Auto-sync PUBLISHED <-> SOLD_OUT based on remaining physical stock
        Long totalStock = jdbc.sql("SELECT COALESCE(SUM(stock_qty), 0) FROM product_variants WHERE product_id = :pid")
                .param("pid", productId)
                .query(Long.class)
                .single();

        if (totalStock != null && totalStock == 0 && "PUBLISHED".equals(product.status())) {
            jdbc.sql("UPDATE products SET status = 'SOLD_OUT', updated_at = NOW() WHERE id = :pid")
                    .param("pid", productId).update();
        } else if (totalStock != null && totalStock > 0 && "SOLD_OUT".equals(product.status())) {
            jdbc.sql("UPDATE products SET status = 'PUBLISHED', updated_at = NOW() WHERE id = :pid")
                    .param("pid", productId).update();
        }

        auditLogRepository.append(
                adminEmail,
                "INVENTORY_ADJUSTED",
                "PRODUCT",
                product.slug(),
                cleanReason + ": " + String.join("; ", summaryParts)
                        + (cleanNote.isBlank() ? "" : " (" + cleanNote + ")")
        );

        return findById(productId).orElseThrow();
    }

    public List<ShippingZoneDto> findEnabledShippingZones() {
        return jdbc.sql("""
                SELECT code, name_en, name_zh, regions_en, regions_zh,
                       flat_rate_cents, free_threshold_cents, estimated_days_en, estimated_days_zh, enabled
                FROM shipping_zones
                WHERE enabled = TRUE
                ORDER BY flat_rate_cents ASC
                """)
                .query((rs, rowNum) -> new ShippingZoneDto(
                        rs.getString("code"),
                        rs.getString("name_en"),
                        rs.getString("name_zh"),
                        rs.getString("regions_en"),
                        rs.getString("regions_zh"),
                        rs.getLong("flat_rate_cents"),
                        rs.getLong("free_threshold_cents"),
                        rs.getString("estimated_days_en"),
                        rs.getString("estimated_days_zh"),
                        rs.getBoolean("enabled")
                ))
                .list();
    }

    public Optional<ProductResponse> findById(UUID id) {
        return jdbc.sql("""
                SELECT id, slug, title_en, title_zh, description_en, description_zh,
                       category, material, origin_en, origin_zh, grade_en, grade_zh,
                       dimensions_text, weight_grams, is_unique, status, featured, created_at
                FROM products WHERE id = :id
                """)
                .param("id", id)
                .query(ProductRepository::mapProductRow)
                .optional()
                .map(this::hydrate);
    }

    private ProductResponse hydrate(ProductRow row) {
        List<ProductVariantDto> variants = jdbc.sql("""
                SELECT id, sku, label_en, label_zh, price_cents_usd, stock_qty, reserved_qty, version
                FROM product_variants WHERE product_id = :pid ORDER BY price_cents_usd ASC, sku ASC
                """)
                .param("pid", row.id())
                .query((rs, i) -> {
                    int stock = rs.getInt("stock_qty");
                    int reserved = rs.getInt("reserved_qty");
                    return new ProductVariantDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("sku"),
                            rs.getString("label_en"),
                            rs.getString("label_zh"),
                            rs.getLong("price_cents_usd"),
                            stock,
                            reserved,
                            Math.max(0, stock - reserved),
                            rs.getInt("version")
                    );
                })
                .list();

        List<ProductMediaDto> media = jdbc.sql("""
                SELECT id, media_type, provider_id, playback_url, thumbnail_url, status,
                       duration_seconds, caption_en, caption_zh, sort_order
                FROM product_media WHERE product_id = :pid ORDER BY sort_order ASC
                """)
                .param("pid", row.id())
                .query((rs, i) -> new ProductMediaDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("media_type"),
                        rs.getString("provider_id"),
                        rs.getString("playback_url"),
                        rs.getString("thumbnail_url"),
                        rs.getString("status"),
                        (Integer) rs.getObject("duration_seconds"),
                        rs.getString("caption_en"),
                        rs.getString("caption_zh"),
                        rs.getInt("sort_order")
                ))
                .list();

        ProductCertificateDto cert = jdbc.sql("""
                SELECT id, cert_number, issuer_name_en, issuer_name_zh, issued_date,
                       image_url, verified_note_en, verified_note_zh
                FROM product_certificates WHERE product_id = :pid
                """)
                .param("pid", row.id())
                .query((rs, i) -> new ProductCertificateDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("cert_number"),
                        rs.getString("issuer_name_en"),
                        rs.getString("issuer_name_zh"),
                        rs.getDate("issued_date").toLocalDate(),
                        rs.getString("image_url"),
                        rs.getString("verified_note_en"),
                        rs.getString("verified_note_zh")
                ))
                .optional()
                .orElse(null);

        return new ProductResponse(
                row.id(), row.slug(), row.titleEn(), row.titleZh(),
                row.descriptionEn(), row.descriptionZh(),
                row.category(), row.material(),
                row.originEn(), row.originZh(), row.gradeEn(), row.gradeZh(),
                row.dimensionsText(), row.weightGrams(),
                row.isUnique(), row.status(), row.featured(),
                variants, media, cert, row.createdAt()
        );
    }

    private static JdbcClient.StatementSpec bindParams(JdbcClient.StatementSpec spec, Map<String, Object> params) {
        JdbcClient.StatementSpec current = spec;
        for (Map.Entry<String, Object> entry : params.entrySet()) {
            current = current.param(entry.getKey(), entry.getValue());
        }
        return current;
    }

    private record ProductRow(
            UUID id, String slug, String titleEn, String titleZh,
            String descriptionEn, String descriptionZh,
            String category, String material,
            String originEn, String originZh, String gradeEn, String gradeZh,
            String dimensionsText, BigDecimal weightGrams,
            boolean isUnique, String status, boolean featured, Instant createdAt
    ) {}

    private static ProductRow mapProductRow(ResultSet rs, int rowNum) throws SQLException {
        return new ProductRow(
                rs.getObject("id", UUID.class),
                rs.getString("slug"),
                rs.getString("title_en"),
                rs.getString("title_zh"),
                rs.getString("description_en"),
                rs.getString("description_zh"),
                rs.getString("category"),
                rs.getString("material"),
                rs.getString("origin_en"),
                rs.getString("origin_zh"),
                rs.getString("grade_en"),
                rs.getString("grade_zh"),
                rs.getString("dimensions_text"),
                rs.getBigDecimal("weight_grams"),
                rs.getBoolean("is_unique"),
                rs.getString("status"),
                rs.getBoolean("featured"),
                rs.getTimestamp("created_at").toInstant()
        );
    }
}
