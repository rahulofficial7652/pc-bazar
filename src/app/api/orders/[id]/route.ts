import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/order";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ResourceNotFoundError,
    ForbiddenError,
    ValidationError,
    DatabaseError,
} from "@/lib/errors";

const ALLOWED_ORDER_STATUSES = new Set([
    "PENDING",
    "CONFIRMED",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
]);

const ALLOWED_PAYMENT_STATUSES = new Set([
    "pending",
    "paid",
    "failed",
    "refunded",
]);

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid order ID");
        }

        // Auth check
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to view order");
        }

        // DB connection
        await connectDB();

        // Fetch order
        try {
            const order = await Order.findById(id).populate("user", "name email role");

            if (!order) {
                throw new ResourceNotFoundError("Order");
            }

            // Access Check: Admin or Order Owner
            const userEmail = session.user.email;
            const userRole = (session.user as { role?: string }).role;
            const orderOwnerEmail = (order.user as { email?: string } | null)?.email;

            if (userRole !== "ADMIN" && orderOwnerEmail !== userEmail) {
                throw new ForbiddenError("You can only view your own orders");
            }

            return ApiResponse.success(order);
        } catch (dbError) {
            if (dbError instanceof UnauthorizedError || dbError instanceof ForbiddenError || dbError instanceof ResourceNotFoundError) {
                throw dbError;
            }
            throw new DatabaseError("Failed to fetch order", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, `GET /api/orders/${(await params).id}`);
    }
}

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid order ID");
        }

        // Auth check - Admin only
        const session = await getServerSession(authOptions);
        if (!session || (session.user as { role?: string })?.role !== "ADMIN") {
            throw new ForbiddenError("Admin access required to update orders");
        }

        // Parse input
        const body = await req.json();
        const { status, paymentStatus } = body;

        // At least one field must be provided
        if (!status && !paymentStatus) {
            throw new ValidationError("No update fields provided");
        }

        if (status !== undefined && !ALLOWED_ORDER_STATUSES.has(status)) {
            throw new ValidationError(
                "Status must be one of PENDING, CONFIRMED, SHIPPED, DELIVERED, CANCELLED"
            );
        }

        if (paymentStatus !== undefined && !ALLOWED_PAYMENT_STATUSES.has(paymentStatus)) {
            throw new ValidationError(
                "Payment status must be one of pending, paid, failed, refunded"
            );
        }

        // DB connection
        await connectDB();

        // Build update data
        const updateData: {
            status?: string;
            paymentStatus?: string;
            isPaid?: boolean;
            paidAt?: Date | null;
        } = {};
        if (status) updateData.status = status;
        if (paymentStatus) {
            updateData.paymentStatus = paymentStatus;
            if (paymentStatus === "paid") {
                updateData.isPaid = true;
                updateData.paidAt = new Date();
            } else {
                updateData.isPaid = false;
                updateData.paidAt = null;
            }
        }

        // Update order
        try {
            const updatedOrder = await Order.findByIdAndUpdate(id, updateData, {
                new: true,
                runValidators: true,
            });

            if (!updatedOrder) {
                throw new ResourceNotFoundError("Order");
            }

            return ApiResponse.success(updatedOrder, "Order updated successfully");
        } catch (dbError) {
            if (dbError instanceof ResourceNotFoundError) {
                throw dbError;
            }
            throw new DatabaseError("Failed to update order", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, `PATCH /api/orders/${(await params).id}`);
    }
}
