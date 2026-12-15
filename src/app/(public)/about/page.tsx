import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about PC Bazar — India's trusted destination for custom PCs, GPUs, processors, and genuine computer hardware.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        About PC Bazar
      </h1>
      <p className="text-muted-foreground leading-relaxed">
        PC Bazar is built for gamers, creators, and professionals looking for
        reliable PC hardware, verified components, and custom workstation builds
        across India.
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-6 space-y-2">
          <h2 className="text-lg font-semibold">100% Genuine Hardware</h2>
          <p className="text-sm text-muted-foreground">
            Every processor, GPU, motherboard, and peripheral is sourced through
            authorized distribution channels with manufacturer warranty.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6 space-y-2">
          <h2 className="text-lg font-semibold">Nationwide Safe Dispatch</h2>
          <p className="text-sm text-muted-foreground">
            Anti-static protective packaging and tracked shipping ensure your
            components arrive safely.
          </p>
        </div>
      </div>
      <div>
        <Link href="/collection">
          <Button>Browse Hardware Catalog</Button>
        </Link>
      </div>
    </div>
  );
}
