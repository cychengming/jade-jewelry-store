"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Locale } from "@/lib/types";

interface PaginationProps {
  page: number; // 1-based
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  locale?: Locale;
  variant?: "store" | "admin";
  itemLabelEn?: string;
  itemLabelZh?: string;
}

function getVisiblePages(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  pageSizeOptions = [6, 9, 12],
  onPageChange,
  onPageSizeChange,
  locale = "en",
  variant = "store",
  itemLabelEn = "items",
  itemLabelZh = "项",
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  const visiblePages = getVisiblePages(safePage, totalPages);
  const isStore = variant === "store";

  return (
    <div
      className={`flex flex-col items-center justify-between gap-3 sm:flex-row ${
        isStore
          ? "mt-10 rounded-2xl border border-stone-warm bg-white px-5 py-3.5 shadow-2xs"
          : "border-t border-slate-200 bg-slate-50/70 px-4 py-3"
      }`}
    >
      {/* Left summary + page size */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted tabular-nums">
        <span>
          {locale === "zh"
            ? `显示第 ${startIdx}–${endIdx} 条，共 ${totalItems} ${itemLabelZh}`
            : `Showing ${startIdx}–${endIdx} of ${totalItems} ${itemLabelEn}`}
        </span>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>{locale === "zh" ? "每页" : "Per page"}</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className={`rounded-lg border px-2 py-1 text-xs font-medium focus:outline-none ${
                isStore
                  ? "border-stone-warm bg-alabaster text-ink focus:border-jade-700"
                  : "border-slate-200 bg-white text-slate-700 focus:border-jade-700"
              }`}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Right page buttons */}
      <nav
        className="flex items-center gap-1"
        aria-label="Pagination"
      >
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
            isStore
              ? "border-stone-warm bg-alabaster/70 text-ink hover:border-jade-700 hover:bg-jade-50"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {locale === "zh" ? "上一页" : "Prev"}
          </span>
        </button>

        {visiblePages.map((p, idx) =>
          p === "..." ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-2 text-xs text-ink-muted"
            >
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === safePage ? "page" : undefined}
              className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                p === safePage
                  ? "bg-jade-900 text-white shadow-2xs"
                  : isStore
                    ? "text-ink hover:bg-parchment"
                    : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
            isStore
              ? "border-stone-warm bg-alabaster/70 text-ink hover:border-jade-700 hover:bg-jade-50"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          <span className="hidden sm:inline">
            {locale === "zh" ? "下一页" : "Next"}
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}
