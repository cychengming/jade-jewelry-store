export type Locale = "en" | "zh";

export type ProductCategory =
  | "BANGLE"
  | "PENDANT"
  | "RING"
  | "EARRINGS"
  | "NECKLACE";

export type ProductMaterial =
  | "BURMESE_JADEITE"
  | "HETIAN_NEPHRITE"
  | "GOLD_JADE";

export type ProductStatus = "DRAFT" | "PUBLISHED" | "SOLD_OUT" | "ARCHIVED";

export interface ProductVariant {
  id: string;
  sku: string;
  labelEn: string;
  labelZh: string;
  priceCentsUsd: number;
  stockQty: number;
  reservedQty: number;
  version?: number;
}

export interface ProductMedia {
  id: string;
  mediaType: "IMAGE" | "VIDEO";
  providerId: string;
  playbackUrl: string;
  thumbnailUrl: string;
  status: "UPLOADING" | "READY" | "FAILED";
  durationSeconds?: number;
  captionEn?: string;
  captionZh?: string;
  sortOrder: number;
}

export interface ProductCertificate {
  id: string;
  certNumber: string;
  issuerNameEn: string;
  issuerNameZh: string;
  issuedDate: string;
  imageUrl: string;
  verifiedNoteEn: string;
  verifiedNoteZh: string;
}

export interface Product {
  id: string;
  slug: string;
  titleEn: string;
  titleZh: string;
  descriptionEn: string;
  descriptionZh: string;
  category: ProductCategory;
  material: ProductMaterial;
  originEn: string;
  originZh: string;
  gradeEn: string;
  gradeZh: string;
  dimensionsText: string;
  weightGrams: number;
  isUnique: boolean;
  status: ProductStatus;
  featured?: boolean;
  variants: ProductVariant[];
  media: ProductMedia[];
  certificate: ProductCertificate | null;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "SHIPPED"
  | "CANCELLED"
  | "REFUNDED";

export type PaymentProvider = "airwallex" | "antom";

export type PaymentMethodType =
  | "paynow"
  | "sea_wallets"
  | "alipay"
  | "wechat_pay"
  | "card";

export type ShippingZoneCode = "SEA_SG_MY" | "SEA_OTHER" | "INTL_GLOBAL";

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface OrderItem {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  snapshotTitleEn: string;
  snapshotTitleZh: string;
  variantLabelEn: string;
  variantLabelZh: string;
  unitPriceCents: number;
  quantity: number;
  isUnique: boolean;
  thumbnailUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  lookupToken: string;
  customerEmail: string;
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  refundedCents: number;
  paymentProvider: PaymentProvider;
  providerCheckoutId: string;
  providerPaymentId: string;
  paymentMethodType: PaymentMethodType;
  shippingZoneCode: ShippingZoneCode;
  incoterms?: "DAP" | "DDP";
  shippingAddress: ShippingAddress;
  trackingCarrier?: string;
  trackingNumber?: string;
  shippedAt?: string;
  emailSentLog: string[];
  items: OrderItem[];
  createdAt: string;
}

export interface ShippingZone {
  code: ShippingZoneCode;
  nameEn: string;
  nameZh: string;
  regionsEn: string;
  regionsZh: string;
  flatRateCents: number;
  freeThresholdCents: number;
  estimatedDaysEn: string;
  estimatedDaysZh: string;
  enabled: boolean;
}

export interface StoreContactSettings {
  storeNameEn: string;
  storeNameZh: string;
  wechatId: string;
  wechatQrLabelEn: string;
  wechatQrLabelZh: string;
  wechatQrCustomUrl?: string;
  whatsapp: string;
  email: string;
  defaultInquiryEn: string;
  defaultInquiryZh: string;
}

export interface AuditLogEntry {
  id: string;
  adminEmail: string;
  action: string;
  entityType: "PRODUCT" | "ORDER" | "SHIPPING" | "CONTACT" | "MEDIA" | "ADMIN";
  entityId: string;
  summary: string;
  createdAt: string;
}
