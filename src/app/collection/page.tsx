"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { apiClient } from "@/lib/frontend/api-client";
import { Category, Product } from "@/types";
import { toSentenceCase } from "@/lib/utils/sentenceCase";
import { ProductCard } from "@/components/products/ProductCard";

interface CollectionItem extends Category {
  products?: Product[];
}

function ProductRow({ category, products }: { category: Category; products: Product[] }) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section className="mb-16 last:mb-0">
      <div className="flex items-end justify-between mb-6 border-b pb-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {category.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            Select from the best {toSentenceCase(category.name)}
          </p>
        </div>

        <Link
          href={`/collection/category/${category.slug}`}
          className="text-sm font-semibold text-primary flex items-center gap-1 hover:underline group"
        >
          View All{" "}
          <ExternalLink
            size={14}
            className="group-hover:translate-x-0.5 transition-transform"
          />
        </Link>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-6 -mx-2 px-2 scrollbar-hide sm:grid sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.slice(0, 4).map((product) => (
          <ProductCard
            key={product._id}
            product={product}
            className="min-w-[260px] sm:min-w-0"
          />
        ))}
      </div>
    </section>
  );
}

function CategoryRowSkeleton() {
  return (
    <section className="mb-16 animate-pulse">
      <div className="flex items-end justify-between mb-6 border-b pb-2">
        <div className="space-y-2">
          <div className="h-6 bg-muted rounded w-48" />
          <div className="h-4 bg-muted rounded w-64" />
        </div>
        <div className="h-4 bg-muted rounded w-20" />
      </div>
      <div className="flex gap-4 overflow-x-auto pb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="min-w-[260px] border rounded-2xl overflow-hidden bg-card"
          >
            <div className="aspect-square w-full bg-muted" />
            <div className="p-4 space-y-3">
              <div className="h-3 bg-muted rounded w-20" />
              <div className="h-4 bg-muted rounded w-full" />
              <div className="h-4 bg-muted rounded w-3/4" />
              <div className="flex justify-between items-center pt-2">
                <div className="space-y-1">
                  <div className="h-5 bg-muted rounded w-20" />
                  <div className="h-3 bg-muted rounded w-16" />
                </div>
                <div className="h-10 w-10 bg-muted rounded-full" />
              </div>
              <div className="h-10 bg-muted rounded w-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function CollectionPage() {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    apiClient<CollectionItem[]>("/api/v1/collections")
      .then((collectionsData) => {
        if (!cancelled && Array.isArray(collectionsData)) {
          setCollections(
            collectionsData.filter(
              (collection) => Array.isArray(collection.products) && collection.products.length > 0
            )
          );
        }
      })
      .catch((error) => {
        console.error("Failed to fetch collections:", error);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="bg-card border-b py-12 mb-10">
        <div className="container mx-auto px-4 sm:px-6">
          <h1 className="text-3xl sm:text-5xl font-black mb-4 tracking-tight">
            PC <span className="text-primary">Bazar</span> Configurator
          </h1>
          <p className="max-w-2xl text-muted-foreground text-base sm:text-lg">
            Apne sapno ka workstation taiyar karein. Best components aur guaranteed
            compatibility ke saath.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 pb-20">
        {loading ? (
          <>
            <CategoryRowSkeleton />
            <CategoryRowSkeleton />
            <CategoryRowSkeleton />
          </>
        ) : collections.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground text-lg mb-4">
              No products available right now.
            </p>
            <p className="text-sm text-muted-foreground">
              Please check back soon or add products from the admin panel.
            </p>
          </div>
        ) : (
          collections.map((collection) => (
            <ProductRow
              key={collection._id}
              category={collection}
              products={collection.products || []}
            />
          ))
        )}
      </div>
    </div>
  );
}
