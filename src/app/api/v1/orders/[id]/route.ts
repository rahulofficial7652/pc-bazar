import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/order";
import { Product } from "@/models/product";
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

interface OrderItemSubdoc {
    product: mongoose.Types.ObjectId | string;
    name: string;
    quantity: number;
}

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid order ID");
        }

        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to view order");
        }

        await connectDB();

        try {
            const order = await Order.findById(id).populate("user", "name email role");

            if (!order) {
                throw new ResourceNotFoundError("Order");
            }

            const orderOwnerEmail = (order.user as { email?: string } | null)?.email;

            if (session.user.role !== "ADMIN" && orderOwnerEmail !== session.user.email) {
                throw new ForbiddenError("You can only view your own orders");
            }

            return ApiResponse.success(order);
        } catch (dbError) {
            if (
                dbError instanceof UnauthorizedError ||
                dbError instanceof ForbiddenError ||
                dbError instanceof ResourceNotFoundError
            ) {
                throw dbError;
            }
            throw new DatabaseError("Failed to fetch order", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, `GET /api/v1/orders/${(await params).id}`);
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

        const session = await getServerSession(authOptions);
        if (!session?.user) {
            throw new UnauthorizedError("Authentication required");
        }
        if (session.user.role !== "ADMIN") {
            throw new ForbiddenError("Admin access required to update orders");
        }

        const body = await req.json();
        const { status, paymentStatus, isPaid } = body;

        if (status === undefined && paymentStatus === undefined && isPaid === undefined) {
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

        if (isPaid !== undefined && typeof isPaid !== "boolean") {
            throw new ValidationError("isPaid must be a boolean");
        }

        await connectDB();

        const existingOrder = await Order.findById(id);
        if (!existingOrder) {
            throw new ResourceNotFoundError("Order");
        }

        const updateData: {
            status?: string;
            paymentStatus?: string;
            isPaid?: boolean;
            paidAt?: Date | null;
            stockDeducted?: boolean;
        } = {};

        if (status) {
            updateData.status = status;
        }

        // Keep paymentStatus and isPaid synchronized for manual payment updates
        if (paymentStatus !== undefined) {
            updateData.paymentStatus = paymentStatus;
            const resolvedIsPaid = isPaid !== undefined ? isPaid : paymentStatus === "paid";
            updateData.isPaid = resolvedIsPaid;
            updateData.paidAt = resolvedIsPaid ? existingOrder.paidAt || new Date() : null;
        } else if (isPaid !== undefined) {
            updateData.isPaid = isPaid;
            updateData.paymentStatus = isPaid ? "paid" : "pending";
            updateData.paidAt = isPaid ? existingOrder.paidAt || new Date() : null;
        }

        // Aggregate order item quantities per product for atomic stock adjustments
        const aggregatedItems = new Map<string, { name: string; quantity: number }>();
        for (const item of existingOrder.items as OrderItemSubdoc[]) {
            const productId = item.product.toString();
            const existing = aggregatedItems.get(productId);
            aggregatedItems.set(productId, {
                name: item.name,
                quantity: (existing?.quantity || 0) + Number(item.quantity || 0),
            });
        }

        const decremented: Array<{ productId: string; quantity: number }> = [];
        let claimedDeductionLock = false;
        let claimedRestoreLock = false;

        // Atomically claim stockDeduction lock on DELIVERED so concurrent requests cannot double-deduct
        if (status === "DELIVERED" && !existingOrder.stockDeducted) {
            const claimedOrder = await Order.findOneAndUpdate(
                { _id: id, stockDeducted: false },
                { $set: { stockDeducted: true } },
                { new: true }
            );

            if (claimedOrder) {
                claimedDeductionLock = true;
                try {
                    for (const [productId, info] of aggregatedItems.entries()) {
                        const updatedProduct = await Product.findOneAndUpdate(
                            { _id: productId, stock: { $gte: info.quantity } },
                            { $inc: { stock: -info.quantity } },
                            { new: true }
                        );

                        if (!updatedProduct) {
                            throw new ValidationError(
                                `Cannot mark order as delivered: "${info.name}" is out of stock or has insufficient inventory`
                            );
                        }

                        decremented.push({ productId, quantity: info.quantity });
                    }
                } catch (stockError) {
                    if (decremented.length > 0) {
                        await Promise.all(
                            decremented.map((entry) =>
                                Product.updateOne(
                                    { _id: entry.productId },
                                    { $inc: { stock: entry.quantity } }
                                )
                            )
                        );
                    }
                    await Order.updateOne(
                        { _id: id },
                        { $set: { stockDeducted: false } }
                    );
                    throw stockError;
                }
            }
        }

        // Atomically claim restore lock if a previously delivered order is cancelled/returned
        if (status === "CANCELLED" && existingOrder.stockDeducted) {
            const restoreClaimed = await Order.findOneAndUpdate(
                { _id: id, stockDeducted: true },
                { $set: { stockDeducted: false } },
                { new: true }
            );

            if (restoreClaimed) {
                claimedRestoreLock = true;
                await Promise.all(
                    Array.from(aggregatedItems.entries()).map(([productId, info]) =>
                        Product.updateOne(
                            { _id: productId },
                            { $inc: { stock: info.quantity } }
                        )
                    )
                );
            }
        }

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
            // Roll back freshly deducted stock and lock if saving the order update fails
            if (claimedDeductionLock) {
                if (decremented.length > 0) {
                    await Promise.all(
                        decremented.map((entry) =>
                            Product.updateOne(
                                { _id: entry.productId },
                                { $inc: { stock: entry.quantity } }
                            )
                        )
                    );
                }
                await Order.updateOne(
                    { _id: id },
                    { $set: { stockDeducted: false } }
                );
            } else if (claimedRestoreLock) {
                await Promise.all(
                    Array.from(aggregatedItems.entries()).map(([productId, info]) =>
                        Product.updateOne(
                            { _id: productId },
                            { $inc: { stock: -info.quantity } }
                        )
                    )
                );
                await Order.updateOne(
                    { _id: id },
                    { $set: { stockDeducted: true } }
                );
            }
            if (dbError instanceof ResourceNotFoundError) {
                throw dbError;
            }
            throw new DatabaseError("Failed to update order", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, `PATCH /api/v1/orders/${(await params).id}`);
    }
}
