import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AdminNavbar } from "@/components/admin/AdminNavbar"
import { AdminSidebar } from "@/components/admin/AdminSidebar"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }

  if ((session.user as { role?: string }).role !== "ADMIN") {
    redirect("/account");
  }

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset>
        {/* Navbar yahan Inset ke andar rahega toh sidebar ke toggle par auto-adjust hoga */}
        <AdminNavbar/>
        <main className="flex flex-1 flex-col gap-4 p-4">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}