package com.yuexi.jadestore.config;

import java.util.regex.Pattern;

/**
 * Plain-text sanitization for all customer-facing jewelry copy (Section 6.4 of blueprint):
 * strips HTML/script tags, removes control characters, normalizes line endings, and trims whitespace.
 */
public final class TextSanitizer {

    private static final Pattern SCRIPT_OR_STYLE = Pattern.compile(
            "<(script|style)[^>]*>.*?</\\1>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern ANY_HTML_TAG = Pattern.compile("<[^>]+>");
    private static final Pattern CONTROL_CHARS = Pattern.compile("[\\p{Cntrl}&&[^\\n\\t]]");
    private static final Pattern EXCESS_BLANK_LINES = Pattern.compile("\\n{3,}");

    private TextSanitizer() {}

    public static String sanitizeSingleLine(String input) {
        if (input == null) {
            return "";
        }
        String cleaned = stripHtmlAndControls(input)
                .replace('\n', ' ')
                .replace('\t', ' ')
                .replaceAll("\\s{2,}", " ")
                .trim();
        return cleaned;
    }

    public static String sanitizeMultiLine(String input) {
        if (input == null) {
            return "";
        }
        String cleaned = stripHtmlAndControls(input);
        return EXCESS_BLANK_LINES.matcher(cleaned).replaceAll("\n\n").trim();
    }

    private static String stripHtmlAndControls(String raw) {
        String normalized = raw.replace("\r\n", "\n").replace("\r", "\n");
        String noScripts = SCRIPT_OR_STYLE.matcher(normalized).replaceAll("");
        String noTags = ANY_HTML_TAG.matcher(noScripts).replaceAll("");
        return CONTROL_CHARS.matcher(noTags).replaceAll("");
    }
}
