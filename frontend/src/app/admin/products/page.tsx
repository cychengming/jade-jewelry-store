"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Pencil,
  Video,
  ShieldCheck,
  UploadCloud,
  CheckCircle2,
  Trash2,
  X,
  ExternalLink,
  Sparkles,
  Image as ImageIcon,
  PackageCheck,
  Search,
  Eye,
  AlertTriangle,
  FileEdit,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { InventoryModal } from "@/components/admin/InventoryModal";
import { ProductPreviewPanel } from "@/components/admin/ProductPreviewPanel";
import { Pagination } from "@/components/shared/Pagination";
import { validateProductBilingual } from "@/lib/product-validation";
import { useStore } from "@/context/StoreContext";
import {
  Product,
  ProductCategory,
  ProductMaterial,
  ProductStatus,
  ProductVariant,
} from "@/lib/types";
import { CATEGORY_LABELS, formatUsd, MATERIAL_LABELS } from "@/lib/i18n";
import { normalizeUploadedImage } from "@/lib/image-normalize";

const SAMPLE_STUDIO_IMAGES = [
  { label: "Imperial Jadeite Bangle", url: "/images/bangle-imperial.jpg" },
  { label: "Hetian White Jade Pendant", url: "/images/pendant-hetian.jpg" },
  { label: "18K Gold Jadeite Ring", url: "/images/ring-gold-jade.jpg" },
  { label: "Lavender Jadeite Earrings", url: "/images/earrings-lavender.jpg" },
  { label: "Apple-Green Gourd Necklace", url: "/images/necklace-gourd.jpg" },
  {
    label: "Floating Flower Bangle",
    url: "/images/bangle-floating-flower.jpg",
  },
];

function makeBlankProduct(): Product {
  const id = `prod-${Date.now()}`;
  return {
    id,
    slug: `new-jade-piece-${String(Date.now()).slice(-4)}`,
    titleEn: "",
    titleZh: "",
    descriptionEn: "",
    descriptionZh: "",
    category: "BANGLE",
    material: "BURMESE_JADEITE",
    originEn: "Kachin State, Myanmar",
    originZh: "缅甸老坑",
    gradeEn: "Natural Grade-A (Untreated)",
    gradeZh: "天然A货（无优化）",
    dimensionsText: "56.0 mm inner Ø × 12.0 mm W",
    weightGrams: 50.0,
    isUnique: true,
    status: "PUBLISHED",
    variants: [
      {
        id: `var-${Date.now()}-1`,
        sku: `YX-NEW-${String(Date.now()).slice(-3)}`,
        labelEn: "One-of-a-Kind",
        labelZh: "天然孤品仅此一件",
        priceCentsUsd: 240000,
        stockQty: 1,
        reservedQty: 0,
      },
    ],
    media: [
      {
        id: `med-${Date.now()}-img`,
        mediaType: "IMAGE",
        providerId: "r2/products/bangle-imperial.jpg",
        playbackUrl: "/images/bangle-imperial.jpg",
        thumbnailUrl: "/images/bangle-imperial.jpg",
        status: "READY",
        captionEn: "Studio Front View",
        captionZh: "自然光正面展示",
        sortOrder: 1,
      },
    ],
    certificate: {
      id: `cert-${Date.now()}`,
      certNumber: `NGTC-2026-${String(Math.floor(100000 + Math.random() * 899999))}`,
      issuerNameEn: "NGTC — National Gemstone Testing Center",
      issuerNameZh: "NGTC 国家珠宝玉石质量监督检验中心",
      issuedDate: "2026-12-20",
      imageUrl: "/images/certificate-ngtc.jpg",
      verifiedNoteEn: "Confirmed Natural Grade-A Jadeite with no polymer impregnation.",
      verifiedNoteZh: "检测结论：天然翡翠（A货），无任何酸洗注胶处理。",
    },
    createdAt: new Date().toISOString(),
  };
}

function AdminProductsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { products, saveProduct, updateProductStatus } = useStore();
  const handledNewParamRef = useRef(false);

  const [statusFilter, setStatusFilter] = useState<ProductStatus | "ALL">(
    "ALL"
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [editing, setEditing] = useState<Product | null>(null);
  const [editorTab, setEditorTab] = useState<"edit" | "preview">("edit");
  const [publishError, setPublishError] = useState<string[]>([]);
  const [inventoryTarget, setInventoryTarget] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);

  // Cloudflare Stream simulated direct upload state
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoStage, setVideoStage] = useState("");
  const [imageNotice, setImageNotice] = useState("");
  const [certNotice, setCertNotice] = useState("");
  const [savedToast, setSavedToast] = useState("");

  const closeEditor = () => {
    setEditing(null);
    if (searchParams.get("new") === "1") {
      router.replace("/admin/products");
    }
  };

  useEffect(() => {
    if (searchParams.get("new") === "1" && !handledNewParamRef.current) {
      handledNewParamRef.current = true;
      setEditing(makeBlankProduct());
      setIsNew(true);
    } else if (searchParams.get("new") !== "1") {
      handledNewParamRef.current = false;
    }
  }, [searchParams]);

  const filtered = products.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return [
      p.titleEn,
      p.titleZh,
      p.slug,
      p.certificate?.certNumber || "",
      ...p.variants.map((v) => v.sku),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const openCreate = () => {
    setEditing(makeBlankProduct());
    setEditorTab("edit");
    setPublishError([]);
    setIsNew(true);
    setVideoProgress(0);
    setVideoStage("");
    setImageNotice("");
    setCertNotice("");
  };

  const openEdit = (p: Product) => {
    setEditing(JSON.parse(JSON.stringify(p)) as Product);
    setEditorTab("edit");
    setPublishError([]);
    setIsNew(false);
    setVideoProgress(0);
    setVideoStage("");
    setImageNotice("");
    setCertNotice("");
  };

  const handleVideoUpload = async (file: File | undefined) => {
    if (!file || !editing || videoUploading) return;
    if (file.size > 200 * 1024 * 1024) {
      setVideoProgress(0);
      setVideoStage("Error: Video exceeds 200 MB limit.");
      return;
    }

    setVideoUploading(true);
    setVideoProgress(8);
    setVideoStage("1/3 Requesting Direct Creator Upload URL...");

    const primaryImg =
      editing.media.find((m) => m.mediaType === "IMAGE")?.thumbnailUrl ||
      "/images/bangle-imperial.jpg";

    try {
      const initRes = await fetch("/api/admin/media/video-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ maxDurationSeconds: 180 }),
      });

      if (!initRes.ok) {
        const errData = (await initRes.json().catch(() => ({}))) as {
          detail?: string;
          error?: string;
        };
        throw new Error(
          errData.detail ||
            errData.error ||
            "Failed to request Cloudflare Stream upload URL."
        );
      }

      const ticket = (await initRes.json()) as {
        mode: string;
        providerId: string;
        uploadUrl: string | null;
        publicUrl: string;
        thumbnailUrl: string | null;
      };

      if (ticket.mode === "CLOUDFLARE_STREAM" && ticket.uploadUrl) {
        setVideoProgress(12);
        setVideoStage(
          `2/3 Uploading ${file.name} directly from browser to Cloudflare Stream...`
        );

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", ticket.uploadUrl!);
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && evt.total > 0) {
              const pct = Math.min(95, Math.max(12, Math.round((evt.loaded / evt.total) * 83) + 12));
              setVideoProgress(pct);
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(
                new Error(
                  `Cloudflare Stream upload failed with HTTP ${xhr.status}.`
                )
              );
            }
          };
          xhr.onerror = () =>
            reject(new Error("Network error uploading video to Cloudflare Stream."));

          const formData = new FormData();
          formData.append("file", file);
          xhr.send(formData);
        });

        setVideoProgress(100);
        setVideoStage(
          "Uploaded to Cloudflare Stream — transcoding 1080p HLS (webhook will mark READY)."
        );

        const newVideo = {
          id: `med-vid-${Date.now()}`,
          mediaType: "VIDEO" as const,
          providerId: ticket.providerId,
          playbackUrl: ticket.publicUrl,
          thumbnailUrl: ticket.thumbnailUrl || primaryImg,
          status: "UPLOADING" as const,
          durationSeconds: 22,
          captionEn: `Studio 360° Intro Video (${file.name})`,
          captionZh: "自然光 360° 实拍品鉴视频",
          sortOrder: 0,
        };

        setEditing((prev) => {
          if (!prev) return prev;
          const withoutOldVideo = prev.media.filter(
            (m) => m.mediaType !== "VIDEO"
          );
          return {
            ...prev,
            media: [newVideo, ...withoutOldVideo],
          };
        });
      } else {
        setVideoProgress(100);
        setVideoStage(
          "Cloudflare Stream not configured — attached local daylight preview."
        );

        const newVideo = {
          id: `med-vid-${Date.now()}`,
          mediaType: "VIDEO" as const,
          providerId: ticket.providerId,
          playbackUrl: primaryImg,
          thumbnailUrl: primaryImg,
          status: "READY" as const,
          durationSeconds: 22,
          captionEn: `Studio 360° Intro Video (${file.name})`,
          captionZh: "自然光 360° 实拍品鉴视频",
          sortOrder: 0,
        };

        setEditing((prev) => {
          if (!prev) return prev;
          const withoutOldVideo = prev.media.filter(
            (m) => m.mediaType !== "VIDEO"
          );
          return {
            ...prev,
            media: [newVideo, ...withoutOldVideo],
          };
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload intro video.";
      setVideoProgress(0);
      setVideoStage(`Error: ${msg}`);
    } finally {
      setVideoUploading(false);
    }
  };

  const handleLocalImageUpload = async (
    file: File | undefined,
    target: "PRODUCT" | "CERT"
  ) => {
    if (!file || !editing) return;
    const setTargetNotice = target === "CERT" ? setCertNotice : setImageNotice;
    try {
      const mode = target === "CERT" ? "CERTIFICATE_4_3" : "PRODUCT_SQUARE";
      const normalized = await normalizeUploadedImage(file, mode);

      setTargetNotice("Requesting Cloudflare R2 upload URL...");
      const initRes = await fetch("/api/admin/media/image-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          folder: target === "CERT" ? "certificates" : "products",
          contentType: normalized.contentType,
          contentLengthBytes: normalized.blob.size,
        }),
      });

      if (!initRes.ok) {
        const errData = (await initRes.json().catch(() => ({}))) as {
          detail?: string;
          error?: string;
        };
        throw new Error(
          errData.detail || errData.error || "Unable to initialize image upload."
        );
      }

      const ticket = (await initRes.json()) as {
        mode: string;
        providerId: string;
        uploadUrl: string | null;
        publicUrl: string;
      };

      let finalUrl = normalized.dataUrl;
      let usedR2 = false;
      if (ticket.mode === "CLOUDFLARE_R2" && ticket.uploadUrl) {
        setTargetNotice("Uploading normalized image directly to Cloudflare R2...");
        const putRes = await fetch(ticket.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": normalized.contentType },
          body: normalized.blob,
        });
        if (!putRes.ok) {
          throw new Error(`Cloudflare R2 upload failed (HTTP ${putRes.status}).`);
        }
        finalUrl = ticket.publicUrl;
        usedR2 = true;
      }

      if (target === "CERT") {
        setEditing((prev) =>
          prev && prev.certificate
            ? {
                ...prev,
                certificate: {
                  ...prev.certificate,
                  imageUrl: finalUrl,
                },
              }
            : prev
        );
        setCertNotice(
          usedR2
            ? `Uploaded to Cloudflare R2 CDN (${normalized.width}×${normalized.height} · ${normalized.sizeKb} KB)`
            : `Auto-unified ${normalized.originalWidth}×${normalized.originalHeight} → ${normalized.width}×${normalized.height} · Stored inline (configure Cloudflare R2 for CDN)`
        );
      } else {
        setEditing((prev) => {
          if (!prev) return prev;
          const existingImages = prev.media.filter(
            (m) => m.mediaType === "IMAGE"
          );
          const newImg = {
            id: `med-img-${Date.now()}`,
            mediaType: "IMAGE" as const,
            providerId: ticket.providerId,
            playbackUrl: finalUrl,
            thumbnailUrl: finalUrl,
            status: "READY" as const,
            captionEn: `${file.name} (1024×1024 1:1)`,
            captionZh: "标准 1:1 实拍图",
            sortOrder: existingImages.length + 1,
          };
          const nextMedia =
            isNew &&
            existingImages.length === 1 &&
            existingImages[0].providerId.startsWith("r2/products/")
              ? [
                  ...prev.media.filter((m) => m.mediaType === "VIDEO"),
                  { ...newImg, sortOrder: 1 },
                ]
              : [...prev.media, newImg];
          return {
            ...prev,
            media: nextMedia,
          };
        });
        setImageNotice(
          usedR2
            ? `Uploaded to Cloudflare R2 CDN (${normalized.width}×${normalized.height} · ${normalized.sizeKb} KB)`
            : `Auto-cropped ${normalized.originalWidth}×${normalized.originalHeight} → ${normalized.width}×${normalized.height} · Stored inline (configure Cloudflare R2 for CDN)`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to process image.";
      setTargetNotice(`Error: ${msg}`);
    }
  };

  const handleToggleUnique = (unique: boolean) => {
    if (!editing) return;
    if (unique) {
      const first = editing.variants[0];
      setEditing({
        ...editing,
        isUnique: true,
        variants: [
          {
            ...first,
            labelEn: "One-of-a-Kind",
            labelZh: "天然孤品仅此一件",
            stockQty: 1,
          },
        ],
      });
    } else {
      setEditing({
        ...editing,
        isUnique: false,
        variants:
          editing.variants.length > 1
            ? editing.variants
            : [
                {
                  ...editing.variants[0],
                  labelEn: "US Size 6",
                  labelZh: "美码 6号",
                  stockQty: 3,
                },
                {
                  id: `var-${Date.now()}-2`,
                  sku: `${editing.variants[0].sku}-7`,
                  labelEn: "US Size 7",
                  labelZh: "美码 7号",
                  priceCentsUsd: editing.variants[0].priceCentsUsd,
                  stockQty: 3,
                  reservedQty: 0,
                },
              ],
      });
    }
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    if (!editing) return;
    const next = editing.variants.map((v, i) =>
      i === idx ? { ...v, ...patch } : v
    );
    setEditing({ ...editing, variants: next });
  };

  const validationReport = editing ? validateProductBilingual(editing) : null;

  const persistProduct = async (forcedStatus?: ProductStatus) => {
    if (!editing) return;
    const candidate: Product = forcedStatus
      ? { ...editing, status: forcedStatus }
      : editing;

    if (candidate.status === "PUBLISHED") {
      const report = validateProductBilingual(candidate);
      if (report.blockingForPublish.length > 0) {
        setPublishError(report.blockingForPublish);
        setEditorTab("edit");
        return;
      }
    }

    const cleanSlug =
      candidate.slug.trim() ||
      candidate.titleEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") ||
      `piece-${Date.now()}`;

    try {
      await saveProduct({ ...candidate, slug: cleanSlug }, isNew);
      setPublishError([]);
      setSavedToast(
        candidate.status === "DRAFT"
          ? `Saved "${candidate.titleEn || candidate.titleZh || cleanSlug}" as DRAFT in PostgreSQL (hidden from storefront).`
          : `Saved "${candidate.titleEn || cleanSlug}" to PostgreSQL — now live on both EN & 中文 storefronts!`
      );
      closeEditor();
      setTimeout(() => setSavedToast(""), 4500);
    } catch (err) {
      setPublishError([
        err instanceof Error
          ? err.message
          : "Failed to save product to PostgreSQL.",
      ]);
      setEditorTab("edit");
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void persistProduct();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Products, Intro Videos & Certificates
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage bilingual EN/ZH jade pieces, hybrid inventory (1/1 unique vs.
            variants), Cloudflare Stream videos, and NGTC/GIA certificates.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-jade-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-jade-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Product</span>
        </button>
      </div>

      {savedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Status Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "PUBLISHED", "SOLD_OUT", "DRAFT", "ARCHIVED"] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? "bg-jade-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st} (
                {st === "ALL"
                  ? products.length
                  : products.filter((p) => p.status === st).length}
                )
              </button>
            )
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by title, SKU, cert ID..."
            className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-jade-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Product Table — fixed container height + table-fixed colgroup prevents vertical or horizontal shift across pages */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div
          className="overflow-x-auto overflow-y-auto"
          style={{ height: `${44 + Math.min(pageSize, 10) * 84}px` }}
        >
          <table className="w-full min-w-[920px] table-fixed text-left text-xs">
            <colgroup>
              <col className="w-[31%]" />
              <col className="w-[18%]" />
              <col className="w-[10%]" />
              <col className="w-[15%]" />
              <col className="w-[11%]" />
              <col className="w-[15%]" />
            </colgroup>
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr className="h-[44px]">
                <th className="px-4 font-semibold">Piece (EN / ZH)</th>
                <th className="px-4 font-semibold">Inventory Model</th>
                <th className="px-4 font-semibold">Price (USD)</th>
                <th className="px-4 font-semibold">Media & Cert</th>
                <th className="px-4 font-semibold">Status</th>
                <th className="px-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-16 text-center text-sm text-slate-400"
                  >
                    No matching products found.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const thumb =
                    p.media.find((m) => m.mediaType === "IMAGE")
                      ?.thumbnailUrl ||
                    p.media[0]?.thumbnailUrl ||
                    "/images/bangle-imperial.jpg";
                  const hasVideo = p.media.some(
                    (m) => m.mediaType === "VIDEO" && m.status === "READY"
                  );
                  const totalStock = p.variants.reduce(
                    (s, v) => s + v.stockQty,
                    0
                  );
                  const totalReserved = p.variants.reduce(
                    (s, v) => s + v.reservedQty,
                    0
                  );
                  const totalAvailable = Math.max(0, totalStock - totalReserved);
                  const minPrice = Math.min(
                    ...p.variants.map((v) => v.priceCentsUsd)
                  );

                  return (
                    <tr key={p.id} className="h-[84px] hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={thumb}
                            alt={p.titleEn}
                            className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold text-slate-900">
                              {p.titleEn}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {p.titleZh}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-400">
                              {CATEGORY_LABELS[p.category].en} ·{" "}
                              {MATERIAL_LABELS[p.material].en}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {p.isUnique ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-full bg-jade-50 border border-jade-200 px-2.5 py-0.5 text-[11px] font-semibold text-jade-900">
                              <Sparkles className="h-3 w-3 shrink-0" />
                              Unique 1/1 · {totalAvailable}/{totalStock}
                            </span>
                            {totalReserved > 0 && (
                              <div className="text-[11px] font-semibold text-amber-700">
                                VIP Hold ({totalReserved} locked)
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                              {p.variants.length} Variants
                            </span>
                            <div className="text-[11px] text-slate-600">
                              Avail:{" "}
                              <strong className="text-slate-900">
                                {totalAvailable}
                              </strong>{" "}
                              / {totalStock}
                              {totalReserved > 0 && (
                                <span className="ml-1 font-semibold text-amber-700">
                                  ({totalReserved} held)
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {formatUsd(minPrice)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] ${
                              hasVideo
                                ? "text-emerald-700 font-medium"
                                : "text-slate-400"
                            }`}
                          >
                            <Video className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {hasVideo ? "Stream READY" : "No Intro Video"}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] ${
                              p.certificate
                                ? "text-jade-800 font-medium"
                                : "text-slate-400"
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {p.certificate
                                ? p.certificate.certNumber
                                : "No Certificate"}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <select
                          value={p.status}
                          onChange={(e) =>
                            updateProductStatus(
                              p.id,
                              e.target.value as ProductStatus
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 focus:border-jade-700 focus:outline-none"
                        >
                          <option value="PUBLISHED">PUBLISHED</option>
                          <option value="SOLD_OUT">SOLD_OUT</option>
                          <option value="DRAFT">DRAFT</option>
                          <option value="ARCHIVED">ARCHIVED</option>
                        </select>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInventoryTarget(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-jade-900/25 bg-jade-50 px-2.5 py-1.5 text-xs font-semibold text-jade-900 hover:bg-jade-100 cursor-pointer"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            <span>Stock</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-jade-700 hover:text-jade-900 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <Link
                            href={`/products/${p.slug}`}
                            target="_blank"
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-jade-900"
                            title="Preview on Storefront"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={safePage}
          pageSize={pageSize}
          totalItems={filtered.length}
          pageSizeOptions={[5, 10, 20]}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          variant="admin"
          itemLabelEn="products"
        />
      </div>

      {/* Dedicated Per-Product Inventory & VIP Hold Manager Modal */}
      {inventoryTarget && (
        <InventoryModal
          product={inventoryTarget}
          onClose={() => setInventoryTarget(null)}
          onSaved={(msg) => {
            setSavedToast(msg);
            setTimeout(() => setSavedToast(""), 4500);
          }}
        />
      )}

      {/* Product + Cloudflare Stream Video + Certificate Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={closeEditor}
          />
          <form
            onSubmit={handleSave}
            className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Modal Header + Edit / Customer Preview Tabs */}
            <div className="border-b border-slate-200 bg-slate-50 px-6 pt-4 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {isNew
                      ? "Add New Jade / Jewelry Piece"
                      : `Edit: ${editing.titleEn || editing.titleZh}`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Bilingual copy validation, hybrid variants, auto 1:1 photos
                    & live customer preview.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorTab("edit")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    editorTab === "edit"
                      ? "bg-jade-900 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  <span>1. Edit Content & Media</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab("preview")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    editorTab === "preview"
                      ? "bg-jade-900 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>2. Live Customer Preview (EN / 中文)</span>
                  {validationReport &&
                    validationReport.blockingForPublish.length +
                      validationReport.warnings.length >
                      0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          validationReport.blockingForPublish.length > 0
                            ? "bg-rose-500 text-white"
                            : "bg-amber-400 text-amber-950"
                        }`}
                      >
                        {validationReport.blockingForPublish.length +
                          validationReport.warnings.length}
                      </span>
                    )}
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {publishError.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                  <div className="font-bold">
                    Cannot publish yet — complete both EN & 中文 required fields
                    (or click &ldquo;Save as Draft&rdquo; below):
                  </div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px]">
                    {publishError.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {editorTab === "preview" && validationReport ? (
                <ProductPreviewPanel
                  product={editing}
                  report={validationReport}
                />
              ) : (
                <>
              {/* Bilingual Copy */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      English Title *
                    </label>
                    <span
                      className={`text-[10px] font-mono ${
                        editing.titleEn.length > 60
                          ? "font-bold text-amber-700"
                          : "text-slate-400"
                      }`}
                    >
                      {editing.titleEn.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={editing.titleEn}
                    onChange={(e) => {
                      setEditing({ ...editing, titleEn: e.target.value });
                      setPublishError([]);
                    }}
                    placeholder="e.g. Imperial Green Burmese Jadeite Pendant"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
                  />
                  {validationReport?.fieldIssues.titleEn && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{validationReport.fieldIssues.titleEn}</span>
                    </p>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Chinese Title (中文标题) *
                    </label>
                    <span
                      className={`text-[10px] font-mono ${
                        editing.titleZh.length > 26
                          ? "font-bold text-amber-700"
                          : "text-slate-400"
                      }`}
                    >
                      {editing.titleZh.length}/26 字
                    </span>
                  </div>
                  <input
                    type="text"
                    value={editing.titleZh}
                    onChange={(e) => {
                      setEditing({ ...editing, titleZh: e.target.value });
                      setPublishError([]);
                    }}
                    placeholder="例如：高冰帝王绿天然缅甸翡翠挂件"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
                  />
                  {validationReport?.fieldIssues.titleZh && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{validationReport.fieldIssues.titleZh}</span>
                    </p>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      English Description *
                    </label>
                    <span className="text-[10px] text-slate-400">
                      Line breaks preserved · Plain text
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={editing.descriptionEn}
                    onChange={(e) => {
                      setEditing({ ...editing, descriptionEn: e.target.value });
                      setPublishError([]);
                    }}
                    placeholder="Describe translucency, color, carving craft, and certificate..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs leading-relaxed focus:border-jade-700 focus:outline-none"
                  />
                  {validationReport?.fieldIssues.descriptionEn && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{validationReport.fieldIssues.descriptionEn}</span>
                    </p>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Chinese Description (中文详情) *
                    </label>
                    <span className="text-[10px] text-slate-400">
                      支持分段换行 · 纯文本安全展示
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={editing.descriptionZh}
                    onChange={(e) => {
                      setEditing({ ...editing, descriptionZh: e.target.value });
                      setPublishError([]);
                    }}
                    placeholder="描述玉质水头、色泽、雕工及鉴定证书细节..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs leading-relaxed focus:border-jade-700 focus:outline-none"
                  />
                  {validationReport?.fieldIssues.descriptionZh && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{validationReport.fieldIssues.descriptionZh}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Structured Specs */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Structured Specifications
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Category
                    </label>
                    <select
                      value={editing.category}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    >
                      {(
                        Object.keys(CATEGORY_LABELS) as Array<ProductCategory>
                      ).map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[c].en} / {CATEGORY_LABELS[c].zh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Material
                    </label>
                    <select
                      value={editing.material}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          material: e.target.value as ProductMaterial,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    >
                      {(
                        Object.keys(MATERIAL_LABELS) as Array<ProductMaterial>
                      ).map((m) => (
                        <option key={m} value={m}>
                          {MATERIAL_LABELS[m].en} / {MATERIAL_LABELS[m].zh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Weight (grams)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={editing.weightGrams}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          weightGrams: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Dimensions
                    </label>
                    <input
                      type="text"
                      value={editing.dimensionsText}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          dimensionsText: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Status
                    </label>
                    <select
                      value={editing.status}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          status: e.target.value as ProductStatus,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="SOLD_OUT">SOLD_OUT</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Origin (EN)
                    </label>
                    <input
                      type="text"
                      value={editing.originEn}
                      onChange={(e) =>
                        setEditing({ ...editing, originEn: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Origin (中文产地)
                    </label>
                    <input
                      type="text"
                      value={editing.originZh}
                      onChange={(e) =>
                        setEditing({ ...editing, originZh: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Grade / Treatment (EN)
                    </label>
                    <input
                      type="text"
                      value={editing.gradeEn}
                      onChange={(e) =>
                        setEditing({ ...editing, gradeEn: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Grade / Treatment (中文鉴定级别)
                    </label>
                    <input
                      type="text"
                      value={editing.gradeZh}
                      onChange={(e) =>
                        setEditing({ ...editing, gradeZh: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Hybrid Inventory Model */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Inventory Mode & Pricing (USD)
                  </h3>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleToggleUnique(true)}
                      className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                        editing.isUnique
                          ? "bg-jade-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      One-of-a-Kind (Stock = 1)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleUnique(false)}
                      className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                        !editing.isUnique
                          ? "bg-jade-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      Multi-Variant SKUs
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-12 gap-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <span className="col-span-3">SKU</span>
                    <span className="col-span-3">Option (EN)</span>
                    <span className="col-span-2">Option (ZH)</span>
                    <span className="col-span-2">Price (USD)</span>
                    <span className="col-span-2">On-Hand Stock</span>
                  </div>
                  {editing.variants.map((v, idx) => (
                    <div
                      key={v.id}
                      className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                    >
                      <input
                        type="text"
                        value={v.sku}
                        onChange={(e) =>
                          updateVariant(idx, { sku: e.target.value })
                        }
                        placeholder="SKU"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="text"
                        value={v.labelEn}
                        onChange={(e) =>
                          updateVariant(idx, { labelEn: e.target.value })
                        }
                        placeholder="Label EN (e.g. Size 7)"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={v.labelZh}
                        onChange={(e) =>
                          updateVariant(idx, { labelZh: e.target.value })
                        }
                        placeholder="规格中文"
                        className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                      <div className="col-span-2 flex items-center gap-1">
                        <span className="text-slate-400">$</span>
                        <input
                          type="number"
                          value={Math.round(v.priceCentsUsd / 100)}
                          onChange={(e) =>
                            updateVariant(idx, {
                              priceCentsUsd: Number(e.target.value) * 100,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          disabled={editing.isUnique}
                          value={v.stockQty}
                          onChange={(e) =>
                            updateVariant(idx, {
                              stockQty: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs disabled:bg-slate-100"
                        />
                        {!editing.isUnique && editing.variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                variants: editing.variants.filter(
                                  (_, i) => i !== idx
                                ),
                              })
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {!editing.isUnique && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          variants: [
                            ...editing.variants,
                            {
                              id: `var-${Date.now()}`,
                              sku: `${editing.variants[0]?.sku || "YX"}-${editing.variants.length + 1}`,
                              labelEn: "New Option",
                              labelZh: "新规格",
                              priceCentsUsd:
                                editing.variants[0]?.priceCentsUsd || 100000,
                              stockQty: 2,
                              reservedQty: 0,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-jade-800 hover:text-jade-950 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Variant Row (Ring Size / Chain Length)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Cloudflare Stream Direct Video Upload + R2 Photos */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Video Upload Card */}
                <div className="rounded-xl border border-jade-900/15 bg-jade-50/45 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-jade-950">
                      <Video className="h-4 w-4 text-jade-800" />
                      <span>Intro Video (Cloudflare Stream)</span>
                    </h3>
                    {(() => {
                      const vid = editing.media.find((m) => m.mediaType === "VIDEO");
                      if (!vid) return null;
                      if (vid.status === "UPLOADING") {
                        return (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            TRANSCODING
                          </span>
                        );
                      }
                      if (vid.status === "FAILED") {
                        return (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            FAILED
                          </span>
                        );
                      }
                      return (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          HLS READY
                        </span>
                      );
                    })()}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Direct browser upload via signed Stream URL (up to 200 MB .mov /
                    .mp4 / .webm bypasses Spring Boot memory).
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-jade-900 px-3 py-2 text-xs font-medium text-white hover:bg-jade-800">
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span>
                        {videoUploading ? "Uploading..." : "Upload .mov / .mp4"}
                      </span>
                      <input
                        type="file"
                        disabled={videoUploading}
                        accept="video/mp4,video/quicktime,video/webm"
                        className="hidden"
                        onChange={(e) => {
                          void handleVideoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {(videoUploading || videoStage) && (
                    <div className="mt-3 rounded-lg bg-white p-2.5 border border-jade-900/10">
                      <div className="flex justify-between text-[11px] font-medium text-jade-900">
                        <span className="truncate pr-2">{videoStage}</span>
                        <span>{videoProgress}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-jade-700 transition-all duration-300"
                          style={{ width: `${videoProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Product Photo Picker / Auto-Unified 1:1 R2 Upload */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                      <ImageIcon className="h-4 w-4 text-slate-600" />
                      <span>Product Photos (Auto 1024×1024 · 1:1)</span>
                    </h3>
                    <label className="cursor-pointer rounded-lg bg-jade-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-jade-800">
                      + Upload Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          void handleLocalImageUpload(
                            e.target.files?.[0],
                            "PRODUCT"
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Any uploaded photo (portrait or landscape) is automatically
                    center-cropped and compressed to a uniform{" "}
                    <strong>1024×1024 (1:1)</strong> JPEG before upload.
                  </p>

                  {imageNotice && (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900">
                      {imageNotice}
                    </div>
                  )}

                  {/* Currently Attached Product Photos Preview */}
                  <div className="mt-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Attached Photos (1:1 Preview)
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {editing.media
                        .filter((m) => m.mediaType === "IMAGE")
                        .map((m, idx) => (
                          <div
                            key={m.id}
                            className="group relative h-16 w-16 overflow-hidden rounded-lg border-2 border-jade-900/25 bg-white"
                          >
                            <img
                              src={m.thumbnailUrl}
                              alt={m.captionEn || "Product photo"}
                              className="h-full w-full object-cover"
                            />
                            {idx === 0 && (
                              <span className="absolute bottom-0 inset-x-0 bg-jade-950/80 py-0.5 text-center text-[9px] font-semibold text-gold-200">
                                Cover
                              </span>
                            )}
                            {editing.media.filter((x) => x.mediaType === "IMAGE")
                              .length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditing({
                                    ...editing,
                                    media: editing.media.filter(
                                      (x) => x.id !== m.id
                                    ),
                                  })
                                }
                                className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                                title="Remove photo"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Studio Presets */}
                  <div className="mt-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Or Pick Studio Preset (1024×1024)
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {SAMPLE_STUDIO_IMAGES.map((img) => (
                        <button
                          key={img.url}
                          type="button"
                          onClick={() => {
                            setEditing({
                              ...editing,
                              media: [
                                ...editing.media.filter(
                                  (m) => m.mediaType === "VIDEO"
                                ),
                                {
                                  id: `med-img-${Date.now()}`,
                                  mediaType: "IMAGE",
                                  providerId: `r2${img.url}`,
                                  playbackUrl: img.url,
                                  thumbnailUrl: img.url,
                                  status: "READY",
                                  captionEn: img.label,
                                  captionZh: img.label,
                                  sortOrder: 1,
                                },
                              ],
                            });
                            setImageNotice(
                              `Selected uniform 1024×1024 studio photo: ${img.label}`
                            );
                          }}
                          className="h-10 w-10 overflow-hidden rounded-lg border border-slate-300 hover:border-jade-700 cursor-pointer"
                          title={img.label}
                        >
                          <img
                            src={img.url}
                            alt={img.label}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Authenticity Certificate Card */}
              {editing.certificate && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                      <ShieldCheck className="h-4 w-4 text-jade-700" />
                      <span>Authenticity Certificate (R2 Image + Lab ID)</span>
                    </h3>
                    <label className="cursor-pointer text-xs font-semibold text-jade-800 hover:underline">
                      Replace Certificate Photo (Auto 4:3)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          void handleLocalImageUpload(
                            e.target.files?.[0],
                            "CERT"
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {certNotice && (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900">
                      {certNotice}
                    </div>
                  )}
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <img
                        src={editing.certificate.imageUrl}
                        alt="Certificate preview"
                        className="h-24 w-full rounded-lg border border-slate-200 object-cover"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:col-span-9 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Certificate Number
                        </label>
                        <input
                          type="text"
                          value={editing.certificate.certNumber}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              certificate: {
                                ...editing.certificate!,
                                certNumber: e.target.value,
                              },
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Issuing Lab (EN)
                        </label>
                        <input
                          type="text"
                          value={editing.certificate.issuerNameEn}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              certificate: {
                                ...editing.certificate!,
                                issuerNameEn: e.target.value,
                              },
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() =>
                  setEditorTab(editorTab === "edit" ? "preview" : "edit")
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-jade-900 hover:bg-jade-50 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>
                  {editorTab === "edit"
                    ? "Preview EN / 中文 Storefront"
                    : "Back to Edit Fields"}
                </span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => persistProduct("DRAFT")}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-jade-900 px-5 py-2 text-xs font-semibold text-white hover:bg-jade-800 cursor-pointer"
                >
                  {editing.status === "PUBLISHED"
                    ? isNew
                      ? "Publish to Storefront"
                      : "Save & Keep Published"
                    : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <AdminShell>
      <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading products...</div>}>
        <AdminProductsInner />
      </Suspense>
    </AdminShell>
  );
}
