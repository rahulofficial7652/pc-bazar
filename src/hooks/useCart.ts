"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/frontend/api-client";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export interface CartItem {
    product: {
        _id: string;
        name: string;
        price: number;
        discountPrice?: number;
        images: string[];
        slug: string;
        stock: number;
    };
    quantity: number;
    _id: string;
}

interface CartContextValue {
    cart: CartItem[];
    loading: boolean;
    addToCart: (productId: string, quantity?: number) => Promise<void>;
    updateQuantity: (productId: string, quantity: number) => Promise<void>;
    removeFromCart: (productId: string) => Promise<void>;
    totalItems: number;
    subtotal: number;
    refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
    const { data: session } = useSession();
    const userEmail = session?.user?.email;
    const [cartState, setCart] = useState<CartItem[]>([]);
    const [loadedEmail, setLoadedEmail] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const router = useRouter();

    const cart = useMemo(() => (userEmail ? cartState : []), [userEmail, cartState]);
    const loading = Boolean(userEmail && loadedEmail !== userEmail) || refreshing;

    const fetchCart = useCallback(async () => {
        if (!userEmail) return;
        setRefreshing(true);
        try {
            const data = await apiClient<CartItem[]>("/api/v1/user/cart");
            if (data) {
                setCart(data);
            }
        } catch (error) {
            console.error("Failed to fetch cart", error);
        } finally {
            setLoadedEmail(userEmail);
            setRefreshing(false);
        }
    }, [userEmail]);

    useEffect(() => {
        if (!userEmail) return;
        let cancelled = false;

        apiClient<CartItem[]>("/api/v1/user/cart")
            .then((data) => {
                if (!cancelled && data) {
                    setCart(data);
                }
            })
            .catch((error) => {
                console.error("Failed to fetch cart", error);
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadedEmail(userEmail);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [userEmail]);

    const addToCart = useCallback(async (productId: string, quantity: number = 1) => {
        if (!userEmail) {
            toast.error("Please login to add to cart");
            router.push("/login");
            return;
        }

        const toastId = toast.loading("Adding to cart...");
        try {
            const res = await apiClient<CartItem[]>("/api/v1/user/cart", {
                method: "POST",
                body: JSON.stringify({ productId, quantity }),
            });

            if (res) {
                setCart(res);
                toast.success("Added to cart", { id: toastId });
            } else {
                toast.dismiss(toastId);
            }
        } catch {
            toast.error("Failed to add to cart", { id: toastId });
        }
    }, [userEmail, router]);

    const removeFromCart = useCallback(async (productId: string) => {
        if (!userEmail) return;

        const oldCart = [...cart];
        setCart(cart.filter((item) => item.product._id !== productId));

        try {
            const res = await apiClient<CartItem[]>(`/api/v1/user/cart?productId=${productId}`, {
                method: "DELETE",
            });

            if (res) {
                setCart(res);
                toast.success("Removed from cart");
            } else {
                setCart(oldCart);
            }
        } catch {
            setCart(oldCart);
            toast.error("Failed to remove item");
        }
    }, [userEmail, cart]);

    const updateQuantity = useCallback(async (productId: string, quantity: number) => {
        if (!userEmail) return;

        if (quantity < 1) {
            await removeFromCart(productId);
            return;
        }

        const oldCart = [...cart];
        setCart(
            cart.map((item) =>
                item.product._id === productId ? { ...item, quantity } : item
            )
        );

        try {
            const res = await apiClient<CartItem[]>("/api/v1/user/cart", {
                method: "PUT",
                body: JSON.stringify({ productId, quantity }),
            });

            if (res) {
                setCart(res);
            } else {
                setCart(oldCart);
            }
        } catch {
            setCart(oldCart);
            toast.error("Failed to update quantity");
        }
    }, [userEmail, cart, removeFromCart]);

    const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = cart.reduce((acc, item) => {
        const price = item.product.discountPrice || item.product.price;
        return acc + price * item.quantity;
    }, 0);

    const value: CartContextValue = {
        cart,
        loading,
        addToCart,
        updateQuantity,
        removeFromCart,
        totalItems,
        subtotal,
        refreshCart: fetchCart,
    };

    return React.createElement(CartContext.Provider, { value }, children);
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error("useCart must be used within a CartProvider");
    }
    return context;
}
