import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  signAdminSession,
} from "@/lib/admin-session";

export async function POST(request: NextRequest) {
  try {
    const expectedEmail = (
      process.env.ADMIN_DEMO_EMAIL ||
      (process.env.NODE_ENV === "production"
        ? ""
        : "curator@yuexiatelier.com")
    ).toLowerCase();
    const expectedPassword =
      process.env.ADMIN_DEMO_PASSWORD ||
      (process.env.NODE_ENV === "production" ? "" : "YuexiJade2026!");

    if (!expectedEmail || !expectedPassword) {
      return NextResponse.json(
        { error: "Admin auth credentials are not configured." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      email?: string;
      password?: string;
      totpCode?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (email !== expectedEmail || password !== expectedPassword) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const tokenValue = await signAdminSession(email);

    const response = NextResponse.json({
      ok: true,
      admin: { email, role: "ROLE_ADMIN" },
    });

    response.cookies.set(ADMIN_SESSION_COOKIE, tokenValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8, // 8 hours
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Authentication error." },
      { status: 400 }
    );
  }
}
