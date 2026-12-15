"use client";

import { SessionProvider } from "next-auth/react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartProvider } from "@/hooks/useCart";
import { WishlistProvider } from "@/hooks/useWishlist";

export default function LayoutManager({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const hideNav =
    pathname.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/super-admin";

  return (
    <SessionProvider>
      <CartProvider>
        <WishlistProvider>
          {!hideNav && <Navbar />}
          <main className={!hideNav ? "pt-14 min-h-[calc(100vh-3.5rem)]" : "min-h-screen"}>
            {children}
          </main>
          {!hideNav && <Footer />}
        </WishlistProvider>
      </CartProvider>
    </SessionProvider>
  );
}

