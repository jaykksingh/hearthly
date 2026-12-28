"use client";

import { createContext, useContext } from "react";
import type { AdminMe } from "@/lib/api";

const Ctx = createContext<AdminMe | null>(null);

/** GET /admin/me for the pages; null while it loads. */
export function AdminSessionProvider({
  me,
  children,
}: {
  me: AdminMe | null;
  children: React.ReactNode;
}) {
  return <Ctx.Provider value={me}>{children}</Ctx.Provider>;
}

/** The signed-in staff member, or null while GET /admin/me is loading. */
export function useAdminSession(): AdminMe | null {
  return useContext(Ctx);
}
