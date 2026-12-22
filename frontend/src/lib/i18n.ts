import {
  Locale,
  OrderStatus,
  PaymentMethodType,
  ProductCategory,
  ProductMaterial,
} from "./types";

export const USD_TO_RMB_RATE = 7.24;
export const USD_TO_SGD_RATE = 1.34;
export const USD_TO_MYR_RATE = 4.46;

function formatNumberWithCommas(value: number, decimals = 0): string {
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split(".");
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${withCommas}.${decPart}` : withCommas;
}

export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  const decimals = cents % 100 === 0 ? 0 : 2;
  const sign = dollars < 0 ? "-" : "";
  return `${sign}$${formatNumberWithCommas(Math.abs(dollars), decimals)}`;
}

export function formatRmbApprox(usdCents: number): string {
  const rmb = Math.round((usdCents / 100) * USD_TO_RMB_RATE);
  return `¥${formatNumberWithCommas(rmb, 0)}`;
}

export function formatSgdApprox(usdCents: number): string {
  const sgd = Math.round((usdCents / 100) * USD_TO_SGD_RATE);
  return `S$${formatNumberWithCommas(sgd, 0)}`;
}

export function formatMyrApprox(usdCents: number): string {
  const myr = Math.round((usdCents / 100) * USD_TO_MYR_RATE);
  return `RM${formatNumberWithCommas(myr, 0)}`;
}

export const CATEGORY_LABELS: Record<
  ProductCategory,
  { en: string; zh: string }
> = {
  BANGLE: { en: "Bangles", zh: "手镯" },
  PENDANT: { en: "Pendants", zh: "挂件" },
  RING: { en: "Rings", zh: "戒指" },
  EARRINGS: { en: "Earrings", zh: "耳饰" },
  NECKLACE: { en: "Necklaces", zh: "项链" },
};

export const MATERIAL_LABELS: Record<
  ProductMaterial,
  { en: string; zh: string }
> = {
  BURMESE_JADEITE: { en: "Burmese Jadeite", zh: "缅甸天然翡翠" },
  HETIAN_NEPHRITE: { en: "Hetian Nephrite", zh: "新疆和田玉" },
  GOLD_JADE: { en: "18K Gold & Jadeite", zh: "18K金镶嵌翡翠" },
};

export const ORDER_STATUS_LABELS: Record<
  OrderStatus,
  { en: string; zh: string; badgeClass: string }
> = {
  PENDING_PAYMENT: {
    en: "Pending Payment",
    zh: "待支付",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  PAID: {
    en: "Paid — Preparing",
    zh: "已付款 · 待发货",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  SHIPPED: {
    en: "Shipped",
    zh: "已发货",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  CANCELLED: {
    en: "Cancelled",
    zh: "已取消",
    badgeClass: "bg-stone-100 text-stone-600 border-stone-200",
  },
  REFUNDED: {
    en: "Refunded",
    zh: "已退款",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
};

export const PAYMENT_METHOD_LABELS: Record<
  PaymentMethodType,
  { en: string; zh: string }
> = {
  paynow: { en: "PayNow SG (SGD Auto-Convert)", zh: "PayNow 新加坡扫码 (自动新元)" },
  sea_wallets: {
    en: "SEA Wallets (GrabPay / TnG / FPX / DANA)",
    zh: "东南亚钱包 (GrabPay / TnG / FPX / DANA)",
  },
  alipay: { en: "Alipay / Alipay+ (Auto-Convert)", zh: "支付宝 / Alipay+ (自动折算)" },
  wechat_pay: {
    en: "WeChat Pay (RMB Auto-Convert)",
    zh: "微信支付 (自动折算人民币)",
  },
  card: { en: "Visa / Mastercard / UnionPay (USD)", zh: "Visa / 万事达 / 银联卡 (美元)" },
};

export function pickLocale(locale: Locale, en: string, zh: string): string {
  return locale === "zh" ? zh : en;
}

export const UI_COPY = {
  en: {
    brandName: "YUEXI ATELIER",
    brandSub: "Fine Jade & Heirloom Jewelry",
    navCollection: "Collection",
    navUnique: "One-of-a-Kind",
    navOrderLookup: "Track Order",
    navConcierge: "WhatsApp / WeChat",
    heroEyebrow: "AUTUMN / WINTER CURATION · NATURAL GRADE-A",
    heroTitle: "Luminous Natural Jade, Captured in Motion.",
    heroDesc:
      "Each one-of-a-kind Burmese jadeite bangle and Hetian white jade heirloom includes a narrated daylight intro video and NGTC/GIA laboratory certificate. Insured express delivery across Southeast Asia with PayNow, GrabPay, Touch 'n Go, Alipay+, WeChat Pay & cards via Airwallex.",
    heroCtaPrimary: "Explore the Collection",
    heroCtaSecondary: "Watch Signature Piece",
    trustCertTitle: "Certified Grade-A",
    trustCertSub: "NGTC / GIA lab report with every natural jade piece",
    trustVideoTitle: "Narrated Intro Video",
    trustVideoSub: "360° daylight clarity streamed across SEA edge CDN",
    trustPayTitle: "SEA Wallets & Cards",
    trustPaySub: "PayNow, GrabPay, TnG, Alipay+, WeChat Pay & Cards via Airwallex",
    trustShipTitle: "Insured SEA Express",
    trustShipSub: "2–4 day insured SF Express / DHL delivery to SG, MY & SEA",
    catalogTitle: "Curated Collection",
    catalogSubtitle:
      "Search by piece name, jade type, material, or SKU — or filter by category and price.",
    searchPlaceholder:
      "Search bangles, pendants, jadeite, Hetian jade, 18K gold, or SKU...",
    allCategories: "All Categories",
    allMaterials: "All Materials",
    allTypes: "All Types",
    onlyUnique: "One-of-a-Kind (1/1)",
    onlyVariants: "Multi-Size Jewelry",
    inStockOnly: "In-stock only",
    showSoldArchive: "Include Sold Archive",
    priceRange: "Max Price (USD)",
    noMaxPrice: "Any Price",
    resetFilters: "Reset Filters",
    piecesFound: "pieces",
    uniqueBadge: "One of a Kind · 1/1",
    videoBadge: "Intro Video",
    certBadge: "Certified",
    soldOutBadge: "Sold Archive",
    viewPiece: "View Piece",
    addToBag: "Add to Bag",
    addedToBag: "Added to Bag",
    inBagUnique: "In Your Bag (1/1)",
    soldOutBtn: "Sold Out — Archived",
    inquireConcierge: "WhatsApp / WeChat Inquiry",
    selectVariant: "Select Option",
    stockLeft: "in stock",
    uniqueStockNote:
      "Unique piece · Stock = 1 · Auto-locks for 30 min at checkout",
    specsTitle: "Gemological Specifications",
    specCategory: "Category",
    specMaterial: "Material",
    specOrigin: "Origin",
    specGrade: "Treatment / Grade",
    specDimensions: "Dimensions",
    specWeight: "Weight",
    specSku: "SKU",
    certSectionTitle: "Authenticity Certificate",
    certInspectBtn: "Inspect Certificate",
    certNumberLabel: "Certificate ID",
    certIssuerLabel: "Issuing Laboratory",
    certDateLabel: "Issued Date",
    cartTitle: "Your Jewelry Bag",
    cartEmptyTitle: "Your bag is currently empty",
    cartEmptyDesc:
      "Explore our certified natural jadeite and 18K gold jewelry collection.",
    subtotal: "Subtotal (USD)",
    shippingNote:
      "Shipping calculated at checkout · PayNow, SEA wallets & Alipay+ auto-convert local currency",
    proceedCheckout: "Proceed to Guest Checkout",
    continueShopping: "Continue Browsing",
    checkoutTitle: "Guest Checkout",
    checkoutNoAccount:
      "No account required — your secure order lookup link will be emailed after payment.",
    contactDetails: "Contact & Shipping Details",
    shippingMethod: "Shipping Region (From Atelier)",
    orderSummary: "Order Summary",
    freeShipping: "Complimentary",
    openCheckoutBtn: "Continue to Airwallex Checkout",
    orderLookupTitle: "Guest Order Lookup",
    orderLookupDesc:
      "Enter your order number and private lookup token from your confirmation email.",
    lookupBtn: "Look Up Order",
    demoOrdersHint: "Quick Demo Orders (Click to inspect):",
    footerCurrencyNote:
      "All prices in USD. Airwallex Hosted Checkout automatically displays & converts SGD (PayNow), MYR (FPX/TnG), THB/IDR/PHP wallets, or RMB (Alipay/WeChat Pay).",
  },
  zh: {
    brandName: "月溪玉轩",
    brandSub: "天然高货翡翠 · 传世珠宝",
    navCollection: "甄选藏品",
    navUnique: "孤品臻藏",
    navOrderLookup: "订单查询",
    navConcierge: "WhatsApp / 微信顾问",
    heroEyebrow: "秋冬典藏 · 缅甸天然A货 · 一物一证",
    heroTitle: "温润天然玉韵，光影一物一拍。",
    heroDesc:
      "每一件孤品天然翡翠手镯与新疆和田羊脂白玉均附带语音讲解自然光视频与 NGTC/GIA 权威鉴定证书。顺丰国际 / DHL 全额保价直邮东南亚及全球，通过 Airwallex 安全支持 PayNow、GrabPay、Touch 'n Go、支付宝、微信支付及信用卡。",
    heroCtaPrimary: "浏览全部藏品",
    heroCtaSecondary: "品鉴镇店孤品",
    trustCertTitle: "一物一证 · 天然A货",
    trustCertSub: "每件天然玉石均附带 NGTC / GIA 权威鉴定证书",
    trustVideoTitle: "自然光语音品鉴视频",
    trustVideoSub: "东南亚高速节点流畅播放，还原自然光水头与色泽",
    trustPayTitle: "支持东南亚钱包与卡付",
    trustPaySub: "Airwallex 托管结账 · PayNow / GrabPay / 支付宝 / 微信 / 信用卡",
    trustShipTitle: "保价直邮新加坡与东南亚",
    trustShipSub: "顺丰国际 / DHL 2–4 天保价直达新马泰等东南亚地区",
    catalogTitle: "甄选珠宝玉石",
    catalogSubtitle:
      "按名称、玉种、材质或货号检索，或通过品类与价格区间快速筛选。",
    searchPlaceholder:
      "搜索手镯、挂件、翡翠、和田玉、18K金或货号...",
    allCategories: "全部分类",
    allMaterials: "全部材质",
    allTypes: "全部库存类型",
    onlyUnique: "孤品 · 仅此一件",
    onlyVariants: "多规格珠宝 (圈号/链长)",
    inStockOnly: "仅看在售现货",
    showSoldArchive: "显示已售珍藏档案",
    priceRange: "最高价格 (USD)",
    noMaxPrice: "不限价格",
    resetFilters: "重置筛选",
    piecesFound: "件藏品",
    uniqueBadge: "孤品 · 仅此一件",
    videoBadge: "含品鉴视频",
    certBadge: "附鉴定证书",
    soldOutBadge: "已售珍藏",
    viewPiece: "查看详情",
    addToBag: "加入购物袋",
    addedToBag: "已加入购物袋",
    inBagUnique: "已在购物袋 (孤品 1/1)",
    soldOutBtn: "已结缘 · 归档珍藏",
    inquireConcierge: "WhatsApp / 微信咨询",
    selectVariant: "选择规格",
    stockLeft: "件在售",
    uniqueStockNote:
      "天然孤品 · 库存为 1 · 发起结账时自动锁库 30 分钟防超卖",
    specsTitle: "珠宝玉石参数",
    specCategory: "品类",
    specMaterial: "材质",
    specOrigin: "产地",
    specGrade: "鉴定级别",
    specDimensions: "尺寸规格",
    specWeight: "重量",
    specSku: "货号 (SKU)",
    certSectionTitle: "权威鉴定证书",
    certInspectBtn: "查看大图与编号",
    certNumberLabel: "证书编号",
    certIssuerLabel: "检测机构",
    certDateLabel: "签发日期",
    cartTitle: "您的购物袋",
    cartEmptyTitle: "购物袋暂无藏品",
    cartEmptyDesc: "探索天然A货翡翠与 18K 金镶嵌珠宝系列。",
    subtotal: "商品小计 (USD)",
    shippingNote:
      "结账时按地区计算运费 · PayNow / 东南亚钱包 / 支付宝 / 微信自动折算本地货币",
    proceedCheckout: "免注册快捷结账",
    continueShopping: "继续浏览",
    checkoutTitle: "游客快捷结账",
    checkoutNoAccount:
      "无需注册账号 — 支付完成后系统将自动发送含安全查询链接的确认邮件。",
    contactDetails: "收件人与联系信息",
    shippingMethod: "配送区域与保价运费",
    orderSummary: "订单摘要",
    freeShipping: "满额免运费",
    openCheckoutBtn: "前往 Airwallex 安全支付",
    orderLookupTitle: "游客订单查询",
    orderLookupDesc:
      "输入确认邮件中的订单号与私密查询令牌（Token），即可查看物流与状态。",
    lookupBtn: "查询订单",
    demoOrdersHint: "快捷体验演示订单（点击自动填入）：",
    footerCurrencyNote:
      "全站统一使用美元 (USD) 标价。Airwallex 收银台自动支持并折算新元 (PayNow)、马币 (FPX/TnG)、东南亚钱包及人民币 (支付宝/微信支付)。",
  },
} as const;

export function t(locale: Locale) {
  return UI_COPY[locale];
}
