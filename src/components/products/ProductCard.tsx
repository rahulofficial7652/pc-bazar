"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingCart } from "lucide-react";
import { Product } from "@/types";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
  className?: string;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const { addToCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const productHref = `/collection/${product.slug || product._id}`;
  const isWishlisted = isInWishlist(product._id);
  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice < product.price;
  const discountPercentage = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;
  const displayPrice = hasDiscount ? product.discountPrice! : product.price;

  const handleToggleWishlist = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isWishlisted) {
      removeFromWishlist(product._id);
    } else {
      addToWishlist(product);
    }
  };

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground transition-all duration-300 hover:border-primary/30 hover:shadow-lg",
        className
      )}
    >
      {/* Top-Left Stock Badge */}
      {product.stock > 0 ? (
        <Badge className="absolute top-3 left-3 z-10 bg-emerald-600 text-white hover:bg-emerald-600">
          In Stock
        </Badge>
      ) : (
        <Badge variant="destructive" className="absolute top-3 left-3 z-10">
          Out of Stock
        </Badge>
      )}

      {/* Top-Right Discount Badge & Wishlist Toggle */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {hasDiscount && (
          <Badge variant="destructive" className="font-bold">
            {discountPercentage}% OFF
          </Badge>
        )}
        <button
          type="button"
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          onClick={handleToggleWishlist}
          className={cn(
            "rounded-full border p-2 shadow-sm transition-colors",
            isWishlisted
              ? "border-destructive/30 bg-destructive/15 text-destructive hover:bg-destructive/25"
              : "border-border bg-background/90 text-muted-foreground hover:bg-background hover:text-destructive"
          )}
        >
          <Heart className={cn("h-4 w-4", isWishlisted && "fill-current")} />
        </button>
      </div>

      {/* Product Image */}
      <Link
        href={productHref}
        className="relative block aspect-square w-full overflow-hidden border-b bg-muted/40"
      >
        {product.images?.[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-contain p-4 transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
            No Image
          </div>
        )}
      </Link>

      {/* Product Info */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex-1 space-y-1">
          {product.brand && (
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {product.brand}
            </p>
          )}
          <Link
            href={productHref}
            className="block transition-colors hover:text-primary"
          >
            <h3 className="line-clamp-2 text-base font-semibold leading-snug">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold text-foreground">
            ₹{displayPrice.toLocaleString("en-IN")}
          </span>
          {hasDiscount && (
            <span className="text-xs text-muted-foreground line-through">
              ₹{product.price.toLocaleString("en-IN")}
            </span>
          )}
        </div>

        <Button
          type="button"
          className="w-full font-semibold"
          disabled={product.stock <= 0}
          onClick={() => addToCart(product._id)}
        >
          <ShoppingCart className="mr-2 h-4 w-4" />
          {product.stock > 0 ? "Add to Cart" : "Out of Stock"}
        </Button>
      </div>
    </div>
  );
}
