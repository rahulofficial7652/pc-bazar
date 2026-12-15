"use client";

import Link from "next/link";
import { Heart, Loader2, ShoppingCart } from "lucide-react";
import { useWishlist } from "@/hooks/useWishlist";
import { ProductCard } from "@/components/products/ProductCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface WishlistGridProps {
  compact?: boolean;
}

export function WishlistGrid({ compact = false }: WishlistGridProps) {
  const { wishlist, loading } = useWishlist();

  if (loading) {
    return (
      <div className="flex h-[40vh] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Wishlist</h1>
        <p className="text-muted-foreground">
          {wishlist.length} {wishlist.length === 1 ? "item" : "items"} saved
        </p>
      </div>

      {wishlist.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Heart className="mb-4 h-16 w-16 text-muted-foreground opacity-60" />
            <h2 className="mb-2 text-2xl font-semibold">Your wishlist is empty</h2>
            <p className="mb-6 max-w-md text-muted-foreground">
              Save items you like to your wishlist and add them to your cart anytime.
            </p>
            <Link href="/collection">
              <Button size="lg">
                <ShoppingCart className="mr-2 h-4 w-4" />
                Browse Products
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div
          className={
            compact
              ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
              : "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          }
        >
          {wishlist.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
