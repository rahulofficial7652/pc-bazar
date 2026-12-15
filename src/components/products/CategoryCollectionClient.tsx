"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Category, Product } from "@/types";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/ProductCard";

interface CategoryCollectionClientProps {
  category: Category;
  products: Product[];
  currentPage: number;
  totalPages: number;
  totalProducts: number;
  itemsPerPage: number;
}

export function CategoryCollectionClient({
  category,
  products,
  currentPage,
  totalPages,
  totalProducts,
  itemsPerPage,
}: CategoryCollectionClientProps) {
  const router = useRouter();

  const handlePageChange = (page: number) => {
    router.push(`/collection/category/${category.slug}?page=${page}`);
  };

  return (
    <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/collection"
          className="inline-flex items-center text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to All Products
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold sm:text-4xl">{category.name}</h1>
        <p className="text-muted-foreground">
          Browse our collection of {totalProducts} {category.name.toLowerCase()}
        </p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>

      {products.length === 0 && (
        <div className="py-20 text-center">
          <p className="text-lg text-muted-foreground">
            No products found in this category.
          </p>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              if (
                page === 1 ||
                page === totalPages ||
                (page >= currentPage - 1 && page <= currentPage + 1)
              ) {
                return (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => handlePageChange(page)}
                    className="min-w-[40px]"
                  >
                    {page}
                  </Button>
                );
              }
              if (page === currentPage - 2 || page === currentPage + 2) {
                return (
                  <span key={page} className="px-2">
                    ...
                  </span>
                );
              }
              return null;
            })}
          </div>

          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {products.length > 0 && (
        <div className="mt-4 text-center text-sm text-muted-foreground">
          Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
          {Math.min(currentPage * itemsPerPage, totalProducts)} of {totalProducts}{" "}
          products
        </div>
      )}
    </div>
  );
}
