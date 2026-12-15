import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/user";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ValidationError,
    ResourceNotFoundError,
} from "@/lib/errors";

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to view profile");
        }

        await connectDB();

        const user = await User.findOne({ email: session.user.email }).select(
            "name email phone image createdAt"
        );
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        return ApiResponse.success(user);
    } catch (error) {
        return handleRouteError(error, "GET /api/v1/user/profile");
    }
}

export async function PATCH(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to update profile");
        }

        const body = await req.json();
        const { name, phone } = body;

        if (name === undefined && phone === undefined) {
            throw new ValidationError("At least one field (name or phone) is required");
        }

        if (name !== undefined && (typeof name !== "string" || !name.trim())) {
            throw new ValidationError("Name cannot be empty");
        }

        if (phone !== undefined && typeof phone !== "string") {
            throw new ValidationError("Phone must be a valid string");
        }

        await connectDB();

        const updateData: { name?: string; phone?: string } = {};
        if (name !== undefined) updateData.name = name.trim();
        if (phone !== undefined) updateData.phone = phone.trim();

        const updatedUser = await User.findOneAndUpdate(
            { email: session.user.email },
            updateData,
            { new: true, runValidators: true }
        ).select("name email phone image createdAt");

        if (!updatedUser) {
            throw new ResourceNotFoundError("User");
        }

        return ApiResponse.success(updatedUser, "Profile updated successfully");
    } catch (error) {
        return handleRouteError(error, "PATCH /api/v1/user/profile");
    }
}
