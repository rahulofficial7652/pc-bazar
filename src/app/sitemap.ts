import type { MetadataRoute } from "next";
import { connectDB } from "@/lib/db";
import { Category } from "@/models/category";
import { Product } from "@/models/product";
import { SITE_URL } from "@/lib/seo/site";
import { logger } from "@/lib/utils/logger";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/collection`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy-policy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.4,
    },
  ];

  try {
    await connectDB();

    const [categories, products] = await Promise.all([
      Category.find({ isActive: true })
        .select("slug updatedAt")
        .lean<Array<{ slug: string; updatedAt?: Date }>>(),
      Product.find({ isActive: true })
        .select("slug updatedAt")
        .lean<Array<{ slug: string; updatedAt?: Date }>>(),
    ]);

    const categoryEntries: MetadataRoute.Sitemap = categories.map((cat) => ({
      url: `${SITE_URL}/collection/category/${cat.slug}`,
      lastModified: cat.updatedAt || new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
      url: `${SITE_URL}/collection/${product.slug}`,
      lastModified: product.updatedAt || new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    }));

    return [...staticEntries, ...categoryEntries, ...productEntries];
  } catch (error) {
    logger.error("Failed to generate dynamic sitemap entries", error);
    return staticEntries;
  }
}
