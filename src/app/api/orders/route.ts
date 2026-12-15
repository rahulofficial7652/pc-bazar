import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/order";
import { createOrderForUser } from "@/lib/orders/createOrder";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    DatabaseError,
    ForbiddenError,
} from "@/lib/errors";

export async function GET(req: Request) {
    try {
        // Auth check
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to view orders");
        }

        const userId = (session.user as { id?: string }).id;
        const userRole = (session.user as { role?: string }).role;

        // DB connection
        await connectDB();

        // Parse query params
        const { searchParams } = new URL(req.url);
        const limit = searchParams.get("limit");
        const isAdminView = searchParams.get("admin") === "true";

        let query: Record<string, unknown> = {};

        // If admin view is requested, verify permissions
        if (isAdminView) {
            if (userRole !== "ADMIN") {
                throw new ForbiddenError("Admin access required to view all orders");
            }
            // Admin can see all orders, no filter
        } else {
            // User can only see their own orders
            // If they are a static admin, they don't have orders in DB by default
            if (userId === "admin") {
                return ApiResponse.success({ orders: [] });
            }
            query = { user: userId };
        }

        // Fetch orders
        try {
            const orders = await Order.find(query)
                .populate("user", "name email")
                .sort({ createdAt: -1 })
                .limit(limit ? parseInt(limit, 10) : 0);

            return ApiResponse.success({ orders });
        } catch (dbError) {
            throw new DatabaseError("Failed to fetch orders", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, "GET /api/orders");
    }
}

export async function POST(req: Request) {
    try {
        // Auth check
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to create order");
        }

        const postUserId = (session.user as { id?: string }).id;
        if (!postUserId) {
            throw new UnauthorizedError("Please login to create order");
        }

        // DB connection
        await connectDB();

        // If it's a static admin not in DB, they can't create orders
        if (postUserId === "admin") {
            throw new ForbiddenError("Static admin cannot create orders. Please use a registered account.");
        }

        const body = await req.json();
        const { items, shippingAddress, paymentMethod } = body;

        const newOrder = await createOrderForUser({
            userId: postUserId,
            items,
            shippingAddress,
            paymentMethod,
        });

        return ApiResponse.success(
            { order: newOrder },
            "Order created successfully",
            201
        );
    } catch (error) {
        return handleRouteError(error, "POST /api/orders");
    }
}
