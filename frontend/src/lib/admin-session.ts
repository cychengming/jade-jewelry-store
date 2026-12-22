export const ADMIN_SESSION_COOKIE = "yuexi_admin_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export interface AdminSessionPayload {
  email: string;
  role: "ROLE_ADMIN";
  exp: number;
}

function getSigningSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return "yuexi-local-dev-session-secret-change-in-prod";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded =
      input.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (input.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function hmacSha256Base64Url(
  message: string,
  secret: string
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bytesToBase64Url(new Uint8Array(sig));
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signAdminSession(email: string): Promise<string> {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error(
      "ADMIN_SESSION_SECRET must be set (min 16 chars) in production."
    );
  }
  const payload: AdminSessionPayload = {
    email,
    role: "ROLE_ADMIN",
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const signature = await hmacSha256Base64Url(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export async function verifyAdminSession(
  token: string | undefined
): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = await hmacSha256Base64Url(payloadB64, secret);
  if (!timingSafeEqualStr(providedSig, expectedSig)) {
    return null;
  }

  const rawBytes = base64UrlToBytes(payloadB64);
  if (!rawBytes) return null;

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(rawBytes)
    ) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.email !== "string" ||
      parsed.role !== "ROLE_ADMIN" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return {
      email: parsed.email,
      role: "ROLE_ADMIN",
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
