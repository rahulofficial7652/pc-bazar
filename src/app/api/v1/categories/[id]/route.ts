import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { Category } from "@/models/category";
import { connectDB } from "@/lib/db";
import { ApiResponse } from "@/lib/utils/apiResponse";
import { deleteCloudinaryImages } from "@/lib/cloudinary/deleteImages";
import {
  handleRouteError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  DuplicateResourceError,
  ResourceNotFoundError,
  DatabaseError,
} from "@/lib/errors";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required");
    }
    if (session.user.role !== "ADMIN") {
      throw new ForbiddenError("Admin access required to update categories");
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError("Invalid category ID");
    }

    const body = await req.json();
    const { name, slug, description, isActive } = body;

    const updateData: {
      name?: string;
      slug?: string;
      description?: string;
      isActive?: boolean;
    } = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        throw new ValidationError("Category name cannot be empty");
      }
      updateData.name = name.trim();
    }

    if (slug !== undefined) {
      if (typeof slug !== "string" || !slug.trim()) {
        throw new ValidationError("Category slug cannot be empty");
      }
      updateData.slug = slug.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        throw new ValidationError("Description must be a string");
      }
      updateData.description = description;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        throw new ValidationError("isActive must be a boolean");
      }
      updateData.isActive = isActive;
    }

    if (Object.keys(updateData).length === 0) {
      throw new ValidationError("At least one valid field must be provided");
    }

    await connectDB();

    try {
      if (updateData.slug) {
        const duplicate = await Category.findOne({
          slug: updateData.slug,
          _id: { $ne: id },
        });
        if (duplicate) {
          throw new DuplicateResourceError("Category with this slug");
        }
      }

      const updatedCategory = await Category.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      });

      if (!updatedCategory) {
        throw new ResourceNotFoundError("Category");
      }

      return ApiResponse.success(updatedCategory, "Category updated successfully");
    } catch (dbError) {
      if (
        dbError instanceof DuplicateResourceError ||
        dbError instanceof ResourceNotFoundError
      ) {
        throw dbError;
      }
      throw new DatabaseError("Failed to update category", {
        originalError: dbError,
      });
    }
  } catch (error) {
    return handleRouteError(error, "PUT /api/v1/categories/[id]");
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError("Invalid category ID");
    }

    // Auth Check
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required");
    }
    if (session.user.role !== "ADMIN") {
      throw new ForbiddenError("Admin access required to delete categories");
    }

    const category = await Category.findById(id);
    if (!category || !category.isActive) {
      throw new ResourceNotFoundError("Category");
    }

    // Soft Delete
    category.isActive = false;
    await category.save();

    const categoryImage = (category as { image?: unknown }).image;
    if (typeof categoryImage === "string" && categoryImage.trim()) {
      await deleteCloudinaryImages([categoryImage]);
    }

    return ApiResponse.success({ id }, "Category deleted successfully");
  } catch (error) {
    return handleRouteError(error, "DELETE /api/v1/categories/[id]");
  }
}
