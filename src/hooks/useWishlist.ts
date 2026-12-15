"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/frontend/api-client";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { Product } from "@/types";

interface WishlistContextValue {
    wishlist: Product[];
    loading: boolean;
    addToWishlist: (product: Product) => Promise<void>;
    removeFromWishlist: (productId: string) => Promise<void>;
    isInWishlist: (productId: string) => boolean;
    refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
    const { data: session } = useSession();
    const userEmail = session?.user?.email;
    const [wishlistState, setWishlist] = useState<Product[]>([]);
    const [loadedEmail, setLoadedEmail] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const wishlist = useMemo(() => (userEmail ? wishlistState : []), [userEmail, wishlistState]);
    const loading = Boolean(userEmail && loadedEmail !== userEmail) || refreshing;

    const fetchWishlist = useCallback(async () => {
        if (!userEmail) return;
        setRefreshing(true);
        try {
            const data = await apiClient<Product[]>("/api/v1/user/wishlist");
            if (data) {
                setWishlist(data);
            }
        } catch (error) {
            console.error("Failed to fetch wishlist", error);
        } finally {
            setLoadedEmail(userEmail);
            setRefreshing(false);
        }
    }, [userEmail]);

    useEffect(() => {
        if (!userEmail) return;
        let cancelled = false;

        apiClient<Product[]>("/api/v1/user/wishlist")
            .then((data) => {
                if (!cancelled && data) {
                    setWishlist(data);
                }
            })
            .catch((error) => {
                console.error("Failed to fetch wishlist", error);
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

    const addToWishlist = useCallback(async (product: Product) => {
        if (!userEmail) {
            toast.error("Please login to add to wishlist");
            return;
        }

        const oldWishlist = [...wishlist];
        if (!wishlist.some((p) => p._id === product._id)) {
            setWishlist([...wishlist, product]);
        }

        try {
            const res = await apiClient<Product[]>("/api/v1/user/wishlist", {
                method: "POST",
                body: JSON.stringify({ productId: product._id }),
            });

            if (res) {
                setWishlist(res);
                toast.success("Added to wishlist");
            } else {
                setWishlist(oldWishlist);
            }
        } catch {
            setWishlist(oldWishlist);
            toast.error("Failed to add to wishlist");
        }
    }, [userEmail, wishlist]);

    const removeFromWishlist = useCallback(async (productId: string) => {
        if (!userEmail) return;

        const oldWishlist = [...wishlist];
        setWishlist(wishlist.filter((item) => item._id !== productId));

        try {
            const res = await apiClient<Product[]>(`/api/v1/user/wishlist?productId=${productId}`, {
                method: "DELETE",
            });

            if (res) {
                setWishlist(res);
                toast.success("Removed from wishlist");
            } else {
                setWishlist(oldWishlist);
            }
        } catch {
            setWishlist(oldWishlist);
            toast.error("Failed to remove from wishlist");
        }
    }, [userEmail, wishlist]);

    const isInWishlist = useCallback(
        (productId: string) => wishlist.some((p) => p._id === productId),
        [wishlist]
    );

    const value: WishlistContextValue = {
        wishlist,
        loading,
        addToWishlist,
        removeFromWishlist,
        isInWishlist,
        refreshWishlist: fetchWishlist,
    };

    return React.createElement(WishlistContext.Provider, { value }, children);
}

export function useWishlist() {
    const context = useContext(WishlistContext);
    if (!context) {
        throw new Error("useWishlist must be used within a WishlistProvider");
    }
    return context;
}
