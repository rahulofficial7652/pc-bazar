import { Product } from "@/models/product";

export interface ProductImageFields {
  images?: unknown;
  thumbnail?: unknown;
}

/**
 * Extracts unique, trimmed, non-empty image URLs from one or more product records.
 */
export function collectProductImageUrls(
  products: ProductImageFields | ProductImageFields[]
): string[] {
  const list = Array.isArray(products) ? products : [products];
  const urls: string[] = [];

  for (const product of list) {
    if (Array.isArray(product.images)) {
      for (const img of product.images) {
        if (typeof img === "string" && img.trim()) {
          urls.push(img.trim());
        }
      }
    }

    if (typeof product.thumbnail === "string" && product.thumbnail.trim()) {
      urls.push(product.thumbnail.trim());
    }
  }

  return Array.from(new Set(urls));
}

/**
 * Filters out image URLs that are still referenced by any remaining Product document in MongoDB.
 * Returns an empty array if the lookup fails so shared assets are never deleted erroneously.
 */
export async function filterUnreferencedProductImageUrls(
  candidateUrls: string[]
): Promise<string[]> {
  const uniqueCandidates = Array.from(
    new Set(
      candidateUrls
        .filter((url): url is string => typeof url === "string")
        .map((url) => url.trim())
        .filter(Boolean)
    )
  );

  if (uniqueCandidates.length === 0) {
    return [];
  }

  try {
    const remainingReferencingProducts = await Product.find({
      $or: [
        { images: { $in: uniqueCandidates } },
        { thumbnail: { $in: uniqueCandidates } },
      ],
    })
      .select("images thumbnail")
      .lean();

    const stillReferencedSet = new Set(
      collectProductImageUrls(
        remainingReferencingProducts as ProductImageFields[]
      )
    );

    return uniqueCandidates.filter((url) => !stillReferencedSet.has(url));
  } catch (err) {
    console.error(
      "[Cloudinary] Failed to check remaining product image references:",
      err
    );
    return [];
  }
}
