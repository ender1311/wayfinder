"use client";

import type { ReactNode, ComponentProps } from "react";
import { ThemeProvider } from "next-themes";
import { AuthKitProvider } from "@workos-inc/authkit-nextjs/components";
import { TRPCProvider } from "@/lib/trpc/client";

type InitialAuth = ComponentProps<typeof AuthKitProvider>["initialAuth"];

export function AppProviders({
  children,
  initialAuth,
}: {
  children: ReactNode;
  initialAuth?: InitialAuth;
}) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AuthKitProvider initialAuth={initialAuth}>
        <TRPCProvider>{children}</TRPCProvider>
      </AuthKitProvider>
    </ThemeProvider>
  );
}
