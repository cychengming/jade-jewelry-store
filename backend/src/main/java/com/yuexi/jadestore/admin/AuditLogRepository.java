package com.yuexi.jadestore.admin;

import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public class AuditLogRepository {

    public record AuditLogDto(
            UUID id,
            String adminEmail,
            String action,
            String entityType,
            String entityId,
            String summary,
            Instant createdAt
    ) {}

    private final JdbcClient jdbc;

    public AuditLogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void append(
            String adminEmail,
            String action,
            String entityType,
            String entityId,
            String summary
    ) {
        jdbc.sql("""
                INSERT INTO admin_audit_logs (admin_email, action, entity_type, entity_id, summary)
                VALUES (:email, :action, :entityType, :entityId, :summary)
                """)
                .param("email", adminEmail)
                .param("action", action)
                .param("entityType", entityType)
                .param("entityId", entityId)
                .param("summary", summary)
                .update();
    }

    public PaginatedResponse<AuditLogDto> findPage(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 50);

        long total = jdbc.sql("SELECT COUNT(*) FROM admin_audit_logs")
                .query(Long.class)
                .single();

        List<AuditLogDto> items = jdbc.sql("""
                SELECT id, admin_email, action, entity_type, entity_id, summary, created_at
                FROM admin_audit_logs
                ORDER BY created_at DESC
                LIMIT :limit OFFSET :offset
                """)
                .param("limit", safeSize)
                .param("offset", safePage * safeSize)
                .query((rs, rowNum) -> new AuditLogDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("admin_email"),
                        rs.getString("action"),
                        rs.getString("entity_type"),
                        rs.getString("entity_id"),
                        rs.getString("summary"),
                        rs.getTimestamp("created_at").toInstant()
                ))
                .list();

        int totalPages = (int) Math.max(1, Math.ceil((double) total / safeSize));
        return new PaginatedResponse<>(items, safePage, safeSize, total, totalPages);
    }
}
