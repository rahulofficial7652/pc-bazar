import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Category as CategoryModel } from "@/models/category";
import { Product as ProductModel } from "@/models/product";
import { Category, Product } from "@/types";
import { SITE_URL } from "@/lib/seo/site";
import { CategoryCollectionClient } from "@/components/products/CategoryCollectionClient";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const ITEMS_PER_PAGE = 12;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    await connectDB();
    const category = await CategoryModel.findOne({ slug, isActive: true })
      .select("name slug description")
      .lean<{ name: string; slug: string; description?: string } | null>();

    if (!category) {
      return {
        title: "Category Not Found",
      };
    }

    const description =
      category.description ||
      `Shop ${category.name} online at PC Bazar. Explore genuine PC hardware with warranty and fast dispatch across India.`;

    return {
      title: category.name,
      description,
      alternates: {
        canonical: `/collection/category/${category.slug}`,
      },
      openGraph: {
        title: `${category.name} | PC Bazar`,
        description,
        url: `${SITE_URL}/collection/category/${category.slug}`,
      },
    };
  } catch {
    return {
      title: "Category",
    };
  }
}

export default async function CategoryCollectionPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { slug } = await params;
  const resolvedSearch = await searchParams;
  const rawPage = Number.parseInt(resolvedSearch.page || "1", 10);
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  await connectDB();

  const categoryDoc = await CategoryModel.findOne({ slug, isActive: true }).lean();
  if (!categoryDoc) {
    notFound();
  }

  const category = JSON.parse(JSON.stringify(categoryDoc)) as Category;
  const query = { category: category._id, isActive: true };

  const [productDocs, totalProducts] = await Promise.all([
    ProductModel.find(query)
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * ITEMS_PER_PAGE)
      .limit(ITEMS_PER_PAGE)
      .lean(),
    ProductModel.countDocuments(query),
  ]);

  const products = JSON.parse(JSON.stringify(productDocs)) as Product[];
  const totalPages = Math.max(1, Math.ceil(totalProducts / ITEMS_PER_PAGE));

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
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
      {
        "@type": "ListItem",
        position: 3,
        name: category.name,
        item: `${SITE_URL}/collection/category/${category.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CategoryCollectionClient
        category={category}
        products={products}
        currentPage={currentPage}
        totalPages={totalPages}
        totalProducts={totalProducts}
        itemsPerPage={ITEMS_PER_PAGE}
      />
    </>
  );
}
