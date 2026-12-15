import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/user";
import {
    handleRouteError,
    ForbiddenError,
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
} from "@/lib/errors";
import { ApiResponse } from "@/lib/utils/apiResponse";

export async function GET(req: Request) {
    try {
        // Auth check - Admin only
        const session = await getServerSession(authOptions);
        if (!session || (session.user as { role?: string })?.role !== "ADMIN") {
            throw new ForbiddenError("Admin access required");
        }

        // Parse pagination params
        const { searchParams } = new URL(req.url);
        const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
        const rawLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
        const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
        const skip = (page - 1) * limit;

        // DB connection
        await connectDB();

        // Fetch paginated users and aggregate order stats inside $lookup pipeline
        try {
            const [users, totalUsers] = await Promise.all([
                User.aggregate([
                    { $sort: { createdAt: -1 } },
                    { $skip: skip },
                    { $limit: limit },
                    {
                        $lookup: {
                            from: "orders",
                            let: { userId: "$_id" },
                            pipeline: [
                                { $match: { $expr: { $eq: ["$user", "$$userId"] } } },
                                {
                                    $group: {
                                        _id: null,
                                        ordersCount: { $sum: 1 },
                                        totalSpent: { $sum: "$totalAmount" },
                                    },
                                },
                            ],
                            as: "orderStats",
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            email: 1,
                            role: 1,
                            isActive: 1,
                            image: 1,
                            createdAt: 1,
                            updatedAt: 1,
                            wishlistCount: { $size: { $ifNull: ["$wishlist", []] } },
                            cartCount: { $size: { $ifNull: ["$cart", []] } },
                            ordersCount: {
                                $ifNull: [{ $arrayElemAt: ["$orderStats.ordersCount", 0] }, 0],
                            },
                            totalSpent: {
                                $ifNull: [{ $arrayElemAt: ["$orderStats.totalSpent", 0] }, 0],
                            },
                        },
                    },
                ]),
                User.countDocuments(),
            ]);

            // Format for frontend compatibility
            const formattedUsers = users.map((u) => ({
                ...u,
                id: u._id.toString(),
                lastLogin: u.updatedAt,
            }));

            return ApiResponse.success({
                users: formattedUsers,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalUsers / limit),
                    totalUsers,
                    limit,
                },
            });
        } catch (dbError) {
            throw new DatabaseError("Failed to fetch users", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, "GET /api/admin/users");
    }
}

export async function PATCH(req: Request) {
    try {
        // Auth check - Admin only
        const session = await getServerSession(authOptions);
        if (!session || (session.user as { role?: string })?.role !== "ADMIN") {
            throw new ForbiddenError("Admin access required");
        }

        // Parse and validate input
        const body = await req.json();
        const { id, isActive, role } = body;

        if (!id) {
            throw new ValidationError("User ID is required");
        }

        if (isActive === undefined && role === undefined) {
            throw new ValidationError("At least one field (isActive or role) must be provided");
        }

        if (role !== undefined && !["USER", "ADMIN"].includes(role)) {
            throw new ValidationError("Role must be either USER or ADMIN");
        }

        if (isActive !== undefined && typeof isActive !== "boolean") {
            throw new ValidationError("isActive must be a boolean");
        }

        // DB connection
        await connectDB();

        // Build update data
        const updateData: { isActive?: boolean; role?: "USER" | "ADMIN" } = {};
        if (typeof isActive === "boolean") updateData.isActive = isActive;
        if (role !== undefined) updateData.role = role;

        // Update user
        try {
            const updatedUser = await User.findByIdAndUpdate(id, updateData, {
                new: true,
                runValidators: true,
            }).select("-password");

            if (!updatedUser) {
                throw new ResourceNotFoundError("User");
            }

            return ApiResponse.success(updatedUser, "User updated successfully");
        } catch (dbError) {
            if (dbError instanceof ResourceNotFoundError) {
                throw dbError;
            }
            throw new DatabaseError("Failed to update user", { originalError: dbError });
        }
    } catch (error) {
        return handleRouteError(error, "PATCH /api/admin/users");
    }
}
