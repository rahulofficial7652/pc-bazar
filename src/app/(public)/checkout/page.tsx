"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, MapPin, Plus, ShoppingCart, CheckCircle2, CreditCard, Truck } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/hooks/useCart";
import { apiClient } from "@/lib/frontend/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

interface SavedAddress {
    _id: string;
    type: "home" | "work" | "other";
    fullName?: string;
    name?: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
    isDefault: boolean;
}

export default function CheckoutPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const { cart, loading: cartLoading, subtotal, totalItems, refreshCart } = useCart();

    const [addresses, setAddresses] = useState<SavedAddress[]>([]);
    const [addressesLoading, setAddressesLoading] = useState(true);
    const [selectedAddressId, setSelectedAddressId] = useState<string>("");
    const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE">("COD");
    const [placingOrder, setPlacingOrder] = useState(false);

    const [showNewAddressForm, setShowNewAddressForm] = useState(false);
    const [savingAddress, setSavingAddress] = useState(false);
    const [newAddress, setNewAddress] = useState({
        type: "home" as "home" | "work" | "other",
        fullName: "",
        phone: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        pincode: "",
        country: "India",
        isDefault: false,
    });

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/login?callbackUrl=/checkout");
        }
    }, [status, router]);

    useEffect(() => {
        const fetchAddresses = async () => {
            if (!session?.user?.email) return;
            setAddressesLoading(true);
            try {
                const data = await apiClient<{ addresses: SavedAddress[] }>("/api/v1/user/addresses");
                const list = data?.addresses || [];
                setAddresses(list);
                if (list.length > 0) {
                    const defaultAddr = list.find((a) => a.isDefault) || list[0];
                    setSelectedAddressId(defaultAddr._id);
                    setShowNewAddressForm(false);
                } else {
                    setShowNewAddressForm(true);
                }
            } catch {
                toast.error("Failed to load saved addresses");
            } finally {
                setAddressesLoading(false);
            }
        };

        if (status === "authenticated") {
            fetchAddresses();
        }
    }, [status, session?.user?.email]);

    const handleAddAddress = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingAddress(true);
        try {
            const res = await apiClient<{ address: SavedAddress }>("/api/v1/user/addresses", {
                method: "POST",
                body: JSON.stringify(newAddress),
            });

            if (res?.address) {
                setAddresses((prev) => [...prev, res.address]);
                setSelectedAddressId(res.address._id);
                setShowNewAddressForm(false);
                setNewAddress({
                    type: "home",
                    fullName: "",
                    phone: "",
                    addressLine1: "",
                    addressLine2: "",
                    city: "",
                    state: "",
                    pincode: "",
                    country: "India",
                    isDefault: false,
                });
            }
        } finally {
            setSavingAddress(false);
        }
    };

    const handlePlaceOrder = async () => {
        if (cart.length === 0) {
            toast.error("Your cart is empty");
            return;
        }

        const selectedAddress = addresses.find((a) => a._id === selectedAddressId);
        if (!selectedAddress) {
            toast.error("Please select or add a delivery address");
            return;
        }

        setPlacingOrder(true);
        try {
            const totalAmount = Number((subtotal * 1.18).toFixed(2));
            const res = await apiClient("/api/v1/orders", {
                method: "POST",
                body: JSON.stringify({
                    items: cart.map((item) => ({
                        product: item.product._id,
                        name: item.product.name,
                        price: item.product.discountPrice || item.product.price,
                        quantity: item.quantity,
                        image: item.product.images?.[0] || "",
                    })),
                    shippingAddress: {
                        fullName: selectedAddress.fullName || selectedAddress.name || "",
                        phone: selectedAddress.phone,
                        addressLine1: selectedAddress.addressLine1,
                        addressLine2: selectedAddress.addressLine2 || "",
                        city: selectedAddress.city,
                        state: selectedAddress.state,
                        pincode: selectedAddress.pincode,
                        country: selectedAddress.country || "India",
                    },
                    totalAmount,
                    paymentMethod,
                }),
            });

            if (res) {
                await refreshCart();
                router.push("/account/orders");
            }
        } finally {
            setPlacingOrder(false);
        }
    };

    if (status === "loading" || cartLoading || addressesLoading) {
        return (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (cart.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-6 py-20 text-center">
                <ShoppingCart className="h-16 w-16 text-muted-foreground opacity-50" />
                <h1 className="text-2xl font-bold">Your cart is empty</h1>
                <p className="text-muted-foreground">Add items to your cart before checking out.</p>
                <Link href="/collection">
                    <Button>Browse Products</Button>
                </Link>
            </div>
        );
    }

    const estimatedTax = subtotal * 0.18;
    const totalAmount = subtotal * 1.18;

    return (
        <div className="container mx-auto px-4 py-8 max-w-6xl">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Checkout</h1>
                    <p className="text-muted-foreground">Select a delivery address and confirm your order</p>
                </div>
                <Link href="/cart">
                    <Button variant="outline">Back to Cart</Button>
                </Link>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                    {/* Shipping Address */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <MapPin className="h-5 w-5 text-primary" />
                                    Delivery Address
                                </CardTitle>
                                <CardDescription>Choose from your saved addresses or add a new one</CardDescription>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowNewAddressForm((prev) => !prev)}
                            >
                                <Plus className="h-4 w-4 mr-1" />
                                {showNewAddressForm ? "Hide Form" : "Add Address"}
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {addresses.length > 0 && (
                                <div className="grid sm:grid-cols-2 gap-4">
                                    {addresses.map((addr) => {
                                        const isSelected = selectedAddressId === addr._id;
                                        return (
                                            <button
                                                type="button"
                                                key={addr._id}
                                                onClick={() => setSelectedAddressId(addr._id)}
                                                className={`text-left p-4 rounded-lg border transition-all ${
                                                    isSelected
                                                        ? "border-primary ring-2 ring-primary/20 bg-primary/5"
                                                        : "hover:border-primary/40"
                                                }`}
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold capitalize">{addr.type}</span>
                                                        {addr.isDefault && <Badge variant="secondary">Default</Badge>}
                                                    </div>
                                                    {isSelected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                                                </div>
                                                <p className="font-medium text-sm">
                                                    {addr.fullName || addr.name}
                                                </p>
                                                <p className="text-sm text-muted-foreground">{addr.addressLine1}</p>
                                                {addr.addressLine2 && (
                                                    <p className="text-sm text-muted-foreground">{addr.addressLine2}</p>
                                                )}
                                                <p className="text-sm text-muted-foreground">
                                                    {addr.city}, {addr.state} - {addr.pincode}
                                                </p>
                                                <p className="text-xs text-muted-foreground mt-1">Phone: {addr.phone}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {showNewAddressForm && (
                                <form onSubmit={handleAddAddress} className="space-y-4 border-t pt-4">
                                    <h3 className="font-semibold text-sm">Add New Delivery Address</h3>
                                    <div className="grid sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="checkout-addr-type">Address Type</Label>
                                            <Select
                                                value={newAddress.type}
                                                onValueChange={(value: "home" | "work" | "other") =>
                                                    setNewAddress({ ...newAddress, type: value })
                                                }
                                            >
                                                <SelectTrigger id="checkout-addr-type">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="home">Home</SelectItem>
                                                    <SelectItem value="work">Work</SelectItem>
                                                    <SelectItem value="other">Other</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="checkout-addr-name">Full Name</Label>
                                            <Input
                                                id="checkout-addr-name"
                                                value={newAddress.fullName}
                                                onChange={(e) =>
                                                    setNewAddress({ ...newAddress, fullName: e.target.value })
                                                }
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2 sm:col-span-2">
                                            <Label htmlFor="checkout-addr-phone">Phone Number</Label>
                                            <Input
                                                id="checkout-addr-phone"
                                                type="tel"
                                                value={newAddress.phone}
                                                onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2 sm:col-span-2">
                                            <Label htmlFor="checkout-addr-line1">Address Line 1</Label>
                                            <Textarea
                                                id="checkout-addr-line1"
                                                rows={2}
                                                value={newAddress.addressLine1}
                                                onChange={(e) =>
                                                    setNewAddress({ ...newAddress, addressLine1: e.target.value })
                                                }
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2 sm:col-span-2">
                                            <Label htmlFor="checkout-addr-line2">Address Line 2 (Optional)</Label>
                                            <Input
                                                id="checkout-addr-line2"
                                                value={newAddress.addressLine2}
                                                onChange={(e) =>
                                                    setNewAddress({ ...newAddress, addressLine2: e.target.value })
                                                }
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="checkout-addr-city">City</Label>
                                            <Input
                                                id="checkout-addr-city"
                                                value={newAddress.city}
                                                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="checkout-addr-state">State</Label>
                                            <Input
                                                id="checkout-addr-state"
                                                value={newAddress.state}
                                                onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="checkout-addr-pincode">Pincode</Label>
                                            <Input
                                                id="checkout-addr-pincode"
                                                maxLength={6}
                                                value={newAddress.pincode}
                                                onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                                                required
                                            />
                                        </div>
                                    </div>
                                    <Button type="submit" disabled={savingAddress}>
                                        {savingAddress && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                                        Save & Select Address
                                    </Button>
                                </form>
                            )}
                        </CardContent>
                    </Card>

                    {/* Payment Method */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <CreditCard className="h-5 w-5 text-primary" />
                                Payment Method
                            </CardTitle>
                            <CardDescription>Select how you would like to pay</CardDescription>
                        </CardHeader>
                        <CardContent className="grid sm:grid-cols-2 gap-4">
                            <button
                                type="button"
                                onClick={() => setPaymentMethod("COD")}
                                className={`p-4 rounded-lg border text-left transition-all ${
                                    paymentMethod === "COD"
                                        ? "border-primary ring-2 ring-primary/20 bg-primary/5"
                                        : "hover:border-primary/40"
                                }`}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-semibold flex items-center gap-2">
                                        <Truck className="h-4 w-4" /> Cash on Delivery
                                    </span>
                                    {paymentMethod === "COD" && <CheckCircle2 className="h-4 w-4 text-primary" />}
                                </div>
                                <p className="text-xs text-muted-foreground">Pay when your order is delivered</p>
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentMethod("ONLINE")}
                                className={`p-4 rounded-lg border text-left transition-all ${
                                    paymentMethod === "ONLINE"
                                        ? "border-primary ring-2 ring-primary/20 bg-primary/5"
                                        : "hover:border-primary/40"
                                }`}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-semibold flex items-center gap-2">
                                        <CreditCard className="h-4 w-4" /> Online Payment
                                    </span>
                                    {paymentMethod === "ONLINE" && <CheckCircle2 className="h-4 w-4 text-primary" />}
                                </div>
                                <p className="text-xs text-muted-foreground">UPI, Cards & Netbanking</p>
                            </button>
                        </CardContent>
                    </Card>
                </div>

                {/* Order Summary */}
                <div className="lg:col-span-1">
                    <Card className="sticky top-20">
                        <CardHeader>
                            <CardTitle>Order Summary</CardTitle>
                            <CardDescription>{totalItems} {totalItems === 1 ? "item" : "items"}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                                {cart.map((item) => {
                                    const unitPrice = item.product.discountPrice || item.product.price;
                                    return (
                                        <div key={item._id} className="flex justify-between gap-2 text-sm">
                                            <div className="min-w-0">
                                                <p className="font-medium truncate">{item.product.name}</p>
                                                <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                                            </div>
                                            <span className="font-medium shrink-0">
                                                ₹{(unitPrice * item.quantity).toLocaleString("en-IN")}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="border-t pt-4 space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subtotal</span>
                                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Shipping</span>
                                    <span className="text-green-600 font-medium">Free</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Tax (18% Est.)</span>
                                    <span>₹{estimatedTax.toLocaleString("en-IN")}</span>
                                </div>
                                <div className="border-t pt-3 flex justify-between font-bold text-lg">
                                    <span>Total</span>
                                    <span>₹{totalAmount.toLocaleString("en-IN")}</span>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter>
                            <Button
                                className="w-full"
                                size="lg"
                                disabled={placingOrder || !selectedAddressId}
                                onClick={handlePlaceOrder}
                            >
                                {placingOrder && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                                Place Order
                            </Button>
                        </CardFooter>
                    </Card>
                </div>
            </div>
        </div>
    );
}
