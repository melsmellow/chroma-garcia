import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { currentRequestId, log, logUnexpected } from "@/lib/logger";

interface BackendLoginResponse {
  message: string;
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: "admin" | "officer";
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      name: "Credentials",

      credentials: {
        email: {
          label: "Email",
          type: "email",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          const response = await fetch(
            `${process.env.API_URL}/api/auth/login`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                email: credentials.email,
                password: credentials.password,
              }),
            },
          );

          if (!response.ok) {
            await log({
              level: response.status >= 500 ? "error" : "warn",
              source: "server",
              event: "auth.login.failed",
              message: "Login authorization failed",
              requestId: await currentRequestId(),
              method: "POST",
              endpoint: "/api/auth/login",
              status: response.status,
            });

            return null;
          }

          const data: BackendLoginResponse = await response.json();

          return {
            id: data.user.id,
            name: data.user.name,
            email: data.user.email,
            role: data.user.role,
            accessToken: data.token,
          };
        } catch (error) {
          await logUnexpected(error, {
            event: "auth.login.failed",
            message: "Login authorization failed",
            method: "POST",
            endpoint: "/api/auth/login",
          });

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
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.accessToken = user.accessToken;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "admin" | "officer";
      }

      session.accessToken = token.accessToken as string;

      return session;
    },
  },
});
