import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/models/product";
import { Category as CategoryModel } from "@/models/category";
import { Product } from "@/types";
import { SITE_URL } from "@/lib/seo/site";
import { ProductDetailClient } from "@/components/products/ProductDetailClient";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

async function getProductBySlugOrId(slugOrId: string): Promise<Product | null> {
  await connectDB();

  const filter = /^[0-9a-fA-F]{24}$/.test(slugOrId)
    ? { _id: slugOrId, isActive: true }
    : { slug: slugOrId, isActive: true };

  const productDoc = await ProductModel.findOne(filter)
    .populate({ path: "category", model: CategoryModel })
    .lean();

  if (!productDoc) {
    return null;
  }

  return JSON.parse(JSON.stringify(productDoc)) as Product;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const product = await getProductBySlugOrId(slug);
    if (!product) {
      return {
        title: "Product Not Found",
      };
    }

    const title = product.metaTitle || product.name;
    const description =
      product.metaDescription ||
      product.description ||
      `Buy ${product.name} online at PC Bazar with genuine warranty and fast delivery across India.`;
    const canonicalPath = `/collection/${product.slug}`;
    const ogImage = product.images?.[0] || "/logo.jpeg";

    return {
      title,
      description,
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title: `${title} | PC Bazar`,
        description,
        url: `${SITE_URL}${canonicalPath}`,
        images: [{ url: ogImage, alt: product.name }],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | PC Bazar`,
        description,
        images: [ogImage],
      },
    };
  } catch {
    return {
      title: "Product Details",
    };
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProductBySlugOrId(slug);

  if (!product) {
    notFound();
  }

  const effectivePrice =
    typeof product.discountPrice === "number" &&
    product.discountPrice < product.price
      ? product.discountPrice
      : product.price;
  const productUrl = `${SITE_URL}/collection/${product.slug}`;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image:
      product.images && product.images.length > 0
        ? product.images
        : [`${SITE_URL}/logo.jpeg`],
    description:
      product.description || product.metaDescription || product.name,
    ...(product.brand
      ? { brand: { "@type": "Brand", name: product.brand } }
      : {}),
    offers: {
      "@type": "Offer",
      price: effectivePrice,
      priceCurrency: "INR",
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      url: productUrl,
    },
  };

  const breadcrumbItems: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item: string;
  }> = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: SITE_URL,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Collection",
      item: `${SITE_URL}/collection`,
    },
  ];

  if (typeof product.category === "object" && product.category?.slug) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: product.category.name,
      item: `${SITE_URL}/collection/category/${product.category.slug}`,
    });
  }

  breadcrumbItems.push({
    "@type": "ListItem",
    position: breadcrumbItems.length + 1,
    name: product.name,
    item: productUrl,
  });

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductDetailClient product={product} />
    </>
  );
}
