"use client";

import React from "react";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { CartDrawer } from "./CartDrawer";
import { WeChatModal } from "./WeChatModal";

export function StoreShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-alabaster text-ink">
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <StoreFooter />
      <CartDrawer />
      <WeChatModal />
    </div>
  );
}
