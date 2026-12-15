"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { apiClient } from "@/lib/frontend/api-client";
import { Category, Product } from "@/types";
import { toSentenceCase } from "@/lib/utils/sentenceCase";
import { ProductCard } from "@/components/products/ProductCard";

/* ---------------------------
   PRODUCT ROW UI (Category-wise)
---------------------------- */

function ProductRow({ category, products }: { category: Category; products: Product[] }) {
  return (
    <section className="mb-16 last:mb-0">
      {/* Category Header */}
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

      {/* Responsive Grid System */}
      <div className="flex gap-4 overflow-x-auto pb-6 -mx-2 px-2 scrollbar-hide sm:grid sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.length === 0 ? (
          <div className="col-span-full text-center py-8 text-muted-foreground">
            No products available in this category yet.
          </div>
        ) : (
          products.slice(0, 4).map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              className="min-w-[260px] sm:min-w-0"
            />
          ))
        )}
      </div>
    </section>
  );
}

/* ---------------------------
   SKELETON LOADER
---------------------------- */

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

/* ---------------------------
   MAIN PAGE
---------------------------- */

export default function ProductsPageUI() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [productsByCategory, setProductsByCategory] = useState<Record<string, Product[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);

      try {
        const collectionsData = await apiClient<Array<Category & { products?: Product[] }>>(
          "/api/v1/collections"
        );

        if (Array.isArray(collectionsData)) {
          setCategories(collectionsData);

          const productsMap: Record<string, Product[]> = {};
          collectionsData.forEach((collection) => {
            productsMap[collection._id] = collection.products || [];
          });

          setProductsByCategory(productsMap);
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
      }

      setLoading(false);
    };

    fetchData();
  }, []);

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Hero / Header Section */}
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
          // Show skeleton loaders
          <>
            <CategoryRowSkeleton />
            <CategoryRowSkeleton />
            <CategoryRowSkeleton />
          </>
        ) : categories.length === 0 ? (
          // Empty state
          <div className="text-center py-20">
            <p className="text-muted-foreground text-lg mb-4">
              No categories available yet.
            </p>
            <p className="text-sm text-muted-foreground">
              Please add categories from the admin panel first.
            </p>
          </div>
        ) : (
          // Show actual data
          categories.map((category) => (
            <ProductRow
              key={category._id}
              category={category}
              products={productsByCategory[category._id] || []}
            />
          ))
        )}
      </div>
    </div>
  );
}