import { connectDB } from "@/lib/db";
import { Category } from "@/models/category";
import { Product } from "@/models/product";
import { ApiResponse } from "@/lib/utils/apiResponse";
import { handleRouteError, DatabaseError } from "@/lib/errors";

export async function GET() {
  try {
    await connectDB();

    try {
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

      return ApiResponse.success(collections);
    } catch (dbError) {
      throw new DatabaseError("Failed to fetch collections", {
        originalError: dbError,
      });
    }
  } catch (error) {
    return handleRouteError(error, "GET /api/v1/collections");
  }
}
