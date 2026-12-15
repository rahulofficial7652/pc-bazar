import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Clock } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Get in touch with PC Bazar support for order inquiries, custom PC advice, and warranty assistance.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Contact PC Bazar
        </h1>
        <p className="text-muted-foreground">
          Need help choosing compatible components or tracking an order? Reach
          out to our team.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-6 space-y-2">
          <Mail className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Email Support</h2>
          <p className="text-sm text-muted-foreground">support@pcbazzar.in</p>
        </div>
        <div className="rounded-xl border bg-card p-6 space-y-2">
          <Clock className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Support Hours</h2>
          <p className="text-sm text-muted-foreground">
            Mon – Sat, 10:00 AM – 7:00 PM IST
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6 space-y-2">
          <MapPin className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Shipping Coverage</h2>
          <p className="text-sm text-muted-foreground">Pan-India Delivery</p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Already placed an order? Check live status from{" "}
        <Link href="/account/orders" className="text-primary underline">
          My Orders
        </Link>
        .
      </p>
    </div>
  );
}
