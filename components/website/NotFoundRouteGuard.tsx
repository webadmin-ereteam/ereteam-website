"use client";

import type { ReactNode } from "react";
import NextError from "next/error";
import { usePathname } from "next/navigation";

export default function NotFoundRouteGuard({ children }: { children: ReactNode }) {
  const path = usePathname();
  return /^\/(spark|presales)(\/|$)/.test(path) ? <NextError statusCode={404} /> : children;
}
