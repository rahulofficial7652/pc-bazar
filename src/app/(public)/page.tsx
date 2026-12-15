import { Button } from "@/components/ui/button"
import { FeaturedProducts } from "@/components/home/FeaturedProducts"
import Link from "next/link"
import { Cpu, Monitor, ShieldCheck, Truck } from "lucide-react"
import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/models/product";
import { logger } from "@/lib/utils/logger";

export const dynamic = 'force-dynamic';

async function getFeaturedProducts(): Promise<import("@/types").Product[]> {
  try {
    await connectDB();
    const products = await ProductModel.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    return JSON.parse(JSON.stringify(products));
  } catch (error) {
    logger.error("Failed to fetch featured products", error);
    return [];
  }
}

export default async function HomePage() {
  const products = await getFeaturedProducts();

  return (
    <div>
      {/* Hero Section - Simplified and Static */}
      <section className="relative overflow-hidden bg-background">
        {/* soft background glow */}
        <div className="absolute inset-0 bg-linear-to-r from-primary/10 via-transparent to-primary/10" />

        <div className="relative mx-auto max-w-7xl px-6 py-24 grid md:grid-cols-2 gap-12 items-center">
          {/* LEFT CONTENT */}
          <div>
            <p className="uppercase font-medium text-xl">
              PC Bazar
            </p>

            <h1 className="mt-3 text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              Same Store{" "}
              <span className="text-primary">
                You Trust
              </span>
            </h1>

            <p className="mt-6 max-w-md text-muted-foreground">
              We&#39;ve redesigned our website to offer faster performance and a cleaner shopping experience.
            </p>

            <div className="mt-8 flex gap-4">
              <Link href="/collection">
                <Button size="lg">
                  Shop Now
                </Button>
              </Link>
              <a href="#featuredProducts">
                <Button size="lg" variant="outline">
                  Explore
                </Button>
              </a>
            </div>
          </div>

          {/* RIGHT VISUAL */}
          <div className="relative rounded-2xl border bg-card/80 p-6 shadow-sm backdrop-blur">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Cpu className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-foreground">Core Components</h3>
                <p className="text-xs text-muted-foreground">
                  GPUs, CPUs, motherboards, and high-speed DDR5 memory.
                </p>
              </div>
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Monitor className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-foreground">Displays & Gear</h3>
                <p className="text-xs text-muted-foreground">
                  High-refresh gaming monitors and precision peripherals.
                </p>
              </div>
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-foreground">Genuine Warranty</h3>
                <p className="text-xs text-muted-foreground">
                  100% authentic hardware backed by brand warranty.
                </p>
              </div>
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Truck className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-foreground">Fast Dispatch</h3>
                <p className="text-xs text-muted-foreground">
                  Protected packaging and reliable nationwide delivery.
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

      <section id="featuredProducts">
        <FeaturedProducts data={products} />
      </section>
    </div>
  )
}
