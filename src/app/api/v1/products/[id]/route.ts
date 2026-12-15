import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product } from "@/models/product";
import { ApiResponse } from "@/lib/utils/apiResponse";
import { deleteCloudinaryImages } from "@/lib/cloudinary/deleteImages";
import {
  collectProductImageUrls,
  filterUnreferencedProductImageUrls,
} from "@/lib/cloudinary/productImages";
import {
  handleRouteError,
  ForbiddenError,
  UnauthorizedError,
  ResourceNotFoundError,
  DatabaseError,
  ValidationError,
} from "@/lib/errors";

const ALLOWED_PRODUCT_UPDATE_FIELDS = [
  "name",
  "slug",
  "description",
  "price",
  "discountPrice",
  "stock",
  "category",
  "brand",
  "images",
  "specs",
  "highlights",
  "features",
  "warranty",
  "returnPolicy",
  "shippingInfo",
  "manufacturerDetails",
  "metaTitle",
  "metaDescription",
  "tags",
  "isActive",
  "isFeatured",
] as const;

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// GET a single product by ID or slug
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;

    try {
      let product;

      // Check if it's a valid MongoDB ObjectId (24 hex characters)
      if (/^[0-9a-fA-F]{24}$/.test(id)) {
        // It's an ID
        product = await Product.findById(id).populate("category");
      } else {
        // It's a slug
        product = await Product.findOne({ slug: id, isActive: true }).populate("category");
      }

      if (!product || !product.isActive) {
        throw new ResourceNotFoundError("Product");
      }

      return ApiResponse.success(product);
    } catch (dbError) {
      if (dbError instanceof ResourceNotFoundError) {
        throw dbError;
      }
      throw new DatabaseError("Failed to fetch product", { originalError: dbError });
    }
  } catch (error) {
    return handleRouteError(error, `GET /api/v1/products/${(await params).id}`);
  }
}

// UPDATE a product by ID
export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError("Invalid product ID");
    }

    // Auth check - Admin only
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required");
    }
    if (session.user.role !== "ADMIN") {
      throw new ForbiddenError("Admin access required to update products");
    }

    // Parse input
    const body = await req.json();

    const existingProduct = await Product.findById(id);
    if (!existingProduct) {
      throw new ResourceNotFoundError("Product");
    }

    const updateData: Record<string, unknown> = {};
    for (const field of ALLOWED_PRODUCT_UPDATE_FIELDS) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    if (updateData.images !== undefined && !Array.isArray(updateData.images)) {
      throw new ValidationError("Images must be an array of URLs");
    }

    const shouldCleanRemovedImages = Array.isArray(updateData.images);
    const previousImageUrls = shouldCleanRemovedImages
      ? collectProductImageUrls(existingProduct)
      : [];

    // Sanitize and enforce discountPrice < price using existing values when partial
    if (body.price !== undefined || body.discountPrice !== undefined) {
      let finalPrice =
        body.price !== undefined ? Number(body.price) : existingProduct.price;
      let finalDiscountPrice =
        body.discountPrice !== undefined
          ? body.discountPrice === null || body.discountPrice === ""
            ? null
            : Number(body.discountPrice)
          : existingProduct.discountPrice ?? null;

      if (Number.isNaN(finalPrice) || finalPrice < 0) {
        throw new ValidationError("Price must be a valid non-negative number");
      }
      if (
        finalDiscountPrice !== null &&
        (Number.isNaN(finalDiscountPrice) || finalDiscountPrice < 0)
      ) {
        throw new ValidationError("Discount Price must be a valid non-negative number");
      }

      if (finalDiscountPrice !== null) {
        if (finalDiscountPrice > finalPrice) {
          const temp = finalPrice;
          finalPrice = finalDiscountPrice;
          finalDiscountPrice = temp;
        } else if (finalDiscountPrice === finalPrice) {
          finalDiscountPrice = null;
        }
      }

      updateData.price = finalPrice;
      updateData.discountPrice = finalDiscountPrice;
    }

    // Update product with error handling
    try {
      const updatedProduct = await Product.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      });

      if (!updatedProduct) {
        throw new ResourceNotFoundError("Product");
      }

      if (shouldCleanRemovedImages) {
        const nextImageUrlSet = new Set(collectProductImageUrls(updatedProduct));
        const removedImageUrls = previousImageUrls.filter(
          (url) => !nextImageUrlSet.has(url)
        );
        if (removedImageUrls.length > 0) {
          const unreferencedUrls =
            await filterUnreferencedProductImageUrls(removedImageUrls);
          if (unreferencedUrls.length > 0) {
            await deleteCloudinaryImages(unreferencedUrls);
          }
        }
      }

      return ApiResponse.success(updatedProduct, "Product updated successfully");
    } catch (dbError) {
      if (dbError instanceof ResourceNotFoundError) {
        throw dbError;
      }
      throw new DatabaseError("Failed to update product", { originalError: dbError });
    }
  } catch (error) {
    return handleRouteError(error, `PUT /api/v1/products/${(await params).id}`);
  }
}

export async function PATCH(req: NextRequest, context: RouteParams) {
  return PUT(req, context);
}

// DELETE a product by ID and clean up associated Cloudinary images
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError("Invalid product ID");
    }

    // Auth check - Admin only
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required");
    }
    if (session.user.role !== "ADMIN") {
      throw new ForbiddenError("Admin access required to delete products");
    }

    try {
      const existingProduct = await Product.findById(id);
      if (!existingProduct) {
        throw new ResourceNotFoundError("Product");
      }

      const imageUrlsToDelete = collectProductImageUrls(existingProduct);
      await Product.findByIdAndDelete(id);

      if (imageUrlsToDelete.length > 0) {
        const unreferencedUrls =
          await filterUnreferencedProductImageUrls(imageUrlsToDelete);
        if (unreferencedUrls.length > 0) {
          await deleteCloudinaryImages(unreferencedUrls);
        }
      }

      return ApiResponse.success(
        { deletedProductId: id },
        "Product deleted successfully"
      );
    } catch (dbError) {
      if (dbError instanceof ResourceNotFoundError) {
        throw dbError;
      }
      throw new DatabaseError("Failed to delete product", { originalError: dbError });
    }
  } catch (error) {
    return handleRouteError(error, `DELETE /api/v1/products/${(await params).id}`);
  }
}
