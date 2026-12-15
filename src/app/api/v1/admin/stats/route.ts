import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product } from "@/models/product";
import User from "@/models/user";
import { Order } from "@/models/order";
import { Category } from "@/models/category";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ForbiddenError,
    DatabaseError,
} from "@/lib/errors";

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            throw new UnauthorizedError("Authentication required");
        }
        if (session.user.role !== "ADMIN") {
            throw new ForbiddenError("Admin access required");
        }

        await connectDB();

        try {
            const [productAgg, orderAgg, userAgg, totalCategories] = await Promise.all([
                Product.aggregate([
                    {
                        $facet: {
                            summary: [
                                {
                                    $group: {
                                        _id: null,
                                        total: { $sum: 1 },
                                        active: {
                                            $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] },
                                        },
                                        totalValue: {
                                            $sum: { $multiply: ["$price", "$stock"] },
                                        },
                                        outOfStock: {
                                            $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] },
                                        },
                                        lowStock: {
                                            $sum: {
                                                $cond: [
                                                    {
                                                        $and: [
                                                            { $gt: ["$stock", 0] },
                                                            { $lt: ["$stock", 10] },
                                                        ],
                                                    },
                                                    1,
                                                    0,
                                                ],
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                    },
                ]),
                Order.aggregate([
                    {
                        $facet: {
                            summary: [
                                {
                                    $group: {
                                        _id: null,
                                        total: { $sum: 1 },
                                        pending: {
                                            $sum: { $cond: [{ $eq: ["$status", "PENDING"] }, 1, 0] },
                                        },
                                        shipped: {
                                            $sum: { $cond: [{ $eq: ["$status", "SHIPPED"] }, 1, 0] },
                                        },
                                        delivered: {
                                            $sum: { $cond: [{ $eq: ["$status", "DELIVERED"] }, 1, 0] },
                                        },
                                    },
                                },
                            ],
                            revenue: [
                                { $match: { isPaid: true } },
                                {
                                    $group: {
                                        _id: null,
                                        totalRevenue: { $sum: "$totalAmount" },
                                    },
                                },
                            ],
                            pendingRevenue: [
                                { $match: { isPaid: false, status: { $ne: "CANCELLED" } } },
                                {
                                    $group: {
                                        _id: null,
                                        totalRevenue: { $sum: "$totalAmount" },
                                    },
                                },
                            ],
                        },
                    },
                ]),
                User.aggregate([
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            active: {
                                $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] },
                            },
                        },
                    },
                ]),
                Category.countDocuments(),
            ]);

            const productSummary = productAgg[0]?.summary?.[0] || {
                total: 0,
                active: 0,
                totalValue: 0,
                outOfStock: 0,
                lowStock: 0,
            };
            const orderSummary = orderAgg[0]?.summary?.[0] || {
                total: 0,
                pending: 0,
                shipped: 0,
                delivered: 0,
            };
            const userSummary = userAgg[0] || { total: 0, active: 0 };

            return ApiResponse.success({
                products: {
                    total: productSummary.total,
                    active: productSummary.active,
                    inactive: productSummary.total - productSummary.active,
                    outOfStock: productSummary.outOfStock,
                    lowStock: productSummary.lowStock,
                },
                categories: {
                    total: totalCategories,
                },
                inventory: {
                    totalValue: productSummary.totalValue,
                },
                users: {
                    total: userSummary.total,
                    active: userSummary.active,
                },
                orders: {
                    total: orderSummary.total,
                    pending: orderSummary.pending,
                    shipped: orderSummary.shipped,
                    delivered: orderSummary.delivered,
                    revenue: orderAgg[0]?.revenue?.[0]?.totalRevenue || 0,
                    pendingRevenue: orderAgg[0]?.pendingRevenue?.[0]?.totalRevenue || 0,
                },
            });
        } catch (dbError) {
            throw new DatabaseError("Failed to fetch admin statistics", {
                originalError: dbError,
            });
        }
    } catch (error) {
        return handleRouteError(error, "GET /api/v1/admin/stats");
    }
}
