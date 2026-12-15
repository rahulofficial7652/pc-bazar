import mongoose from "mongoose";
import { Order } from "@/models/order";
import { Product } from "@/models/product";
import User from "@/models/user";
import { ResourceNotFoundError, ValidationError } from "@/lib/errors";

export interface CreateOrderInputItem {
    product: string;
    quantity: number;
}

export interface CreateOrderShippingAddress {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
}

export interface CreateOrderParams {
    userId: string;
    items: CreateOrderInputItem[];
    shippingAddress: CreateOrderShippingAddress;
    paymentMethod?: string;
}

export async function createOrderForUser({
    userId,
    items,
    shippingAddress,
    paymentMethod,
}: CreateOrderParams) {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new ValidationError("Invalid user ID");
    }

    if (!Array.isArray(items) || items.length === 0) {
        throw new ValidationError("Order must contain at least one item");
    }

    if (
        !shippingAddress ||
        typeof shippingAddress.fullName !== "string" ||
        !shippingAddress.fullName.trim() ||
        typeof shippingAddress.phone !== "string" ||
        !shippingAddress.phone.trim() ||
        typeof shippingAddress.addressLine1 !== "string" ||
        !shippingAddress.addressLine1.trim() ||
        typeof shippingAddress.city !== "string" ||
        !shippingAddress.city.trim() ||
        typeof shippingAddress.state !== "string" ||
        !shippingAddress.state.trim() ||
        typeof shippingAddress.pincode !== "string" ||
        !shippingAddress.pincode.trim()
    ) {
        throw new ValidationError("Complete shipping address is required", {
            required: ["fullName", "phone", "addressLine1", "city", "state", "pincode"],
        });
    }

    // Aggregate quantities per unique product ID so duplicate entries cannot bypass stock checks
    const quantityByProductId = new Map<string, number>();
    for (const item of items) {
        const productId = item?.product;
        const quantity = Number(item?.quantity);

        if (
            typeof productId !== "string" ||
            !mongoose.Types.ObjectId.isValid(productId) ||
            !Number.isInteger(quantity) ||
            quantity < 1
        ) {
            throw new ValidationError(
                "Each order item must have a valid product ID and positive integer quantity"
            );
        }

        quantityByProductId.set(
            productId,
            (quantityByProductId.get(productId) || 0) + quantity
        );
    }

    const productIds = Array.from(quantityByProductId.keys());
    const dbProducts = await Product.find({
        _id: { $in: productIds },
        isActive: true,
    }).select("name price discountPrice images stock");

    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    let subtotal = 0;
    const orderItems: Array<{
        product: string;
        name: string;
        price: number;
        quantity: number;
        image: string;
    }> = [];

    for (const [productId, quantity] of quantityByProductId.entries()) {
        const dbProduct = productMap.get(productId);
        if (!dbProduct) {
            throw new ResourceNotFoundError("Product");
        }

        if (dbProduct.stock < quantity) {
            throw new ValidationError(
                `Insufficient stock for ${dbProduct.name}. Available: ${dbProduct.stock}`
            );
        }

        const unitPrice =
            dbProduct.discountPrice !== undefined &&
            dbProduct.discountPrice !== null &&
            dbProduct.discountPrice < dbProduct.price
                ? dbProduct.discountPrice
                : dbProduct.price;

        subtotal += unitPrice * quantity;
        orderItems.push({
            product: productId,
            name: dbProduct.name,
            price: unitPrice,
            quantity,
            image: dbProduct.images?.[0] || "",
        });
    }

    const totalAmount = Number((subtotal * 1.18).toFixed(2));
    const normalizedPaymentMethod = paymentMethod === "ONLINE" ? "ONLINE" : "COD";

    // Atomically decrement stock with conditional $gte check; roll back if any subsequent step fails
    const decremented: Array<{ productId: string; quantity: number }> = [];

    try {
        for (const item of orderItems) {
            const updatedProduct = await Product.findOneAndUpdate(
                {
                    _id: item.product,
                    isActive: true,
                    stock: { $gte: item.quantity },
                },
                { $inc: { stock: -item.quantity } },
                { new: true }
            );

            if (!updatedProduct) {
                throw new ValidationError(`Insufficient stock for ${item.name}`);
            }

            decremented.push({ productId: item.product, quantity: item.quantity });
        }

        const order = await Order.create({
            user: userId,
            items: orderItems,
            totalAmount,
            shippingAddress: {
                fullName: shippingAddress.fullName.trim(),
                phone: shippingAddress.phone.trim(),
                addressLine1: shippingAddress.addressLine1.trim(),
                addressLine2:
                    typeof shippingAddress.addressLine2 === "string"
                        ? shippingAddress.addressLine2.trim()
                        : "",
                city: shippingAddress.city.trim(),
                state: shippingAddress.state.trim(),
                pincode: shippingAddress.pincode.trim(),
                country:
                    typeof shippingAddress.country === "string" &&
                    shippingAddress.country.trim()
                        ? shippingAddress.country.trim()
                        : "India",
            },
            paymentMethod: normalizedPaymentMethod,
            status: "PENDING",
            paymentStatus: "pending",
            isPaid: false,
        });

        await User.findByIdAndUpdate(userId, { $set: { cart: [] } });

        return order;
    } catch (error) {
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
        throw error;
    }
}
