import Link from "next/link";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-7xl px-6 py-16 grid gap-12 md:grid-cols-3">
        {/* BRAND */}
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/logo.jpeg"
              alt="PC Bazar"
              width={50}
              height={50}
              className="rounded-full"
            />
            <span className="font-bold text-lg text-foreground">PC Bazar</span>
          </Link>
          <p className="mt-4 text-sm text-muted-foreground max-w-xs">
            Your one-stop shop for custom PCs, peripherals, and high-performance
            hardware.
          </p>
        </div>

        {/* SHOP */}
        <div className="text-center md:text-left">
          <h4 className="text-sm font-semibold text-foreground">Shop</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/collection" className="hover:text-foreground transition-colors">
                All Products
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-foreground transition-colors">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-foreground transition-colors">
                Wishlist
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-foreground transition-colors">
                Checkout
              </Link>
            </li>
          </ul>
        </div>

        {/* ACCOUNT */}
        <div className="text-center md:text-left">
          <h4 className="text-sm font-semibold text-foreground">Account</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/account" className="hover:text-foreground transition-colors">
                My Account
              </Link>
            </li>
            <li>
              <Link href="/account/orders" className="hover:text-foreground transition-colors">
                My Orders
              </Link>
            </li>
            <li>
              <Link href="/account/addresses" className="hover:text-foreground transition-colors">
                Saved Addresses
              </Link>
            </li>
            <li>
              <Link href="/account/profile" className="hover:text-foreground transition-colors">
                Profile
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="border-t">
        <div className="mx-auto max-w-7xl px-6 py-6 text-sm text-muted-foreground flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} PC Bazar. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
