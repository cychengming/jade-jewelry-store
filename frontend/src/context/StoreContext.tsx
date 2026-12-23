"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  AuditLogEntry,
  CartItem,
  Locale,
  Order,
  PaymentMethodType,
  Product,
  ShippingAddress,
  ShippingZone,
  ShippingZoneCode,
  StoreContactSettings,
} from "@/lib/types";

const CLIENT_PREFS_KEY = "yuexi_jade_client_prefs_v1";

const DEFAULT_CONTACT_SETTINGS: StoreContactSettings = {
  storeNameEn: "YUEXI ATELIER",
  storeNameZh: "月溪玉轩",
  wechatId: "YuexiJade_Concierge",
  wechatQrLabelEn: "Scan to add our Chief Gemologist on WeChat",
  wechatQrLabelZh: "微信扫码添加主理人，获取自然光视频与私人定制",
  whatsapp: "+65 8812 9688",
  email: "concierge@yuexiatelier.com",
  defaultInquiryEn:
    "Hello, I would like to view additional natural daylight video or inquire about this jade piece.",
  defaultInquiryZh: "您好，我想了解更多关于这件玉石的自然光细节视频或咨询价格。",
};

interface ClientPrefs {
  locale: Locale;
  cart: CartItem[];
}

interface StoreState {
  locale: Locale;
  products: Product[];
  cart: CartItem[];
  orders: Order[];
  shippingZones: ShippingZone[];
  contactSettings: StoreContactSettings;
  auditLogs: AuditLogEntry[];
}

export interface CheckoutSessionResult {
  order: Order;
  checkoutUrl: string | null;
  reservationExpiresAt: string;
  mode: "AIRWALLEX_LIVE" | "LOCAL_SANDBOX";
}

interface StoreContextValue extends StoreState {
  hydrated: boolean;
  loadingCatalog: boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wechatModalProduct: Product | null;
  openWechatModal: (product?: Product | null) => void;
  closeWechatModal: () => void;
  wechatModalOpen: boolean;
  setLocale: (locale: Locale) => void;
  addToCart: (productId: string, variantId: string, qty?: number) => void;
  updateCartQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  calculateShippingCents: (
    subtotalCents: number,
    zoneCode: ShippingZoneCode
  ) => number;
  createCheckoutSession: (payload: {
    customerEmail: string;
    shippingZoneCode: ShippingZoneCode;
    shippingAddress: ShippingAddress;
    paymentMethodType: PaymentMethodType;
  }) => Promise<CheckoutSessionResult>;
  confirmSandboxPayment: (payload: {
    orderNumber: string;
    lookupToken: string;
    paymentMethodType: PaymentMethodType;
  }) => Promise<Order>;
  cancelSandboxPayment: (payload: {
    orderNumber: string;
    lookupToken: string;
  }) => Promise<void>;
  saveProduct: (product: Product, isNew: boolean) => Promise<void>;
  updateProductStatus: (
    productId: string,
    status: Product["status"]
  ) => Promise<void>;
  adjustInventory: (payload: {
    productId: string;
    updates: Array<{
      variantId: string;
      stockQty: number;
      reservedQty: number;
    }>;
    reason: string;
    note?: string;
  }) => Promise<void>;
  shipOrder: (
    orderId: string,
    carrier: string,
    trackingNumber: string
  ) => Promise<void>;
  refundOrder: (
    orderId: string,
    refundAmountCents: number,
    restockItems: boolean,
    reason: string
  ) => Promise<void>;
  updateShippingZones: (zones: ShippingZone[]) => Promise<void>;
  updateContactSettings: (settings: StoreContactSettings) => Promise<void>;
  refreshFromServer: () => Promise<void>;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function mapStoreSettings(raw: Record<string, string>): StoreContactSettings {
  return {
    storeNameEn: raw.store_name_en || DEFAULT_CONTACT_SETTINGS.storeNameEn,
    storeNameZh: raw.store_name_zh || DEFAULT_CONTACT_SETTINGS.storeNameZh,
    wechatId: raw.wechat_id || DEFAULT_CONTACT_SETTINGS.wechatId,
    wechatQrLabelEn: DEFAULT_CONTACT_SETTINGS.wechatQrLabelEn,
    wechatQrLabelZh: DEFAULT_CONTACT_SETTINGS.wechatQrLabelZh,
    wechatQrCustomUrl: raw.wechat_qr_custom_url || undefined,
    whatsapp: raw.whatsapp || DEFAULT_CONTACT_SETTINGS.whatsapp,
    email: raw.email || DEFAULT_CONTACT_SETTINGS.email,
    defaultInquiryEn:
      raw.default_inquiry_en || DEFAULT_CONTACT_SETTINGS.defaultInquiryEn,
    defaultInquiryZh:
      raw.default_inquiry_zh || DEFAULT_CONTACT_SETTINGS.defaultInquiryZh,
  };
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      detail?: string;
      error?: string;
      errors?: string[];
    };
    if (body.errors && body.errors.length > 0) {
      return body.errors.join(" ");
    }
    return body.detail || body.error || fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute =
    Boolean(pathname?.startsWith("/admin")) && pathname !== "/admin/login";

  const [state, setState] = useState<StoreState>({
    locale: "en",
    products: [],
    cart: [],
    orders: [],
    shippingZones: [],
    contactSettings: DEFAULT_CONTACT_SETTINGS,
    auditLogs: [],
  });
  const [hydrated, setHydrated] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [wechatModalOpen, setWechatModalOpen] = useState(false);
  const [wechatModalProduct, setWechatModalProduct] = useState<Product | null>(
    null
  );

  // 1. Load only client preferences (locale + cart) from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CLIENT_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ClientPrefs>;
        setState((prev) => ({
          ...prev,
          locale: parsed.locale === "zh" ? "zh" : "en",
          cart: Array.isArray(parsed.cart) ? parsed.cart : [],
        }));
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // 2. Persist only locale + cart to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const prefs: ClientPrefs = { locale: state.locale, cart: state.cart };
      window.localStorage.setItem(CLIENT_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota errors
    }
  }, [state.locale, state.cart, hydrated]);

  // 3. Sync document lang, title, and cookie
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = state.locale === "zh" ? "zh-CN" : "en";
    document.title =
      state.locale === "zh"
        ? "月溪玉轩 | 天然高货翡翠 · 传世珠宝"
        : "YUEXI ATELIER | Fine Natural Jade & Heirloom Jewelry";
    document.cookie = `yuexi_locale=${state.locale}; path=/; max-age=31536000; SameSite=Lax`;
  }, [state.locale, hydrated]);

  // 4. Fetch live data from Spring Boot + PostgreSQL
  const loadPublicData = useCallback(async () => {
    try {
      const [prodRes, zoneRes, settingsRes] = await Promise.all([
        fetch("/api/v1/products?size=50&includeSoldArchive=true", {
          cache: "no-store",
        }),
        fetch("/api/v1/shipping-zones", { cache: "no-store" }),
        fetch("/api/v1/store-settings", { cache: "no-store" }),
      ]);

      const prodData = prodRes.ok
        ? ((await prodRes.json()) as { items?: Product[] })
        : null;
      const zoneData = zoneRes.ok
        ? ((await zoneRes.json()) as ShippingZone[])
        : null;
      const settingsData = settingsRes.ok
        ? ((await settingsRes.json()) as Record<string, string>)
        : null;

      setState((prev) => ({
        ...prev,
        products: prodData?.items ?? prev.products,
        shippingZones: zoneData ?? prev.shippingZones,
        contactSettings: settingsData
          ? mapStoreSettings(settingsData)
          : prev.contactSettings,
      }));
    } catch (err) {
      console.error("Failed to load catalog from backend:", err);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      const [prodRes, orderRes, auditRes, zoneRes] = await Promise.all([
        fetch("/api/admin/products?size=50", {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/admin/orders?size=50", {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/admin/audit-logs?size=50", {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/admin/settings/shipping", {
          credentials: "include",
          cache: "no-store",
        }),
      ]);

      const prodData = prodRes.ok
        ? ((await prodRes.json()) as { items?: Product[] })
        : null;
      const orderData = orderRes.ok
        ? ((await orderRes.json()) as { items?: Order[] })
        : null;
      const auditRaw = auditRes.ok
        ? ((await auditRes.json()) as
            | AuditLogEntry[]
            | { items?: AuditLogEntry[] })
        : null;
      const auditData = Array.isArray(auditRaw)
        ? auditRaw
        : auditRaw?.items ?? null;
      const zoneData = zoneRes.ok
        ? ((await zoneRes.json()) as ShippingZone[])
        : null;

      setState((prev) => ({
        ...prev,
        products: prodData?.items ?? prev.products,
        orders: orderData?.items ?? prev.orders,
        auditLogs: auditData ?? prev.auditLogs,
        shippingZones: zoneData ?? prev.shippingZones,
      }));
    } catch (err) {
      console.error("Failed to load admin data from backend:", err);
    }
  }, []);

  const refreshFromServer = useCallback(async () => {
    await loadPublicData();
    if (isAdminRoute) {
      await loadAdminData();
    }
  }, [isAdminRoute, loadPublicData, loadAdminData]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    if (isAdminRoute) {
      void loadAdminData();
    }
  }, [isAdminRoute, loadAdminData]);

  const setLocale = (locale: Locale) => {
    setState((prev) => ({ ...prev, locale }));
  };

  const openWechatModal = (product?: Product | null) => {
    setWechatModalProduct(product ?? null);
    setWechatModalOpen(true);
  };

  const closeWechatModal = () => {
    setWechatModalOpen(false);
  };

  const addToCart = (productId: string, variantId: string, qty = 1) => {
    setState((prev) => {
      const product = prev.products.find((p) => p.id === productId);
      const variant = product?.variants.find((v) => v.id === variantId);
      const available = variant
        ? Math.max(0, variant.stockQty - variant.reservedQty)
        : 0;
      if (!product || !variant || available <= 0) return prev;

      const existing = prev.cart.find((c) => c.variantId === variantId);
      const maxAllowed = product.isUnique ? 1 : available;
      let nextCart: CartItem[];

      if (existing) {
        const nextQty = Math.min(maxAllowed, existing.quantity + qty);
        nextCart = prev.cart.map((c) =>
          c.variantId === variantId ? { ...c, quantity: nextQty } : c
        );
      } else {
        nextCart = [
          ...prev.cart,
          { productId, variantId, quantity: Math.min(maxAllowed, qty) },
        ];
      }
      return { ...prev, cart: nextCart };
    });
    setCartOpen(true);
  };

  const updateCartQty = (variantId: string, qty: number) => {
    setState((prev) => {
      if (qty <= 0) {
        return {
          ...prev,
          cart: prev.cart.filter((c) => c.variantId !== variantId),
        };
      }
      const item = prev.cart.find((c) => c.variantId === variantId);
      if (!item) return prev;
      const product = prev.products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === variantId);
      if (!product || !variant) return prev;

      const available = Math.max(0, variant.stockQty - variant.reservedQty);
      const maxAllowed = product.isUnique ? Math.min(1, available) : available;
      return {
        ...prev,
        cart: prev.cart.map((c) =>
          c.variantId === variantId
            ? { ...c, quantity: Math.min(maxAllowed, qty) }
            : c
        ),
      };
    });
  };

  const removeFromCart = (variantId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((c) => c.variantId !== variantId),
    }));
  };

  const clearCart = () => {
    setState((prev) => ({ ...prev, cart: [] }));
  };

  const calculateShippingCents = (
    subtotalCents: number,
    zoneCode: ShippingZoneCode
  ) => {
    const zone = state.shippingZones.find((z) => z.code === zoneCode);
    if (!zone || !zone.enabled) return 0;
    if (subtotalCents >= zone.freeThresholdCents) return 0;
    return zone.flatRateCents;
  };

  const createCheckoutSession = async (payload: {
    customerEmail: string;
    shippingZoneCode: ShippingZoneCode;
    shippingAddress: ShippingAddress;
    paymentMethodType: PaymentMethodType;
  }): Promise<CheckoutSessionResult> => {
    const res = await fetch("/api/v1/checkout/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerEmail: payload.customerEmail,
        shippingZoneCode: payload.shippingZoneCode,
        shippingAddress: payload.shippingAddress,
        paymentMethodType: payload.paymentMethodType,
        acceptedCustomsDap: true,
        items: state.cart.map((ci) => ({
          variantId: ci.variantId,
          quantity: ci.quantity,
        })),
      }),
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(
          res,
          "Unable to reserve inventory for checkout."
        )
      );
    }

    const session = (await res.json()) as CheckoutSessionResult;
    await loadPublicData();
    return session;
  };

  const confirmSandboxPayment = async (payload: {
    orderNumber: string;
    lookupToken: string;
    paymentMethodType: PaymentMethodType;
  }): Promise<Order> => {
    const res = await fetch("/api/v1/checkout/sandbox-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Payment confirmation failed.")
      );
    }

    const paidOrder = (await res.json()) as Order;
    setState((prev) => ({
      ...prev,
      cart: [],
      orders: [paidOrder, ...prev.orders.filter((o) => o.id !== paidOrder.id)],
    }));
    await loadPublicData();
    return paidOrder;
  };

  const cancelSandboxPayment = async (payload: {
    orderNumber: string;
    lookupToken: string;
  }): Promise<void> => {
    await fetch("/api/v1/checkout/sandbox-cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => undefined);
    await loadPublicData();
  };

  const saveProduct = async (product: Product, isNew: boolean) => {
    const body = {
      slug: product.slug,
      titleEn: product.titleEn,
      titleZh: product.titleZh,
      descriptionEn: product.descriptionEn,
      descriptionZh: product.descriptionZh,
      category: product.category,
      material: product.material,
      originEn: product.originEn,
      originZh: product.originZh,
      gradeEn: product.gradeEn,
      gradeZh: product.gradeZh,
      dimensionsText: product.dimensionsText,
      weightGrams: product.weightGrams,
      isUnique: product.isUnique,
      status: product.status,
      featured: Boolean(product.featured),
      variants: product.variants.map((v) => ({
        sku: v.sku,
        labelEn: v.labelEn,
        labelZh: v.labelZh,
        priceCentsUsd: v.priceCentsUsd,
        stockQty: v.stockQty,
      })),
      media: product.media.map((m, idx) => ({
        mediaType: m.mediaType,
        providerId: m.providerId || null,
        playbackUrl: m.playbackUrl,
        thumbnailUrl: m.thumbnailUrl,
        status: m.status || "READY",
        durationSeconds: m.durationSeconds ?? null,
        captionEn: m.captionEn || "",
        captionZh: m.captionZh || "",
        sortOrder: m.sortOrder ?? idx,
      })),
      certificate: product.certificate
        ? {
            certNumber: product.certificate.certNumber,
            issuerNameEn: product.certificate.issuerNameEn,
            issuerNameZh: product.certificate.issuerNameZh,
            issuedDate: product.certificate.issuedDate,
            imageUrl: product.certificate.imageUrl,
            verifiedNoteEn: product.certificate.verifiedNoteEn,
            verifiedNoteZh: product.certificate.verifiedNoteZh,
          }
        : null,
    };

    const url = isNew
      ? "/api/admin/products"
      : `/api/admin/products/${product.id}`;
    const res = await fetch(url, {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Failed to save product to database.")
      );
    }

    await loadAdminData();
  };

  const updateProductStatus = async (
    productId: string,
    status: Product["status"]
  ) => {
    const res = await fetch(`/api/admin/products/${productId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Failed to update product status.")
      );
    }
    await loadAdminData();
  };

  const adjustInventory = async (payload: {
    productId: string;
    updates: Array<{
      variantId: string;
      stockQty: number;
      reservedQty: number;
    }>;
    reason: string;
    note?: string;
  }) => {
    const targetProduct = state.products.find((p) => p.id === payload.productId);
    const res = await fetch(`/api/admin/products/${payload.productId}/inventory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        updates: payload.updates.map((u) => {
          const matchedVariant = targetProduct?.variants.find(
            (v) => v.id === u.variantId
          );
          return {
            variantId: u.variantId,
            targetStockQty: u.stockQty,
            targetReservedQty: u.reservedQty,
            expectedVersion: matchedVariant?.version ?? 0,
          };
        }),
        reason: payload.reason,
        note: payload.note || "",
      }),
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Failed to adjust inventory.")
      );
    }
    await loadAdminData();
  };

  const shipOrder = async (
    orderId: string,
    carrier: string,
    trackingNumber: string
  ) => {
    const res = await fetch(`/api/admin/orders/${orderId}/ship`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ trackingCarrier: carrier, trackingNumber }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, "Failed to ship order."));
    }
    await loadAdminData();
  };

  const refundOrder = async (
    orderId: string,
    refundAmountCents: number,
    restockItems: boolean,
    reason: string
  ) => {
    const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ refundAmountCents, restockItems, reason }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, "Failed to refund order."));
    }
    await loadAdminData();
  };

  const updateShippingZones = async (zones: ShippingZone[]) => {
    const res = await fetch("/api/admin/settings/shipping", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(zones),
    });
    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Failed to save shipping zones.")
      );
    }
    await loadAdminData();
  };

  const updateContactSettings = async (settings: StoreContactSettings) => {
    const res = await fetch("/api/admin/settings/contact", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        store_name_en: settings.storeNameEn,
        store_name_zh: settings.storeNameZh,
        wechat_id: settings.wechatId,
        whatsapp: settings.whatsapp,
        email: settings.email,
        default_inquiry_en: settings.defaultInquiryEn,
        default_inquiry_zh: settings.defaultInquiryZh,
        wechat_qr_custom_url: settings.wechatQrCustomUrl || "",
      }),
    });
    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, "Failed to save contact settings.")
      );
    }
    const updated = (await res.json()) as Record<string, string>;
    setState((prev) => ({
      ...prev,
      contactSettings: mapStoreSettings(updated),
    }));
    await loadAdminData();
  };

  const resetDemoData = () => {
    clearCart();
    void refreshFromServer();
  };

  return (
    <StoreContext.Provider
      value={{
        ...state,
        hydrated,
        loadingCatalog,
        cartOpen,
        setCartOpen,
        wechatModalOpen,
        wechatModalProduct,
        openWechatModal,
        closeWechatModal,
        setLocale,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        calculateShippingCents,
        createCheckoutSession,
        confirmSandboxPayment,
        cancelSandboxPayment,
        saveProduct,
        updateProductStatus,
        adjustInventory,
        shipOrder,
        refundOrder,
        updateShippingZones,
        updateContactSettings,
        refreshFromServer,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
