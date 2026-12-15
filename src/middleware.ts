import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const isAuth = !!token;
    const { pathname, search } = req.nextUrl;
    const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/signup");
    const isAdminPage = pathname.startsWith("/admin");
    const isAccountPage = pathname.startsWith("/account");

    // 1. Authenticated users accessing /login or /signup
    if (isAuthPage) {
      if (isAuth) {
        if (token.role === "ADMIN") {
          return NextResponse.redirect(new URL("/admin", req.url));
        }
        return NextResponse.redirect(new URL("/account", req.url));
      }
      return NextResponse.next();
    }

    // 2. Unauthenticated users accessing /account/:path* or /admin/:path*
    if ((isAccountPage || isAdminPage) && !isAuth) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    // 3. Non-ADMIN users accessing /admin/:path*
    if (isAdminPage && token?.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/account", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: () => true, // Route protection is handled in middleware above
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: ["/admin/:path*", "/account/:path*", "/login", "/signup"],
};
