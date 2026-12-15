import type { Metadata } from "next";
import { connectDB } from "@/lib/db";
import { Category } from "@/models/category";
import { Product } from "@/models/product";
import { SITE_URL } from "@/lib/seo/site";
import { logger } from "@/lib/utils/logger";
import {
  CollectionBrowser,
  type CollectionWithProducts,
} from "@/components/products/CollectionBrowser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All PC Components & Hardware",
  description:
    "Browse custom PC components, graphics cards, processors, motherboards, RAM, storage, and peripherals by category at PC Bazar.",
  alternates: {
    canonical: "/collection",
  },
  openGraph: {
    title: "Shop All PC Components & Hardware | PC Bazar",
    description:
      "Browse custom PC components, graphics cards, processors, motherboards, RAM, storage, and peripherals by category at PC Bazar.",
    url: `${SITE_URL}/collection`,
  },
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getCollections(searchQuery: string): Promise<CollectionWithProducts[]> {
  try {
    await connectDB();

    const escaped = searchQuery ? escapeRegex(searchQuery) : "";
    const matchingCategoryIds = escaped
      ? await Category.find({
          isActive: true,
          name: { $regex: escaped, $options: "i" },
        }).distinct("_id")
      : [];

    const productSearchFilter = escaped
      ? {
          $or: [
            { category: { $in: matchingCategoryIds } },
            { name: { $regex: escaped, $options: "i" } },
            { description: { $regex: escaped, $options: "i" } },
            { brand: { $regex: escaped, $options: "i" } },
            { tags: { $regex: escaped, $options: "i" } },
          ],
        }
      : {};

    const collections = await Category.aggregate([
      { $match: { isActive: true } },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: Product.collection.name,
          let: { categoryId: "$_id" },
          pipeline: [
            {
              $match: {
                isActive: true,
                $expr: { $eq: ["$category", "$$categoryId"] },
                ...productSearchFilter,
              },
            },
            { $sort: { createdAt: -1 } },
            { $limit: escaped ? 12 : 4 },
          ],
          as: "products",
        },
      },
      { $match: { "products.0": { $exists: true } } },
    ]);

    return JSON.parse(JSON.stringify(collections)) as CollectionWithProducts[];
  } catch (error) {
    logger.error("Failed to fetch collections on SSR", error);
    return [];
  }
}

export default async function CollectionPage({
  searchParams,
}: {
  searchParams?: Promise<{ search?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const searchQuery = resolvedParams.search?.trim() || "";
  const collections = await getCollections(searchQuery);

  return (
    <CollectionBrowser
      collections={collections}
      searchQuery={searchQuery}
    />
  );
}
