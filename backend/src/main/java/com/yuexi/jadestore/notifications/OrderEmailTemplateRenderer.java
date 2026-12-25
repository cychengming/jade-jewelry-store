package com.yuexi.jadestore.notifications;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;

/**
 * Renders editorial transactional emails (HTML + plain text) with strict HTML escaping
 * for order confirmation, shipment tracking, and refunds.
 */
public final class OrderEmailTemplateRenderer {

    public record OrderEmailItem(
            String sku,
            String titleEn,
            String titleZh,
            String variantLabelEn,
            String variantLabelZh,
            long unitPriceCentsUsd,
            int quantity
    ) {}

    public record RenderedEmail(
            String subject,
            String htmlBody,
            String textBody
    ) {}

    private OrderEmailTemplateRenderer() {}

    public static RenderedEmail renderOrderConfirmed(
            String orderNumber,
            long totalCentsUsd,
            String presentmentCurrency,
            Long presentmentAmountMinor,
            String lookupUrl,
            List<OrderEmailItem> items
    ) {
        String safeOrder = escapeHtml(orderNumber);
        String totalUsd = formatUsd(totalCentsUsd);
        String presentmentNote = formatPresentmentNote(presentmentCurrency, presentmentAmountMinor);

        StringBuilder itemsHtml = new StringBuilder();
        StringBuilder itemsText = new StringBuilder();
        for (OrderEmailItem item : items) {
            String linePrice = formatUsd(item.unitPriceCentsUsd() * item.quantity());
            itemsHtml.append("<tr>")
                    .append("<td style=\"padding:10px 0;border-bottom:1px solid #e7e2d8;font-size:14px;color:#1b2621;\">")
                    .append("<strong>").append(escapeHtml(item.titleEn())).append("</strong>")
                    .append("<br><span style=\"color:#647069;font-size:12px;\">")
                    .append(escapeHtml(item.titleZh()))
                    .append(" · ").append(escapeHtml(item.variantLabelEn()))
                    .append(" · SKU ").append(escapeHtml(item.sku()))
                    .append(" × ").append(item.quantity())
                    .append("</span></td>")
                    .append("<td style=\"padding:10px 0;border-bottom:1px solid #e7e2d8;font-size:14px;color:#1b2621;text-align:right;white-space:nowrap;\">")
                    .append(escapeHtml(linePrice))
                    .append("</td>")
                    .append("</tr>");

            itemsText.append("- ")
                    .append(safePlain(item.titleEn()))
                    .append(" (").append(safePlain(item.titleZh())).append(") — ")
                    .append(safePlain(item.variantLabelEn()))
                    .append(" [SKU ").append(safePlain(item.sku())).append("] x ")
                    .append(item.quantity())
                    .append(" : ").append(linePrice)
                    .append("\n");
        }

        String subject = "Order Confirmed · " + safePlain(orderNumber) + " — YUEXI ATELIER";
        String lookupHtml = buildLookupButtonHtml(lookupUrl, "View Order & Certificate Status");
        String bodyHtml = """
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1b2621;">
                  Thank you for collecting with <strong>YUEXI ATELIER · 月溪玉轩</strong>. Your payment for order
                  <strong>%s</strong> has been confirmed and your piece(s) are reserved exclusively for fulfillment.
                </p>
                <table role="presentation" style="width:100%%;border-collapse:collapse;margin:16px 0;">
                  %s
                  <tr>
                    <td style="padding:12px 0 0;font-size:15px;font-weight:600;color:#13382c;">Total Paid</td>
                    <td style="padding:12px 0 0;font-size:15px;font-weight:600;color:#13382c;text-align:right;">%s%s</td>
                  </tr>
                </table>
                <div style="margin:18px 0;padding:14px 16px;background:#f7f4ed;border-left:3px solid #13382c;font-size:13px;line-height:1.6;color:#4a554f;">
                  <strong>Customs &amp; Insured Delivery (DAP):</strong> Dispatched with insured express courier and authenticity certification. Destination import GST/duties (if applicable) are settled directly with the carrier upon arrival.
                </div>
                %s
                """.formatted(
                safeOrder,
                itemsHtml.toString(),
                escapeHtml(totalUsd),
                presentmentNote.isEmpty() ? "" : " <span style=\"color:#647069;font-size:12px;\">(" + escapeHtml(presentmentNote) + ")</span>",
                lookupHtml
        );

        StringBuilder text = new StringBuilder();
        text.append("YUEXI ATELIER · 月溪玉轩\n\n")
                .append("Order Confirmed: ").append(safePlain(orderNumber)).append("\n\n")
                .append("Items:\n").append(itemsText)
                .append("\nTotal Paid: ").append(totalUsd);
        if (!presentmentNote.isEmpty()) {
            text.append(" (").append(presentmentNote).append(")");
        }
        text.append("\n\nCustoms & Delivery (DAP): Shipped insured from our studio. Destination import GST/duties (if applicable) are collected by the carrier.\n");
        if (lookupUrl != null && !lookupUrl.isBlank()) {
            text.append("\nOrder Lookup: ").append(lookupUrl).append("\n");
        }

        return new RenderedEmail(subject, wrapLayout("Order Confirmed", bodyHtml), text.toString());
    }

    public static RenderedEmail renderOrderShipped(
            String orderNumber,
            String carrier,
            String trackingNumber,
            String lookupUrl
    ) {
        String safeOrder = escapeHtml(orderNumber);
        String safeCarrier = escapeHtml(carrier);
        String safeTracking = escapeHtml(trackingNumber);
        String subject = "Your Piece Has Shipped · " + safePlain(orderNumber) + " — YUEXI ATELIER";

        String bodyHtml = """
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1b2621;">
                  Your order <strong>%s</strong> has been dispatched with insured courier service.
                </p>
                <div style="margin:16px 0;padding:16px;background:#f7f4ed;border:1px solid #e7e2d8;border-radius:8px;">
                  <div style="font-size:13px;color:#647069;margin-bottom:4px;">Courier / 承运商</div>
                  <div style="font-size:15px;font-weight:600;color:#1b2621;margin-bottom:10px;">%s</div>
                  <div style="font-size:13px;color:#647069;margin-bottom:4px;">Tracking Number / 运单号</div>
                  <div style="font-family:monospace;font-size:15px;font-weight:600;color:#13382c;">%s</div>
                </div>
                %s
                """.formatted(
                safeOrder,
                safeCarrier,
                safeTracking,
                buildLookupButtonHtml(lookupUrl, "Track Order Details")
        );

        StringBuilder text = new StringBuilder();
        text.append("YUEXI ATELIER · 月溪玉轩\n\n")
                .append("Order Shipped: ").append(safePlain(orderNumber)).append("\n")
                .append("Courier: ").append(safePlain(carrier)).append("\n")
                .append("Tracking Number: ").append(safePlain(trackingNumber)).append("\n");
        if (lookupUrl != null && !lookupUrl.isBlank()) {
            text.append("\nOrder Lookup: ").append(lookupUrl).append("\n");
        }

        return new RenderedEmail(subject, wrapLayout("Shipment Dispatched", bodyHtml), text.toString());
    }

    public static RenderedEmail renderOrderRefunded(
            String orderNumber,
            long refundAmountCentsUsd,
            String reason,
            String lookupUrl
    ) {
        String safeOrder = escapeHtml(orderNumber);
        String amountStr = formatUsd(refundAmountCentsUsd);
        String safeReason = escapeHtml(reason == null || reason.isBlank() ? "Refund processed by studio" : reason);
        String subject = "Refund Processed · " + safePlain(orderNumber) + " — YUEXI ATELIER";

        String bodyHtml = """
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1b2621;">
                  A refund of <strong>%s</strong> has been issued for order <strong>%s</strong>.
                </p>
                <div style="margin:16px 0;padding:14px 16px;background:#f7f4ed;border-left:3px solid #8a6d3b;font-size:13px;line-height:1.6;color:#4a554f;">
                  <strong>Note:</strong> %s<br>
                  Depending on your bank or wallet provider, funds typically settle within 3–10 business days.
                </div>
                %s
                """.formatted(
                escapeHtml(amountStr),
                safeOrder,
                safeReason,
                buildLookupButtonHtml(lookupUrl, "View Order Summary")
        );

        StringBuilder text = new StringBuilder();
        text.append("YUEXI ATELIER · 月溪玉轩\n\n")
                .append("Refund Processed: ").append(safePlain(orderNumber)).append("\n")
                .append("Refund Amount: ").append(amountStr).append("\n")
                .append("Reason: ").append(safePlain(reason == null ? "" : reason)).append("\n");
        if (lookupUrl != null && !lookupUrl.isBlank()) {
            text.append("\nOrder Lookup: ").append(lookupUrl).append("\n");
        }

        return new RenderedEmail(subject, wrapLayout("Refund Issued", bodyHtml), text.toString());
    }

    private static String wrapLayout(String heading, String innerHtml) {
        return """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:24px 12px;background:#f3efe6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7e2d8;border-radius:12px;overflow:hidden;">
                    <div style="background:#13382c;padding:24px 28px;color:#f7f4ed;">
                      <div style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;opacity:0.85;">YUEXI ATELIER · 月溪玉轩</div>
                      <h1 style="margin:8px 0 0;font-size:22px;font-weight:500;">%s</h1>
                    </div>
                    <div style="padding:26px 28px;">
                      %s
                    </div>
                    <div style="padding:16px 28px;background:#faf8f3;border-top:1px solid #e7e2d8;font-size:12px;color:#647069;">
                      YUEXI ATELIER · Natural Jade &amp; Fine Jewelry · concierge@yuexiatelier.com
                    </div>
                  </div>
                </body>
                </html>
                """.formatted(escapeHtml(heading), innerHtml);
    }

    private static String buildLookupButtonHtml(String lookupUrl, String label) {
        if (lookupUrl == null || lookupUrl.isBlank()) {
            return "";
        }
        return """
                <div style="margin:22px 0 6px;">
                  <a href="%s" style="display:inline-block;background:#13382c;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px;font-weight:500;">%s</a>
                </div>
                """.formatted(escapeHtml(lookupUrl), escapeHtml(label));
    }

    private static String formatUsd(long cents) {
        BigDecimal dollars = BigDecimal.valueOf(cents, 2);
        return String.format(Locale.US, "$%,.2f USD", dollars);
    }

    private static String formatPresentmentNote(String currency, Long minorAmount) {
        if (currency == null || currency.isBlank() || "USD".equalsIgnoreCase(currency) || minorAmount == null) {
            return "";
        }
        BigDecimal major = BigDecimal.valueOf(minorAmount, 2).setScale(2, RoundingMode.HALF_UP);
        return currency.trim().toUpperCase(Locale.ROOT) + " " + major.toPlainString();
    }

    private static String safePlain(String value) {
        return value == null ? "" : value.replace("\r", " ").replace("\n", " ").trim();
    }

    public static String escapeHtml(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder out = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> out.append(c);
            }
        }
        return out.toString();
    }
}
