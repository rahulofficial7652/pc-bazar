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

async function getCollections(): Promise<CollectionWithProducts[]> {
  try {
    await connectDB();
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
              },
            },
            { $sort: { createdAt: -1 } },
            { $limit: 4 },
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

export default async function CollectionPage() {
  const collections = await getCollections();
  return <CollectionBrowser collections={collections} />;
}
