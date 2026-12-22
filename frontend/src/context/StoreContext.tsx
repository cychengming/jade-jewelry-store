"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AuditLogEntry,
  CartItem,
  Locale,
  Order,
  OrderItem,
  PaymentMethodType,
  Product,
  ShippingAddress,
  ShippingZone,
  ShippingZoneCode,
  StoreContactSettings,
} from "@/lib/types";
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CONTACT_SETTINGS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SHIPPING_ZONES,
} from "@/lib/mock-data";

const STORAGE_KEY = "yuexi_jade_prototype_v3_paginated";

interface PersistedState {
  locale: Locale;
  products: Product[];
  cart: CartItem[];
  orders: Order[];
  shippingZones: ShippingZone[];
  contactSettings: StoreContactSettings;
  auditLogs: AuditLogEntry[];
}

interface StoreContextValue extends PersistedState {
  hydrated: boolean;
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
  completeCheckout: (payload: {
    customerEmail: string;
    shippingZoneCode: ShippingZoneCode;
    shippingAddress: ShippingAddress;
    paymentMethodType: PaymentMethodType;
  }) => Order;
  saveProduct: (product: Product, isNew: boolean) => void;
  updateProductStatus: (
    productId: string,
    status: Product["status"]
  ) => void;
  adjustInventory: (payload: {
    productId: string;
    updates: Array<{
      variantId: string;
      stockQty: number;
      reservedQty: number;
    }>;
    reason: string;
    note?: string;
  }) => void;
  shipOrder: (
    orderId: string,
    carrier: string,
    trackingNumber: string
  ) => void;
  refundOrder: (
    orderId: string,
    refundAmountCents: number,
    restockItems: boolean,
    reason: string
  ) => void;
  updateShippingZones: (zones: ShippingZone[]) => void;
  updateContactSettings: (settings: StoreContactSettings) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function makeDefaultState(): PersistedState {
  return {
    locale: "en",
    products: INITIAL_PRODUCTS,
    cart: [],
    orders: INITIAL_ORDERS,
    shippingZones: INITIAL_SHIPPING_ZONES,
    contactSettings: INITIAL_CONTACT_SETTINGS,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(makeDefaultState);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [wechatModalOpen, setWechatModalOpen] = useState(false);
  const [wechatModalProduct, setWechatModalProduct] = useState<Product | null>(
    null
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
        }));
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = state.locale === "zh" ? "zh-CN" : "en";
    document.title =
      state.locale === "zh"
        ? "月溪玉轩 | 天然高货翡翠 · 传世珠宝"
        : "YUEXI ATELIER | Fine Natural Jade & Heirloom Jewelry";
    document.cookie = `yuexi_locale=${state.locale}; path=/; max-age=31536000; SameSite=Lax`;
  }, [state.locale, hydrated]);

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

  const completeCheckout = (payload: {
    customerEmail: string;
    shippingZoneCode: ShippingZoneCode;
    shippingAddress: ShippingAddress;
    paymentMethodType: PaymentMethodType;
  }): Order => {
    const orderItems: OrderItem[] = [];
    let subtotalCents = 0;

    for (const ci of state.cart) {
      const product = state.products.find((p) => p.id === ci.productId);
      const variant = product?.variants.find((v) => v.id === ci.variantId);
      if (!product || !variant) continue;
      const thumb =
        product.media.find((m) => m.mediaType === "IMAGE")?.thumbnailUrl ||
        product.media[0]?.thumbnailUrl ||
        "/images/bangle-imperial.jpg";
      orderItems.push({
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        sku: variant.sku,
        snapshotTitleEn: product.titleEn,
        snapshotTitleZh: product.titleZh,
        variantLabelEn: variant.labelEn,
        variantLabelZh: variant.labelZh,
        unitPriceCents: variant.priceCentsUsd,
        quantity: ci.quantity,
        isUnique: product.isUnique,
        thumbnailUrl: thumb,
      });
      subtotalCents += variant.priceCentsUsd * ci.quantity;
    }

    const shippingCents = calculateShippingCents(
      subtotalCents,
      payload.shippingZoneCode
    );
    const totalCents = subtotalCents + shippingCents;
    const seq = 1043 + state.orders.length;
    const orderNumber = `YX-2026-${seq}`;
    const lookupToken = `tok_${Math.random().toString(16).slice(2, 10)}`;
    const nowIso = new Date().toISOString();

    const newOrder: Order = {
      id: `ord-${seq}`,
      orderNumber,
      lookupToken,
      customerEmail: payload.customerEmail,
      status: "PAID",
      subtotalCents,
      shippingCents,
      totalCents,
      refundedCents: 0,
      paymentProvider: "airwallex",
      providerCheckoutId: `awx_chk_${Math.random().toString(16).slice(2, 14)}`,
      providerPaymentId: `int_sea_${Math.random().toString(36).slice(2, 12)}`,
      paymentMethodType: payload.paymentMethodType,
      shippingZoneCode: payload.shippingZoneCode,
      incoterms: "DAP",
      shippingAddress: payload.shippingAddress,
      emailSentLog: [
        `${nowIso.slice(0, 16).replace("T", " ")} UTC — Airwallex webhook payment_intent.succeeded verified; confirmation & lookup link emailed to ${payload.customerEmail}`,
      ],
      items: orderItems,
      createdAt: nowIso,
    };

    setState((prev) => {
      // Decrement stock & auto-mark unique pieces SOLD_OUT
      const updatedProducts = prev.products.map((p) => {
        const matchedItems = orderItems.filter((oi) => oi.productId === p.id);
        if (matchedItems.length === 0) return p;

        const nextVariants = p.variants.map((v) => {
          const ordered = matchedItems.find((oi) => oi.variantId === v.id);
          if (!ordered) return v;
          return {
            ...v,
            stockQty: Math.max(0, v.stockQty - ordered.quantity),
          };
        });

        const totalRemaining = nextVariants.reduce(
          (sum, v) => sum + v.stockQty,
          0
        );
        const nextStatus =
          totalRemaining === 0 && p.status === "PUBLISHED"
            ? "SOLD_OUT"
            : p.status;

        return {
          ...p,
          variants: nextVariants,
          status: nextStatus,
        };
      });

      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "airwallex-webhook@system",
        action: "CHECKOUT_COMMITTED",
        entityType: "ORDER",
        entityId: orderNumber,
        summary: `Paid via Airwallex (${payload.paymentMethodType}, $${(totalCents / 100).toFixed(2)}). Stock committed${orderItems.some((i) => i.isUnique) ? " & unique piece(s) auto-marked SOLD_OUT" : ""}.`,
        createdAt: nowIso,
      };

      return {
        ...prev,
        products: updatedProducts,
        cart: [],
        orders: [newOrder, ...prev.orders],
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });

    return newOrder;
  };

  const saveProduct = (product: Product, isNew: boolean) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const nextProducts = isNew
        ? [product, ...prev.products]
        : prev.products.map((p) => (p.id === product.id ? product : p));
      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "curator@yuexiatelier.com",
        action: isNew ? "PRODUCT_CREATED" : "PRODUCT_UPDATED",
        entityType: "PRODUCT",
        entityId: product.slug,
        summary: `${isNew ? "Created" : "Updated"} "${product.titleEn}" (${product.isUnique ? "Unique 1/1" : `${product.variants.length} variants`}, status: ${product.status}).`,
        createdAt: nowIso,
      };
      return {
        ...prev,
        products: nextProducts,
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
  };

  const updateProductStatus = (
    productId: string,
    status: Product["status"]
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.products.find((p) => p.id === productId);
      if (!target) return prev;
      const nextProducts = prev.products.map((p) =>
        p.id === productId ? { ...p, status } : p
      );
      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "curator@yuexiatelier.com",
        action: "PRODUCT_STATUS_CHANGED",
        entityType: "PRODUCT",
        entityId: target.slug,
        summary: `Changed "${target.titleEn}" status from ${target.status} to ${status}.`,
        createdAt: nowIso,
      };
      return {
        ...prev,
        products: nextProducts,
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
  };

  const adjustInventory = (payload: {
    productId: string;
    updates: Array<{
      variantId: string;
      stockQty: number;
      reservedQty: number;
    }>;
    reason: string;
    note?: string;
  }) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.products.find((p) => p.id === payload.productId);
      if (!target) return prev;

      const changes: string[] = [];
      const nextVariants = target.variants.map((v) => {
        const upd = payload.updates.find((u) => u.variantId === v.id);
        if (!upd) return v;
        const clampedStock = target.isUnique
          ? Math.max(0, Math.min(1, upd.stockQty))
          : Math.max(0, upd.stockQty);
        const clampedReserved = Math.max(
          0,
          Math.min(clampedStock, upd.reservedQty)
        );
        if (
          clampedStock !== v.stockQty ||
          clampedReserved !== v.reservedQty
        ) {
          changes.push(
            `${v.sku}: onHand ${v.stockQty}→${clampedStock}, reserved ${v.reservedQty}→${clampedReserved}`
          );
        }
        return {
          ...v,
          stockQty: clampedStock,
          reservedQty: clampedReserved,
        };
      });

      const totalStock = nextVariants.reduce((sum, v) => sum + v.stockQty, 0);
      let nextStatus = target.status;
      if (totalStock === 0 && target.status === "PUBLISHED") {
        nextStatus = "SOLD_OUT";
      } else if (totalStock > 0 && target.status === "SOLD_OUT") {
        nextStatus = "PUBLISHED";
      }

      const nextProducts = prev.products.map((p) =>
        p.id === target.id
          ? { ...p, variants: nextVariants, status: nextStatus }
          : p
      );

      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "curator@yuexiatelier.com",
        action: "INVENTORY_ADJUSTED",
        entityType: "PRODUCT",
        entityId: target.slug,
        summary: `${payload.reason}: ${changes.join("; ") || "No numeric change"}${payload.note ? ` (${payload.note})` : ""}.`,
        createdAt: nowIso,
      };

      return {
        ...prev,
        products: nextProducts,
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
  };

  const shipOrder = (
    orderId: string,
    carrier: string,
    trackingNumber: string
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const emailEntry = `${nowIso.slice(0, 16).replace("T", " ")} UTC — Shipment notification (${carrier}: ${trackingNumber}) dispatched via Resend to ${target.customerEmail}`;
      const nextOrders = prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: "SHIPPED" as const,
              trackingCarrier: carrier,
              trackingNumber,
              shippedAt: nowIso,
              emailSentLog: [...o.emailSentLog, emailEntry],
            }
          : o
      );
      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "curator@yuexiatelier.com",
        action: "ORDER_SHIPPED",
        entityType: "ORDER",
        entityId: target.orderNumber,
        summary: `Shipped via ${carrier} (${trackingNumber}); buyer tracking email sent.`,
        createdAt: nowIso,
      };
      return {
        ...prev,
        orders: nextOrders,
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
  };

  const refundOrder = (
    orderId: string,
    refundAmountCents: number,
    restockItems: boolean,
    reason: string
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const newRefundedTotal = Math.min(
        target.totalCents,
        target.refundedCents + refundAmountCents
      );
      const emailEntry = `${nowIso.slice(0, 16).replace("T", " ")} UTC — Airwallex refund ($${(refundAmountCents / 100).toFixed(2)}) confirmed to ${target.customerEmail}`;

      const nextOrders = prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: "REFUNDED" as const,
              refundedCents: newRefundedTotal,
              emailSentLog: [...o.emailSentLog, emailEntry],
            }
          : o
      );

      let nextProducts = prev.products;
      if (restockItems) {
        nextProducts = prev.products.map((p) => {
          const matched = target.items.filter((i) => i.productId === p.id);
          if (matched.length === 0) return p;
          const nextVariants = p.variants.map((v) => {
            const ordered = matched.find((m) => m.variantId === v.id);
            if (!ordered) return v;
            return {
              ...v,
              stockQty: p.isUnique ? 1 : v.stockQty + ordered.quantity,
            };
          });
          return {
            ...p,
            variants: nextVariants,
            status: p.status === "SOLD_OUT" ? "PUBLISHED" : p.status,
          };
        });
      }

      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        adminEmail: "curator@yuexiatelier.com",
        action: "ORDER_REFUNDED",
        entityType: "ORDER",
        entityId: target.orderNumber,
        summary: `Issued Airwallex refund of $${(refundAmountCents / 100).toFixed(2)} (${reason}). ${restockItems ? "Restocked returned items & republished unique pieces." : "No restock."}`,
        createdAt: nowIso,
      };

      return {
        ...prev,
        orders: nextOrders,
        products: nextProducts,
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
  };

  const updateShippingZones = (zones: ShippingZone[]) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      shippingZones: zones,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          adminEmail: "curator@yuexiatelier.com",
          action: "SHIPPING_ZONES_UPDATED",
          entityType: "SHIPPING",
          entityId: "shipping_zones",
          summary: `Updated ${zones.length} regional shipping zones & free-over thresholds.`,
          createdAt: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const updateContactSettings = (settings: StoreContactSettings) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      contactSettings: settings,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          adminEmail: "curator@yuexiatelier.com",
          action: "CONTACT_SETTINGS_UPDATED",
          entityType: "CONTACT",
          entityId: "store_settings",
          summary: `Updated seller WeChat ID (${settings.wechatId}) & concierge inquiry settings.`,
          createdAt: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const resetDemoData = () => {
    const fresh = makeDefaultState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <StoreContext.Provider
      value={{
        ...state,
        hydrated,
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
        completeCheckout,
        saveProduct,
        updateProductStatus,
        adjustInventory,
        shipOrder,
        refundOrder,
        updateShippingZones,
        updateContactSettings,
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
