import { Product } from "./types";

const CJK_REGEX = /[\u4e00-\u9fff]/;

export interface BilingualValidationReport {
  blockingForPublish: string[];
  warnings: string[];
  fieldIssues: {
    titleEn?: string;
    titleZh?: string;
    descriptionEn?: string;
    descriptionZh?: string;
  };
}

export function hasCjk(value: string): boolean {
  return CJK_REGEX.test(value);
}

export function validateProductBilingual(
  product: Product
): BilingualValidationReport {
  const blockingForPublish: string[] = [];
  const warnings: string[] = [];
  const fieldIssues: BilingualValidationReport["fieldIssues"] = {};

  const titleEn = product.titleEn.trim();
  const titleZh = product.titleZh.trim();
  const descEn = product.descriptionEn.trim();
  const descZh = product.descriptionZh.trim();

  // Required fields to Publish
  if (!titleEn) {
    blockingForPublish.push("English Title is required to publish.");
  }
  if (!titleZh) {
    blockingForPublish.push("Chinese Title (中文标题) is required to publish.");
  }
  if (!descEn) {
    blockingForPublish.push("English Description is required to publish.");
  }
  if (!descZh) {
    blockingForPublish.push(
      "Chinese Description (中文详情) is required to publish."
    );
  }
  if (!product.originEn.trim() || !product.originZh.trim()) {
    blockingForPublish.push(
      "Both English and Chinese Origin fields are required to publish."
    );
  }
  if (!product.gradeEn.trim() || !product.gradeZh.trim()) {
    blockingForPublish.push(
      "Both English and Chinese Grade/Treatment fields are required to publish."
    );
  }

  const hasPhoto = product.media.some((m) => m.mediaType === "IMAGE");
  if (!hasPhoto) {
    blockingForPublish.push("At least one 1:1 product photo is required.");
  }

  product.variants.forEach((v, idx) => {
    if (!v.sku.trim() || !v.labelEn.trim() || !v.labelZh.trim()) {
      blockingForPublish.push(
        `Variant #${idx + 1} needs SKU, English option label, and Chinese option label.`
      );
    }
    if (v.priceCentsUsd <= 0) {
      blockingForPublish.push(
        `Variant #${idx + 1} (${v.sku || "untitled"}) must have a USD price above $0.`
      );
    }
  });

  // Wrong-language & length warnings
  if (titleEn && hasCjk(titleEn)) {
    const msg =
      "Chinese characters detected in English Title — double-check you pasted into the right box.";
    fieldIssues.titleEn = msg;
    warnings.push(msg);
  } else if (titleEn.length > 60) {
    const msg = `English Title is ${titleEn.length} chars (recommended ≤ 60 so 2-line cards don't truncate).`;
    fieldIssues.titleEn = msg;
    warnings.push(msg);
  }

  if (titleZh && !hasCjk(titleZh)) {
    const msg =
      "No Chinese characters detected in Chinese Title — verify Chinese translation.";
    fieldIssues.titleZh = msg;
    warnings.push(msg);
  } else if (titleZh.length > 26) {
    const msg = `Chinese Title is ${titleZh.length} chars (recommended ≤ 26 字 for clean 2-line cards).`;
    fieldIssues.titleZh = msg;
    warnings.push(msg);
  }

  if (descEn && hasCjk(descEn)) {
    const msg =
      "Chinese characters detected inside English Description — remove mixed language before publishing.";
    fieldIssues.descriptionEn = msg;
    warnings.push(msg);
  } else if (descEn && descEn.length < 30) {
    const msg = "English Description is very short (< 30 chars).";
    fieldIssues.descriptionEn = msg;
    warnings.push(msg);
  }

  if (descZh && !hasCjk(descZh)) {
    const msg =
      "No Chinese characters detected inside Chinese Description — verify translation.";
    fieldIssues.descriptionZh = msg;
    warnings.push(msg);
  } else if (descZh && descZh.length < 15) {
    const msg = "Chinese Description is very short (< 15 字).";
    fieldIssues.descriptionZh = msg;
    warnings.push(msg);
  }

  if (product.originEn && hasCjk(product.originEn)) {
    warnings.push("Chinese characters detected in English Origin field.");
  }
  if (product.gradeEn && hasCjk(product.gradeEn)) {
    warnings.push("Chinese characters detected in English Grade field.");
  }

  return {
    blockingForPublish,
    warnings,
    fieldIssues,
  };
}
