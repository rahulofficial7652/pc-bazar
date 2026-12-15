"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ShoppingCart,
  Heart,
  Share2,
  Package,
  Shield,
  Truck,
  CheckCircle2,
  Minus,
  Plus,
  MapPin,
} from "lucide-react";
import { Product } from "@/types";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function ProductDetailClient({ product }: { product: Product }) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const { addToCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const discountPercentage =
    product.discountPrice && product.discountPrice < product.price
      ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
      : 0;

  const finalPrice =
    product.discountPrice && product.discountPrice < product.price
      ? product.discountPrice
      : product.price;
  const isWishlisted = isInWishlist(product._id);

  return (
    <div className="min-h-screen bg-background">
      {/* Breadcrumb */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link
              href="/collection"
              className="inline-flex items-center transition-colors hover:text-foreground"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Products
            </Link>
            {typeof product.category === "object" && product.category?.slug && (
              <>
                <span>/</span>
                <Link
                  href={`/collection/category/${product.category.slug}`}
                  className="transition-colors hover:text-foreground"
                >
                  {product.category.name}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column - Images (5 cols) */}
          <div className="space-y-4 lg:col-span-5">
            <div className="sticky top-20">
              <div className="relative aspect-square overflow-hidden rounded-lg border bg-card">
                {product.images && product.images.length > 0 ? (
                  <Image
                    src={product.images[selectedImage] || product.images[0]}
                    alt={product.name}
                    fill
                    className="object-contain p-8"
                    priority
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    No Image Available
                  </div>
                )}

                {discountPercentage > 0 && (
                  <div className="absolute top-4 right-4 rounded-md bg-destructive px-3 py-1.5 text-sm font-bold text-white">
                    {discountPercentage}% OFF
                  </div>
                )}
              </div>

              {product.images && product.images.length > 1 && (
                <div className="mt-4 grid grid-cols-5 gap-2">
                  {product.images.map((image, index) => (
                    <button
                      type="button"
                      key={index}
                      onClick={() => setSelectedImage(index)}
                      className={`relative aspect-square overflow-hidden rounded-md border-2 transition-all ${
                        selectedImage === index
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-transparent hover:border-muted-foreground"
                      }`}
                    >
                      <Image
                        src={image}
                        alt={`${product.name} - ${index + 1}`}
                        fill
                        className="object-contain p-2"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-md border bg-background">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-r-none"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1 || product.stock <= 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-l-none"
                    aria-label="Increase quantity"
                    disabled={quantity >= product.stock || product.stock <= 0}
                    onClick={() =>
                      setQuantity((q) => Math.min(product.stock, q + 1))
                    }
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <Button
                  className="min-w-[160px] flex-1"
                  size="lg"
                  onClick={() => addToCart(product._id, quantity)}
                  disabled={product.stock <= 0}
                >
                  <ShoppingCart className="mr-2 h-5 w-5" />
                  {product.stock > 0 ? "Add to Cart" : "Out of Stock"}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                  onClick={() =>
                    isWishlisted
                      ? removeFromWishlist(product._id)
                      : addToWishlist(product)
                  }
                  className={
                    isWishlisted
                      ? "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20"
                      : ""
                  }
                >
                  <Heart className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`} />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  aria-label="Share product"
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied!");
                  }}
                >
                  <Share2 className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Right Column - Product Info (7 cols) */}
          <div className="space-y-6 lg:col-span-7">
            <div>
              {product.brand && (
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  {product.brand}
                </p>
              )}
              <h1 className="mb-2 text-2xl font-bold sm:text-3xl">
                {product.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3">
                <Badge
                  variant={product.stock > 0 ? "default" : "destructive"}
                  className="text-xs"
                >
                  {product.stock > 0
                    ? `${product.stock} in stock`
                    : "Out of Stock"}
                </Badge>

                {typeof product.category === "object" && product.category && (
                  <Link href={`/collection/category/${product.category.slug}`}>
                    <Badge variant="outline" className="text-xs hover:bg-accent">
                      {product.category.name}
                    </Badge>
                  </Link>
                )}
              </div>
            </div>

            <Separator />

            {/* Pricing */}
            <div className="rounded-lg bg-muted/30 p-4">
              <div className="mb-2 flex items-baseline gap-3">
                <p className="text-3xl font-bold text-primary sm:text-4xl">
                  ₹{finalPrice.toLocaleString("en-IN")}
                </p>
                {discountPercentage > 0 && (
                  <>
                    <p className="text-xl text-muted-foreground line-through">
                      ₹{product.price.toLocaleString("en-IN")}
                    </p>
                    <span className="text-sm font-semibold text-green-600">
                      Save ₹{(product.price - finalPrice).toLocaleString("en-IN")}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Inclusive of all taxes</p>
            </div>

            {/* Highlights */}
            {product.highlights && product.highlights.length > 0 && (
              <div>
                <h2 className="mb-3 text-lg font-semibold">Highlights</h2>
                <ul className="space-y-2">
                  {product.highlights.map((highlight, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                      <span className="text-sm">{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Services Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {product.warranty && (
                <Card>
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <Shield className="mt-0.5 h-5 w-5 text-primary" />
                      <div>
                        <CardTitle className="text-sm">
                          {product.warranty.duration || "Warranty"}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {product.warranty.type || "Manufacturer Warranty"}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              )}

              {product.returnPolicy && product.returnPolicy.returnable && (
                <Card>
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <Package className="mt-0.5 h-5 w-5 text-primary" />
                      <div>
                        <CardTitle className="text-sm">
                          {product.returnPolicy.duration || "7 Days"} Return
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Easy Return Policy
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              )}

              {product.shippingInfo && (
                <Card>
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <Truck className="mt-0.5 h-5 w-5 text-primary" />
                      <div>
                        <CardTitle className="text-sm">
                          {product.shippingInfo.freeShipping ? "Free Shipping" : "Shipping"}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {product.shippingInfo.estimatedDelivery || "3-5 Days"}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              )}
            </div>

            <Separator />

            {/* Tabs for Details */}
            <Tabs defaultValue="description" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="description">Description</TabsTrigger>
                <TabsTrigger value="specifications">Specs</TabsTrigger>
                <TabsTrigger value="features">Features</TabsTrigger>
                <TabsTrigger value="info">More Info</TabsTrigger>
              </TabsList>

              <TabsContent value="description" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Product Description</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-line leading-relaxed text-muted-foreground">
                      {product.description || "No description available."}
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="specifications" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Technical Specifications</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {product.specs && Object.keys(product.specs).length > 0 ? (
                      <div className="space-y-3">
                        {Object.entries(product.specs).map(([key, value]) => (
                          <div
                            key={key}
                            className="flex items-center justify-between rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                          >
                            <span className="text-sm font-medium">{key}</span>
                            <span className="text-sm text-muted-foreground">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No specifications available.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="features" className="space-y-4">
                {product.features && product.features.length > 0 ? (
                  product.features.map((feature, index) => (
                    <Card key={index}>
                      <CardHeader>
                        <CardTitle className="text-lg">{feature.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="leading-relaxed text-muted-foreground">
                          {feature.description}
                        </p>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <Card>
                    <CardContent className="p-6">
                      <p className="text-center text-sm text-muted-foreground">
                        No detailed features available.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="info" className="space-y-4">
                {product.warranty?.details && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Warranty Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {product.warranty.details}
                      </p>
                    </CardContent>
                  </Card>
                )}

                {product.returnPolicy?.details && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Return & Replacement Policy</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {product.returnPolicy.details}
                      </p>
                    </CardContent>
                  </Card>
                )}

                {product.shippingInfo?.details && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Shipping Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {product.shippingInfo.details}
                      </p>
                    </CardContent>
                  </Card>
                )}

                {product.manufacturerDetails && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Manufacturer Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {product.manufacturerDetails.name && (
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">
                            {product.manufacturerDetails.name}
                          </span>
                        </div>
                      )}
                      {product.manufacturerDetails.country && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">
                            {product.manufacturerDetails.country}
                          </span>
                        </div>
                      )}
                      {product.manufacturerDetails.address && (
                        <p className="pl-6 text-sm text-muted-foreground">
                          {product.manufacturerDetails.address}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
