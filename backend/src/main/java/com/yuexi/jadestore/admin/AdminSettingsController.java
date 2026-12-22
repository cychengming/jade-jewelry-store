package com.yuexi.jadestore.admin;

import com.yuexi.jadestore.catalog.ProductDtos.ShippingZoneDto;
import com.yuexi.jadestore.config.TextSanitizer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
public class AdminSettingsController {

    private final JdbcClient jdbc;
    private final AuditLogRepository auditLogRepository;

    public AdminSettingsController(JdbcClient jdbc, AuditLogRepository auditLogRepository) {
        this.jdbc = jdbc;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping("/api/v1/store-settings")
    public Map<String, String> getPublicStoreSettings() {
        Map<String, String> map = new LinkedHashMap<>();
        jdbc.sql("SELECT setting_key, setting_value FROM store_settings")
                .query((rs, rowNum) -> Map.entry(rs.getString("setting_key"), rs.getString("setting_value")))
                .list()
                .forEach(e -> map.put(e.getKey(), e.getValue()));
        return map;
    }

    @GetMapping("/api/admin/settings/shipping")
    public List<ShippingZoneDto> listAllShippingZones() {
        return jdbc.sql("""
                SELECT code, name_en, name_zh, regions_en, regions_zh,
                       flat_rate_cents, free_threshold_cents, estimated_days_en, estimated_days_zh, enabled
                FROM shipping_zones
                ORDER BY flat_rate_cents ASC
                """)
                .query((rs, i) -> new ShippingZoneDto(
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

    @PutMapping("/api/admin/settings/shipping")
    @Transactional
    public List<ShippingZoneDto> updateShippingZones(
            @Valid @NotEmpty @RequestBody List<ShippingZoneDto> zones,
            Authentication authentication
    ) {
        for (ShippingZoneDto z : zones) {
            jdbc.sql("""
                    UPDATE shipping_zones
                    SET flat_rate_cents = :flat,
                        free_threshold_cents = :threshold,
                        estimated_days_en = :daysEn,
                        estimated_days_zh = :daysZh,
                        enabled = :enabled,
                        updated_at = NOW()
                    WHERE code = :code
                    """)
                    .param("flat", Math.max(0, z.flatRateCents()))
                    .param("threshold", Math.max(0, z.freeThresholdCents()))
                    .param("daysEn", TextSanitizer.sanitizeSingleLine(z.estimatedDaysEn()))
                    .param("daysZh", TextSanitizer.sanitizeSingleLine(z.estimatedDaysZh()))
                    .param("enabled", z.enabled())
                    .param("code", z.code())
                    .update();
        }
        auditLogRepository.append(
                authentication.getName(),
                "SHIPPING_ZONES_UPDATED",
                "SHIPPING",
                "shipping_zones",
                "Updated " + zones.size() + " SEA/global shipping zone rules in PostgreSQL."
        );
        return listAllShippingZones();
    }

    @PutMapping("/api/admin/settings/contact")
    @Transactional
    public Map<String, String> updateContactSettings(
            @RequestBody Map<String, String> updates,
            Authentication authentication
    ) {
        List<String> allowedKeys = List.of(
                "store_name_en", "store_name_zh", "wechat_id", "whatsapp", "email",
                "default_inquiry_en", "default_inquiry_zh", "wechat_qr_custom_url"
        );
        for (String key : allowedKeys) {
            if (updates.containsKey(key) && updates.get(key) != null) {
                String value = key.equals("wechat_qr_custom_url")
                        ? updates.get(key).trim()
                        : TextSanitizer.sanitizeMultiLine(updates.get(key));
                jdbc.sql("""
                        INSERT INTO store_settings (setting_key, setting_value, updated_at)
                        VALUES (:k, :v, NOW())
                        ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()
                        """)
                        .param("k", key)
                        .param("v", value)
                        .update();
            }
        }
        auditLogRepository.append(
                authentication.getName(),
                "CONTACT_SETTINGS_UPDATED",
                "CONTACT",
                "store_settings",
                "Updated seller WhatsApp & WeChat concierge settings in PostgreSQL."
        );
        return getPublicStoreSettings();
    }
}
