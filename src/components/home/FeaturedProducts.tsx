"use client";

import { useState } from "react";
import { Product } from "@/types";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/ProductCard";

export function FeaturedProducts({ data }: { data: Product[] }) {
  const [visibleCount, setVisibleCount] = useState(4);

  const showMore = () => {
    setVisibleCount((prev) => prev + 4);
  };

  const visibleProducts = data.slice(0, visibleCount);

  return (
    <section className="bg-muted/50 py-20">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="mb-10 text-3xl font-bold">Recent Added Items</h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {visibleProducts.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>

        {visibleCount < data.length && (
          <div className="mt-12 flex justify-center">
            <Button
              onClick={showMore}
              variant="outline"
              size="lg"
              className="min-w-[200px]"
            >
              Show More
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
