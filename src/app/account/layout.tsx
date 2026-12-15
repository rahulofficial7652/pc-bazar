import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AccountSidebar } from "@/components/account/AccountSidebar";

export default async function AccountLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
        redirect("/login?callbackUrl=/account");
    }

    if ((session.user as { role?: string }).role === "ADMIN") {
        redirect("/admin");
    }

    return (
        <div className="container mx-auto px-4 py-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 mt-10">
                    <AccountSidebar />
                </div>
                <div className="md:col-span-3 mt-10">
                    {children}
                </div>
            </div>
        </div>
    );
}
