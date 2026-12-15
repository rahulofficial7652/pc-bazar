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
    fullname: string;
    address: string;
    city: string;
    postalCode: string;
    country: string;
    phone: string;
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
        typeof shippingAddress.fullname !== "string" ||
        !shippingAddress.fullname.trim() ||
        typeof shippingAddress.address !== "string" ||
        !shippingAddress.address.trim() ||
        typeof shippingAddress.city !== "string" ||
        !shippingAddress.city.trim() ||
        typeof shippingAddress.postalCode !== "string" ||
        !shippingAddress.postalCode.trim() ||
        typeof shippingAddress.country !== "string" ||
        !shippingAddress.country.trim() ||
        typeof shippingAddress.phone !== "string" ||
        !shippingAddress.phone.trim()
    ) {
        throw new ValidationError("Complete shipping address is required", {
            required: ["fullname", "address", "city", "postalCode", "country", "phone"],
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
            throw new ValidationError("Each order item must have a valid product ID and positive integer quantity");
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

    const productMap = new Map(
        dbProducts.map((p) => [p._id.toString(), p])
    );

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
                fullname: shippingAddress.fullname.trim(),
                address: shippingAddress.address.trim(),
                city: shippingAddress.city.trim(),
                postalCode: shippingAddress.postalCode.trim(),
                country: shippingAddress.country.trim(),
                phone: shippingAddress.phone.trim(),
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
