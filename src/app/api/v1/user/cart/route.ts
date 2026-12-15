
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

interface CartSubdoc {
    product: mongoose.Types.ObjectId | Record<string, unknown> | null;
    quantity: number;
}
export async function GET() {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Please login to view your cart");
        }

        const user = await User.findOne({ email: session.user.email }).populate({
            path: "cart.product",
            model: Product
        });

        if (!user) {
            // If user has a session but no DB record (e.g. static admin not yet synced), 
            // return empty cart instead of throwing an error that triggers a toast.
            return ApiResponse.success([], "Cart empty (User record pending)");
        }

        // Filter out any products that might have been deleted but still exist in cart
        const validCart = user.cart.filter((item: CartSubdoc) => item.product != null);

        // Ensure calculations are done (if needed, but frontend can handle totals)
        // If we want to return total price, we can calculate here. 
        // For now, returning the populated cart is sufficient.

        return ApiResponse.success(validCart, "Cart fetched successfully");

    } catch (error) {
        return handleRouteError(error, "GET /api/v1/user/cart");
    }
}

// POST: Add to cart or update quantity
export async function POST(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Please login to add items to cart");
        }

        const { productId, quantity = 1 } = await req.json();

        if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
            throw new ValidationError("Valid product ID is required");
        }

        if (typeof quantity !== "number" || quantity < 1) {
            throw new ValidationError("Quantity must be at least 1");
        }

        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            // For POST, we still need the user to exist. 
            // But we should throw a clearer error or handle gracefully.
            throw new UnauthorizedError("User account not found. Please re-login.");
        }

        const product = await Product.findOne({ _id: productId, isActive: true }).select("stock isActive");
        if (!product) {
            throw new ResourceNotFoundError("Product");
        }

        const cartItemIndex = user.cart.findIndex(
            (item: CartSubdoc) => item.product?.toString() === productId
        );

        const existingCartQty = cartItemIndex > -1 ? Number(user.cart[cartItemIndex].quantity || 0) : 0;
        const totalRequestedQty = existingCartQty + quantity;

        // Check combined quantity against stock
        if (totalRequestedQty > product.stock) {
            throw new ValidationError(`Only ${product.stock} items left in stock`);
        }

        if (cartItemIndex > -1) {
            // Update quantity
            user.cart[cartItemIndex].quantity = totalRequestedQty;
        } else {
            // Add new item
            user.cart.push({ product: productId, quantity });
        }

        await user.save();

        await user.populate({ path: "cart.product", model: Product });
        const validCart = user.cart.filter((item: CartSubdoc) => item.product != null);

        return ApiResponse.success(validCart, "Item added to cart");

    } catch (error) {
        return handleRouteError(error, "POST /api/v1/user/cart");
    }
}

// PUT: Update cart item quantity directly (e.g., set specific quantity)
export async function PUT(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Login required");
        }

        const { productId, quantity } = await req.json();

        if (!productId || !mongoose.Types.ObjectId.isValid(productId) || quantity === undefined) {
            throw new ValidationError("Valid product ID and quantity are required");
        }

        if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) {
            // If quantity is 0 or less, consider it a removal request or invalid
            // Let's treat 0 as remove, or throw error. Best to require > 0 here and use DELETE for removal.
            throw new ValidationError("Quantity must be at least 1");
        }

        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            throw new UnauthorizedError("User account not found. Please re-login.");
        }

        const cartItemIndex = user.cart.findIndex(
            (item: CartSubdoc) => item.product?.toString() === productId
        );

        if (cartItemIndex === -1) {
            throw new ResourceNotFoundError("Item not found in cart");
        }

        // Verify product is active and has sufficient stock
        const product = await Product.findOne({ _id: productId, isActive: true }).select("stock isActive");
        if (!product) {
            throw new ResourceNotFoundError("Product");
        }
        if (product.stock < quantity) {
            throw new ValidationError(`Only ${product.stock} items available`);
        }

        user.cart[cartItemIndex].quantity = quantity;
        await user.save(); // Save the updated user document

        await user.populate({ path: "cart.product", model: Product });
        const validCart = user.cart.filter((item: CartSubdoc) => item.product != null);

        return ApiResponse.success(validCart, "Cart updated");

    } catch (error) {
        return handleRouteError(error, "PUT /api/v1/user/cart");
    }
}

// DELETE: Remove item from cart
export async function DELETE(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);

        if (!session || !session.user) {
            throw new UnauthorizedError("Login required");
        }

        // Assuming productId is passed via query param or body. Query param is standard for DELETE.
        const { searchParams } = new URL(req.url);
        const productId = searchParams.get("productId");

        if (!productId) {
            throw new ValidationError("Product ID is required");
        }

        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            throw new UnauthorizedError("User account not found. Please re-login.");
        }

        // Filter out the item
        user.cart = user.cart.filter(
            (item: CartSubdoc) => item.product?.toString() !== productId
        );

        await user.save();

        await user.populate({ path: "cart.product", model: Product });
        const validCart = user.cart.filter((item: CartSubdoc) => item.product != null);

        return ApiResponse.success(validCart, "Item removed from cart");

    } catch (error) {
        return handleRouteError(error, "DELETE /api/v1/user/cart");
    }
}
