import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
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

export async function PATCH(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to change your password");
        }

        const body = await req.json();
        const { currentPassword, newPassword } = body;

        if (
            typeof currentPassword !== "string" ||
            !currentPassword ||
            typeof newPassword !== "string" ||
            !newPassword
        ) {
            throw new ValidationError("Current password and new password are required");
        }

        if (newPassword.length < 6) {
            throw new ValidationError("New password must be at least 6 characters long");
        }

        if (currentPassword === newPassword) {
            throw new ValidationError("New password must be different from current password");
        }

        await connectDB();

        const user = await User.findOne({
            email: session.user.email.trim().toLowerCase(),
        });
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        if (!user.password || user.password === "EXTERNAL_AUTH_BYPASS") {
            throw new ValidationError(
                "Password change is not available for Google or static admin accounts"
            );
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            throw new ValidationError("Current password is incorrect");
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();

        return ApiResponse.success({ updated: true }, "Password updated successfully");
    } catch (error) {
        return handleRouteError(error, "PATCH /api/v1/user/password");
    }
}
