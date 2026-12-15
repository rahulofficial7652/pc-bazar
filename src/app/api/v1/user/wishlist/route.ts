
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/user";
import { Product } from "@/models/product";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ResourceNotFoundError,
    ValidationError
} from "@/lib/errors";

export async function GET() {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Please login to view your wishlist");
        }

        const user = await User.findOne({ email: session.user.email }).populate("wishlist");

        if (!user) {
            // Return empty instead of error to avoid toast on every page
            return ApiResponse.success([], "Wishlist empty (User record pending)");
        }

        return ApiResponse.success(user.wishlist, "Wishlist fetched successfully");

    } catch (error) {
        return handleRouteError(error, "GET /api/v1/user/wishlist");
    }
}

export async function POST(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Login required");
        }

        const { productId } = await req.json();

        if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
            throw new ValidationError("Valid product ID is required");
        }

        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            throw new UnauthorizedError("User record not found. Please log in again.");
        }

        const productExists = await Product.exists({ _id: productId, isActive: true });
        if (!productExists) {
            throw new ResourceNotFoundError("Product");
        }

        const alreadyInWishlist = user.wishlist.some(
            (id: mongoose.Types.ObjectId) => id.toString() === productId
        );

        let message = "";
        if (!alreadyInWishlist) {
            user.wishlist.push(productId);
            message = "Added to wishlist";
        } else {
            message = "Already in wishlist";
        }

        await user.save();

        await user.populate({ path: "wishlist", model: Product });

        return ApiResponse.success(user.wishlist, message);

    } catch (error) {
        return handleRouteError(error, "POST /api/v1/user/wishlist");
    }
}

export async function DELETE(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Login required");
        }

        const { searchParams } = new URL(req.url);
        const productId = searchParams.get("productId");

        if (!productId) {
            throw new ValidationError("Product ID is required");
        }

        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            throw new UnauthorizedError("User record not found. Please log in again.");
        }

        user.wishlist = user.wishlist.filter(
            (id: mongoose.Types.ObjectId) => id.toString() !== productId
        );

        await user.save();

        await user.populate({ path: "wishlist", model: Product });

        return ApiResponse.success(user.wishlist, "Removed from wishlist");

    } catch (error) {
        return handleRouteError(error, "DELETE /api/v1/user/wishlist");
    }
}
