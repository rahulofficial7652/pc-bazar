"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Category, Product } from "@/types";
import { toSentenceCase } from "@/lib/utils/sentenceCase";
import { ProductCard } from "@/components/products/ProductCard";

export interface CollectionWithProducts extends Category {
  products: Product[];
}

function ProductRow({
  category,
  products,
}: {
  category: Category;
  products: Product[];
}) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section className="mb-16 last:mb-0">
      <div className="mb-6 flex items-end justify-between border-b pb-2">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {category.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            Select from the best {toSentenceCase(category.name)}
          </p>
        </div>

        <Link
          href={`/collection/category/${category.slug}`}
          className="group flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          View All{" "}
          <ExternalLink
            size={14}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      </div>

      <div className="scrollbar-hide -mx-2 flex gap-4 overflow-x-auto px-2 pb-6 sm:grid sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((product) => (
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

export function CollectionBrowser({
  collections,
  searchQuery = "",
}: {
  collections: CollectionWithProducts[];
  searchQuery?: string;
}) {
  const nonEmptyCollections = collections.filter(
    (collection) => Array.isArray(collection.products) && collection.products.length > 0
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mb-10 border-b bg-card py-12">
        <div className="container mx-auto px-4 sm:px-6">
          <h1 className="mb-4 text-3xl font-black tracking-tight sm:text-5xl">
            PC <span className="text-primary">Bazar</span> Configurator
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            Apne sapno ka workstation taiyar karein. Best components aur guaranteed
            compatibility ke saath.
          </p>
          {searchQuery && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted-foreground">
                Showing results for{" "}
                <span className="font-semibold text-foreground">
                  &ldquo;{searchQuery}&rdquo;
                </span>
              </span>
              <Link
                href="/collection"
                className="font-medium text-primary hover:underline"
              >
                Clear search
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 pb-20 sm:px-6">
        {nonEmptyCollections.length === 0 ? (
          <div className="py-20 text-center">
            <p className="mb-4 text-lg text-muted-foreground">
              {searchQuery
                ? `No products matched "${searchQuery}".`
                : "No products available right now."}
            </p>
            <p className="text-sm text-muted-foreground">
              {searchQuery ? (
                <Link href="/collection" className="text-primary hover:underline">
                  View all collections
                </Link>
              ) : (
                "Please check back soon or add products from the admin panel."
              )}
            </p>
          </div>
        ) : (
          nonEmptyCollections.map((collection) => (
            <ProductRow
              key={collection._id}
              category={collection}
              products={collection.products}
            />
          ))
        )}
      </div>
    </div>
  );
}
