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
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  DatabaseError,
} from "@/lib/errors";

const ALLOWED_BULK_ACTIONS = new Set(["activate", "deactivate", "delete"]);

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required");
    }
    if (session.user.role !== "ADMIN") {
      throw new ForbiddenError("Admin access required");
    }

    const body = await req.json();
    const { ids, action } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new ValidationError("At least one product ID is required");
    }

    if (ids.length > 100) {
      throw new ValidationError("Cannot process more than 100 products at once");
    }

    if (!ids.every((id) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id))) {
      throw new ValidationError("All product IDs must be valid ObjectIds");
    }

    if (typeof action !== "string" || !ALLOWED_BULK_ACTIONS.has(action)) {
      throw new ValidationError("Action must be activate, deactivate, or delete");
    }

    await connectDB();

    try {
      if (action === "delete") {
        const productsToDelete = await Product.find({ _id: { $in: ids } })
          .select("images")
          .lean();
        const imageUrls = collectProductImageUrls(productsToDelete);

        const result = await Product.deleteMany({ _id: { $in: ids } });

        if (imageUrls.length > 0) {
          const unreferencedUrls =
            await filterUnreferencedProductImageUrls(imageUrls);
          if (unreferencedUrls.length > 0) {
            await deleteCloudinaryImages(unreferencedUrls);
          }
        }

        return ApiResponse.success(
          { deletedCount: result.deletedCount, action },
          `${result.deletedCount} products deleted`
        );
      }

      const isActive = action === "activate";
      const result = await Product.updateMany(
        { _id: { $in: ids } },
        { $set: { isActive } }
      );

      return ApiResponse.success(
        { modifiedCount: result.modifiedCount, action },
        `${result.modifiedCount} products ${isActive ? "activated" : "deactivated"}`
      );
    } catch (dbError) {
      throw new DatabaseError("Failed to execute bulk product update", {
        originalError: dbError,
      });
    }
  } catch (error) {
    return handleRouteError(error, "POST /api/v1/products/bulk");
  }
}
