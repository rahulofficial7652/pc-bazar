import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/order";
import { createOrderForUser } from "@/lib/orders/createOrder";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ForbiddenError,
} from "@/lib/errors";

// GET - List orders (Admin with ?admin=true sees all, User sees own)
export async function GET(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            throw new UnauthorizedError("Please login to view orders");
        }

        const { searchParams } = new URL(req.url);
        const rawLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
        const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
        const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
        const isAdminView = searchParams.get("admin") === "true";

        let query: Record<string, unknown> = {};
        if (isAdminView) {
            if (session.user.role !== "ADMIN") {
                throw new ForbiddenError("Admin access required to view all orders");
            }
        } else {
            if (session.user.id === "admin") {
                return ApiResponse.success({ orders: [], total: 0, page, limit });
            }
            query = { user: session.user.id };
        }

        const [orders, total] = await Promise.all([
            Order.find(query)
                .populate("user", "name email")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Order.countDocuments(query),
        ]);

        return ApiResponse.success({ orders, total, page, limit });
    } catch (error) {
        return handleRouteError(error, "GET /api/v1/orders");
    }
}

// POST - Create Order
export async function POST(req: NextRequest) {
    try {
        await connectDB();
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            throw new UnauthorizedError("Please login to create an order");
        }

        const body = await req.json();
        const { items, shippingAddress, paymentMethod } = body;

        const order = await createOrderForUser({
            userId: session.user.id,
            items,
            shippingAddress,
            paymentMethod,
        });

        return ApiResponse.success(order, "Order placed successfully", 201);
    } catch (error) {
        return handleRouteError(error, "POST /api/v1/orders");
    }
}
