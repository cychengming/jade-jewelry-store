export interface NormalizedImageResult {
  dataUrl: string;
  blob: Blob;
  contentType: "image/jpeg";
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  sizeKb: number;
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input limit

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = /data:([^;]+);/.exec(header || "");
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Normalizes any admin-uploaded image before saving / uploading to Cloudflare R2:
 * - PRODUCT_SQUARE: Center-crops any aspect ratio into an exact 1024x1024 (1:1) JPEG.
 * - CERTIFICATE_4_3: Fits full certificate cleanly into 1200x900 (4:3) without cropping lab text.
 */
export async function normalizeUploadedImage(
  file: File,
  mode: "PRODUCT_SQUARE" | "CERTIFICATE_4_3"
): Promise<NormalizedImageResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      "Unsupported image format. Please upload JPG, PNG, or WebP."
    );
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error("Image exceeds 15 MB limit. Please select a smaller file.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode image file."));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    let outW: number;
    let outH: number;
    let quality: number;

    if (mode === "PRODUCT_SQUARE") {
      // Exact 1024x1024 (1:1) center-cover crop
      outW = 1024;
      outH = 1024;
      quality = 0.9;
      canvas.width = outW;
      canvas.height = outH;

      const side = Math.min(srcW, srcH);
      const sx = (srcW - side) / 2;
      const sy = (srcH - side) / 2;
      ctx.fillStyle = "#f3efe7";
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, outW, outH);
    } else {
      // Exact 1200x900 (4:3) letterboxed contain so zero certificate text is cut off
      outW = 1200;
      outH = 900;
      quality = 0.92;
      canvas.width = outW;
      canvas.height = outH;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      const scale = Math.min(outW / srcW, outH / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (outW - drawW) / 2;
      const dy = (outH - drawH) / 2;
      ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH);
    }

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const blob =
      (await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
      )) ?? dataUrlToBlob(dataUrl);

    return {
      dataUrl,
      blob,
      contentType: "image/jpeg",
      width: outW,
      height: outH,
      originalWidth: srcW,
      originalHeight: srcH,
      sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
