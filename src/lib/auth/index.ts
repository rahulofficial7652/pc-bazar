import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";

export const authOptions: NextAuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
        CredentialsProvider({
            name: "Admin Login",
            credentials: {
                email: { label: "Email", type: "email", placeholder: "youremail@example.com" },
                password: { label: "Password", type: "password", placeholder: "Enter your password" },
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) {
                    return null;
                }

                const normalizedEmail = credentials.email.trim().toLowerCase();
                const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
                const adminPassword = process.env.ADMIN_PASSWORD;

                // 1. Check for Static Admin
                if (
                    adminEmail && adminPassword &&
                    normalizedEmail === adminEmail &&
                    credentials.password === adminPassword
                ) {
                    return { id: "admin", name: "Admin", email: adminEmail, role: "ADMIN" as const };
                }

                // 2. Check Database for regular users
                try {
                    const { connectDB } = await import("@/lib/db");
                    const User = (await import("@/models/user")).default;
                    const bcrypt = (await import("bcryptjs")).default;

                    await connectDB();

                    const user = await User.findOne({ email: normalizedEmail });

                    if (!user || !user.password) {
                        return null;
                    }

                    if (!user.isActive) {
                        return null;
                    }

                    const isPasswordMatch = await bcrypt.compare(credentials.password, user.password);

                    if (!isPasswordMatch) {
                        return null;
                    }

                    return {
                        id: user._id.toString(),
                        name: user.name,
                        email: user.email,
                        role: (user.role === "ADMIN" ? "ADMIN" : "USER") as "USER" | "ADMIN",
                    };
                } catch (error) {
                    const { logger } = await import("@/lib/utils/logger");
                    logger.apiError("CredentialsAuthorize", error);
                    return null;
                }
            },
        }),
    ],
    session: {
        strategy: "jwt",
    },
    pages: {
        signIn: "/login",
    },
    callbacks: {
        async signIn({ user, account, profile }) {
            try {
                const { connectDB } = await import("@/lib/db");
                const User = (await import("@/models/user")).default;
                await connectDB();

                const normalizedEmail = user.email?.trim().toLowerCase();
                if (!normalizedEmail) {
                    return false;
                }

                if (account?.provider === "google") {
                    const existingUser = await User.findOne({ email: normalizedEmail });
                    if (!existingUser) {
                        await User.create({
                            email: normalizedEmail,
                            name: user.name,
                            image: user.image,
                            googleId: profile?.sub || user.id,
                            role: "USER"
                        });
                    } else if (!existingUser.isActive) {
                        return false;
                    }
                } else if (account?.provider === "credentials") {
                    // Ensure credentials users (including static admin) have a DB entry
                    const existingUser = await User.findOne({ email: normalizedEmail });
                    if (!existingUser) {
                        await User.create({
                            email: normalizedEmail,
                            name: user.name || "Admin",
                            role: (user as { role?: string }).role || "USER",
                            password: "EXTERNAL_AUTH_BYPASS" // Placeholder for external/static accounts
                        });
                    }
                }
                return true;
            } catch (error) {
                const { logger } = await import("@/lib/utils/logger");
                logger.apiError("SignInCallback", error);
                return false;
            }
        },
        async jwt({ token, user, account, trigger, session }) {
            if (user) {
                token.id = user.id;
                token.role = user.role === "ADMIN" ? "ADMIN" : "USER";
            }
            if (trigger === "update" && session?.name) {
                token.name = session.name;
            }
            const email = (user?.email || token.email)?.trim().toLowerCase();
            if ((account?.provider === "google" || account?.provider === "credentials") && email) {
                try {
                    const { connectDB } = await import("@/lib/db");
                    const User = (await import("@/models/user")).default;
                    await connectDB();
                    const dbUser = await User.findOne({ email });
                    if (dbUser) {
                        token.id = dbUser._id.toString();
                        token.role = dbUser.role === "ADMIN" ? "ADMIN" : "USER";
                    }
                } catch (error) {
                    const { logger } = await import("@/lib/utils/logger");
                    logger.apiError("JWTCallback_DBSync", error);
                }
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id;
                session.user.role = token.role;
            }
            return session;
        },
    },
    secret: process.env.NEXTAUTH_SECRET,
    debug: process.env.NODE_ENV === "development",
};
