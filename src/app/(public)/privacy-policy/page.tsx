import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read the PC Bazar Privacy Policy covering account data, order processing, and data protection.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="text-sm text-muted-foreground">
        PC Bazar respects your privacy and collects only the information needed
        to authenticate your account, fulfill hardware orders, and provide
        customer support.
      </p>
      <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">
            1. Information We Collect
          </h2>
          <p>
            We store your name, email address, phone number, saved delivery
            addresses, wishlist, cart, and order history when you register or
            place an order.
          </p>
        </section>
        <section className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">
            2. How We Use Information
          </h2>
          <p>
            Your data is used strictly for order fulfillment, shipping updates,
            warranty verification, and account security.
          </p>
        </section>
        <section className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">
            3. Contact
          </h2>
          <p>
            For data inquiries or account assistance, contact support@pcbazzar.in.
          </p>
        </section>
      </div>
    </div>
  );
}
