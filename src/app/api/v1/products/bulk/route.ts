import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product } from "@/models/product";
import { ApiResponse } from "@/lib/utils/apiResponse";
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
    if ((session.user as { role?: string }).role !== "ADMIN") {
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
      const isActive = action === "activate";
      // Soft-delete aligns with DELETE /api/v1/products/[id] and preserves order history references
      const result = await Product.updateMany(
        { _id: { $in: ids } },
        { $set: { isActive } }
      );

      const message =
        action === "delete"
          ? `${result.modifiedCount} products deleted`
          : `${result.modifiedCount} products ${isActive ? "activated" : "deactivated"}`;

      return ApiResponse.success(
        { modifiedCount: result.modifiedCount, action },
        message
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
