import { v2 as cloudinary } from "cloudinary";

const CLOUDINARY_TRANSFORM_PREFIX_REGEX =
  /^(?:a|ac|af|ar|b|bo|c|co|cs|d|dl|dn|dpr|du|e|eo|f|fl|fn|fps|g|h|if|ki|l|o|p|pg|q|r|so|sp|t|u|vc|vs|w|x|y|z)_[^/]+$/;

const CLOUDINARY_USER_VARIABLE_REGEX = /^\$[a-zA-Z0-9_]+_[^/]+$/;

function isTransformationSegment(segment: string): boolean {
  if (!segment) {
    return false;
  }

  if (segment.includes(",")) {
    return segment
      .split(",")
      .every(
        (part) =>
          CLOUDINARY_TRANSFORM_PREFIX_REGEX.test(part) ||
          CLOUDINARY_USER_VARIABLE_REGEX.test(part)
      );
  }

  return (
    CLOUDINARY_TRANSFORM_PREFIX_REGEX.test(segment) ||
    CLOUDINARY_USER_VARIABLE_REGEX.test(segment)
  );
}

function ensureCloudinaryConfigured(): boolean {
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    console.error(
      "[Cloudinary] Missing server-side Cloudinary credentials for image deletion"
    );
    return false;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  return true;
}

/**
 * Extracts the Cloudinary public_id (preserving nested folders) from a delivery URL.
 * Returns null for empty strings, non-Cloudinary URLs, or URLs without `/upload/`.
 */
export function extractCloudinaryPublicId(imageUrl: string): string | null {
  if (!imageUrl || typeof imageUrl !== "string") {
    return null;
  }

  const trimmedUrl = imageUrl.trim();
  if (!trimmedUrl) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    return null;
  }

  if (parsedUrl.hostname !== "res.cloudinary.com") {
    return null;
  }

  const uploadMarker = "/upload/";
  const uploadIndex = parsedUrl.pathname.indexOf(uploadMarker);
  if (uploadIndex === -1) {
    return null;
  }

  const pathAfterUpload = parsedUrl.pathname.slice(
    uploadIndex + uploadMarker.length
  );
  if (!pathAfterUpload) {
    return null;
  }

  const segments = pathAfterUpload.split("/").filter(Boolean);
  if (segments.length === 0) {
    return null;
  }

  // Strip leading transformation segments, preserving at least the final asset segment
  let startIndex = 0;
  while (
    startIndex < segments.length - 1 &&
    isTransformationSegment(segments[startIndex])
  ) {
    startIndex += 1;
  }

  // Strip optional version segment (e.g. v1700000000) immediately preceding the public_id path
  if (
    startIndex < segments.length - 1 &&
    /^v\d+$/.test(segments[startIndex])
  ) {
    startIndex += 1;
  }

  const publicIdSegments = segments.slice(startIndex);
  if (publicIdSegments.length === 0) {
    return null;
  }

  let decodedSegments: string[];
  try {
    decodedSegments = publicIdSegments.map((segment) =>
      decodeURIComponent(segment)
    );
  } catch {
    decodedSegments = publicIdSegments;
  }

  const lastIndex = decodedSegments.length - 1;
  const lastSegment = decodedSegments[lastIndex];
  const extensionDotIndex = lastSegment.lastIndexOf(".");
  if (extensionDotIndex > 0) {
    decodedSegments[lastIndex] = lastSegment.slice(0, extensionDotIndex);
  }

  const publicId = decodedSegments.join("/").trim();
  return publicId || null;
}

/**
 * Deletes Cloudinary image assets in parallel for the provided URLs.
 * Failures and unexpected responses are logged on the backend only and never thrown.
 */
export async function deleteCloudinaryImages(
  imageUrls: string[]
): Promise<void> {
  if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
    return;
  }

  const uniqueUrls = Array.from(
    new Set(
      imageUrls
        .filter((url): url is string => typeof url === "string")
        .map((url) => url.trim())
        .filter(Boolean)
    )
  );

  if (uniqueUrls.length === 0) {
    return;
  }

  const uniquePublicIds = Array.from(
    new Set(
      uniqueUrls
        .map((url) => extractCloudinaryPublicId(url))
        .filter((publicId): publicId is string => Boolean(publicId))
    )
  );

  if (uniquePublicIds.length === 0) {
    return;
  }

  if (!ensureCloudinaryConfigured()) {
    return;
  }

  const results = await Promise.allSettled(
    uniquePublicIds.map((publicId) =>
      cloudinary.uploader.destroy(publicId, { resource_type: "image" })
    )
  );

  results.forEach((settlement, index) => {
    const publicId = uniquePublicIds[index];

    if (settlement.status === "rejected") {
      console.error(
        `[Cloudinary] Failed to delete image "${publicId}":`,
        settlement.reason
      );
      return;
    }

    const destroyResponse = settlement.value as { result?: string } | undefined;
    const status = destroyResponse?.result;

    if (status !== "ok" && status !== "not found") {
      console.error(
        `[Cloudinary] Unexpected destroy result for image "${publicId}":`,
        destroyResponse
      );
    }
  });
}
