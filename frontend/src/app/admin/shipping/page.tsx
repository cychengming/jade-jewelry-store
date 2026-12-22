"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  MessageCircle,
  Save,
  Truck,
  UploadCloud,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/context/StoreContext";
import { ShippingZone, StoreContactSettings } from "@/lib/types";

export default function AdminShippingSettingsPage() {
  const {
    shippingZones,
    contactSettings,
    updateShippingZones,
    updateContactSettings,
  } = useStore();

  const [zones, setZones] = useState<ShippingZone[]>(() =>
    JSON.parse(JSON.stringify(shippingZones))
  );
  const [contact, setContact] = useState<StoreContactSettings>(() =>
    JSON.parse(JSON.stringify(contactSettings))
  );
  const [savedNotice, setSavedNotice] = useState("");
  const [errorNotice, setErrorNotice] = useState("");

  useEffect(() => {
    if (shippingZones.length > 0) {
      setZones(JSON.parse(JSON.stringify(shippingZones)));
    }
  }, [shippingZones]);

  useEffect(() => {
    setContact(JSON.parse(JSON.stringify(contactSettings)));
  }, [contactSettings]);

  const updateZone = (idx: number, patch: Partial<ShippingZone>) => {
    setZones((prev) =>
      prev.map((z, i) => (i === idx ? { ...z, ...patch } : z))
    );
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice("");
    try {
      await updateShippingZones(zones);
      setSavedNotice(
        "Shipping zones saved to PostgreSQL — Guest Checkout calculator updated immediately."
      );
      setTimeout(() => setSavedNotice(""), 3500);
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "Failed to save shipping zones."
      );
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice("");
    try {
      await updateContactSettings(contact);
      setSavedNotice(
        "WeChat QR & concierge contact settings saved to PostgreSQL — Product inquiry modal updated."
      );
      setTimeout(() => setSavedNotice(""), 3500);
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "Failed to save contact settings."
      );
    }
  };

  const handleQrUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setContact((prev) => ({
        ...prev,
        wechatQrCustomUrl: String(reader.result),
      }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <AdminShell>
      <div className="mx-auto max-w-5xl space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            SEA Shipping Zones & WhatsApp / WeChat Concierge
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure Mainland China → Southeast Asia flat-rate & free-over
            shipping rules in USD, plus your WhatsApp & WeChat QR inquiry modal.
          </p>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>{savedNotice}</span>
          </div>
        )}
        {errorNotice && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
            {errorNotice}
          </div>
        )}

        {/* Shipping Zones Form */}
        <form
          onSubmit={handleSaveShipping}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-jade-800" />
              <h2 className="text-base font-bold text-slate-900">
                Regional Shipping Zones (USD)
              </h2>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-jade-900 px-4 py-2 text-xs font-semibold text-white hover:bg-jade-800 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Shipping Rules</span>
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {zones.map((zone, idx) => (
              <div
                key={zone.code}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-jade-900/10 px-2 py-0.5 font-mono text-[11px] font-bold text-jade-900">
                      {zone.code}
                    </span>
                    <span className="ml-2 text-sm font-semibold text-slate-900">
                      {zone.nameEn}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      ({zone.nameZh})
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zone.enabled}
                      onChange={(e) =>
                        updateZone(idx, { enabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-jade-900"
                    />
                    <span>Enabled at Checkout</span>
                  </label>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500">
                      Flat Rate (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={Math.round(zone.flatRateCents / 100)}
                      onChange={(e) =>
                        updateZone(idx, {
                          flatRateCents: Number(e.target.value) * 100,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">
                      Free Shipping Over (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={Math.round(zone.freeThresholdCents / 100)}
                      onChange={(e) =>
                        updateZone(idx, {
                          freeThresholdCents: Number(e.target.value) * 100,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">
                      Est. Transit (EN)
                    </label>
                    <input
                      type="text"
                      value={zone.estimatedDaysEn}
                      onChange={(e) =>
                        updateZone(idx, { estimatedDaysEn: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">
                      Est. Transit (ZH)
                    </label>
                    <input
                      type="text"
                      value={zone.estimatedDaysZh}
                      onChange={(e) =>
                        updateZone(idx, { estimatedDaysZh: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </form>

        {/* WeChat QR & Concierge Contact Settings */}
        <form
          onSubmit={handleSaveContact}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">
                Seller WhatsApp & WeChat QR Concierge
              </h2>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-jade-900 px-4 py-2 text-xs font-semibold text-white hover:bg-jade-800 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Contact Settings</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="block font-medium text-slate-600">
                Seller WeChat ID
              </label>
              <input
                type="text"
                value={contact.wechatId}
                onChange={(e) =>
                  setContact({ ...contact, wechatId: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600">
                Concierge Email
              </label>
              <input
                type="email"
                value={contact.email}
                onChange={(e) =>
                  setContact({ ...contact, email: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600">
                WhatsApp / Direct Phone
              </label>
              <input
                type="text"
                value={contact.whatsapp}
                onChange={(e) =>
                  setContact({ ...contact, whatsapp: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600">
                Custom WeChat QR Image (Optional R2 Upload)
              </label>
              <div className="mt-1 flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Upload QR Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleQrUpload(e.target.files?.[0])}
                  />
                </label>
                {contact.wechatQrCustomUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setContact({ ...contact, wechatQrCustomUrl: undefined })
                    }
                    className="text-rose-600 hover:underline cursor-pointer"
                  >
                    Use Default QR
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-600">
                Default Inquiry Message (EN)
              </label>
              <textarea
                rows={2}
                value={contact.defaultInquiryEn}
                onChange={(e) =>
                  setContact({ ...contact, defaultInquiryEn: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600">
                Default Inquiry Message (ZH)
              </label>
              <textarea
                rows={2}
                value={contact.defaultInquiryZh}
                onChange={(e) =>
                  setContact({ ...contact, defaultInquiryZh: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
