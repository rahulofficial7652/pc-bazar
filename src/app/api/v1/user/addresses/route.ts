import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/user";
import { ApiResponse } from "@/lib/utils/apiResponse";
import {
    handleRouteError,
    UnauthorizedError,
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
    ForbiddenError,
} from "@/lib/errors";

interface UserAddressSubdoc {
    _id: mongoose.Types.ObjectId;
    type: "home" | "work" | "other";
    fullName?: string;
    name?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    isDefault?: boolean;
}

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to view addresses");
        }

        const userId = session.user.id;
        await connectDB();

        if (userId === "admin") {
            return ApiResponse.success({ addresses: [] });
        }

        const user = await User.findById(userId).select("addresses");
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        return ApiResponse.success({ addresses: user.addresses || [] });
    } catch (error) {
        return handleRouteError(error, "GET /api/v1/user/addresses");
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to add address");
        }

        const body = await req.json();
        const {
            type,
            fullName,
            phone,
            addressLine1,
            addressLine2,
            city,
            state,
            pincode,
            country,
            isDefault,
        } = body;

        if (!fullName || !phone || !addressLine1 || !city || !state || !pincode) {
            throw new ValidationError("Missing required address fields", {
                required: ["fullName", "phone", "addressLine1", "city", "state", "pincode"],
            });
        }

        const userId = session.user.id;
        await connectDB();

        if (userId === "admin") {
            throw new ForbiddenError("Static admin cannot manage these resources.");
        }

        const user = await User.findById(userId);
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        const newAddress: UserAddressSubdoc = {
            _id: new mongoose.Types.ObjectId(),
            type: type || "home",
            fullName: String(fullName).trim(),
            phone: String(phone).trim(),
            addressLine1: String(addressLine1).trim(),
            addressLine2: typeof addressLine2 === "string" ? addressLine2.trim() : "",
            city: String(city).trim(),
            state: String(state).trim(),
            pincode: String(pincode).trim(),
            country:
                typeof country === "string" && country.trim() ? country.trim() : "India",
            isDefault: Boolean(isDefault),
        };

        if (isDefault && user.addresses && user.addresses.length > 0) {
            user.addresses.forEach((addr: UserAddressSubdoc) => {
                addr.isDefault = false;
            });
        }

        if (!user.addresses || user.addresses.length === 0) {
            newAddress.isDefault = true;
        }

        user.addresses.push(newAddress);

        try {
            await user.save();
        } catch (dbError) {
            throw new DatabaseError("Failed to save address", { originalError: dbError });
        }

        return ApiResponse.success(
            { address: newAddress },
            "Address added successfully",
            201
        );
    } catch (error) {
        return handleRouteError(error, "POST /api/v1/user/addresses");
    }
}

export async function PUT(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to update address");
        }

        const body = await req.json();
        const {
            id,
            type,
            fullName,
            phone,
            addressLine1,
            addressLine2,
            city,
            state,
            pincode,
            country,
            isDefault,
        } = body;

        if (!id) {
            throw new ValidationError("Address ID is required");
        }

        const userId = session.user.id;
        await connectDB();

        if (userId === "admin") {
            throw new ForbiddenError("Static admin cannot manage these resources.");
        }

        const user = await User.findById(userId);
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        const addressIndex = user.addresses.findIndex(
            (addr: UserAddressSubdoc) => addr._id.toString() === id
        );
        if (addressIndex === -1) {
            throw new ResourceNotFoundError("Address");
        }

        if (isDefault) {
            user.addresses.forEach((addr: UserAddressSubdoc) => {
                addr.isDefault = false;
            });
        }

        const updatedAddress = user.addresses[addressIndex];
        if (type) updatedAddress.type = type;
        if (fullName) updatedAddress.fullName = String(fullName).trim();
        if (phone) updatedAddress.phone = String(phone).trim();
        if (addressLine1) updatedAddress.addressLine1 = String(addressLine1).trim();
        if (addressLine2 !== undefined) {
            updatedAddress.addressLine2 = String(addressLine2).trim();
        }
        if (city) updatedAddress.city = String(city).trim();
        if (state) updatedAddress.state = String(state).trim();
        if (pincode) updatedAddress.pincode = String(pincode).trim();
        if (country) updatedAddress.country = String(country).trim();
        if (isDefault !== undefined) updatedAddress.isDefault = Boolean(isDefault);

        try {
            await user.save();
        } catch (dbError) {
            throw new DatabaseError("Failed to update address", { originalError: dbError });
        }

        return ApiResponse.success(
            { addresses: user.addresses },
            "Address updated successfully"
        );
    } catch (error) {
        return handleRouteError(error, "PUT /api/v1/user/addresses");
    }
}

export async function DELETE(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            throw new UnauthorizedError("Please login to delete address");
        }

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) {
            throw new ValidationError("Address ID is required");
        }

        const userId = session.user.id;
        await connectDB();

        if (userId === "admin") {
            throw new ForbiddenError("Static admin cannot manage these resources.");
        }

        const user = await User.findById(userId);
        if (!user) {
            throw new ResourceNotFoundError("User");
        }

        const initialLength = user.addresses.length;
        user.addresses = user.addresses.filter(
            (addr: UserAddressSubdoc) => addr._id.toString() !== id
        );

        if (user.addresses.length === initialLength) {
            throw new ResourceNotFoundError("Address");
        }

        try {
            await user.save();
        } catch (dbError) {
            throw new DatabaseError("Failed to delete address", { originalError: dbError });
        }

        return ApiResponse.success({ id }, "Address deleted successfully");
    } catch (error) {
        return handleRouteError(error, "DELETE /api/v1/user/addresses");
    }
}
