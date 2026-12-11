"use client";

import type { ReactNode } from "react";
import { useVisibleMotion } from "@/hooks/useVisibleMotion";

export default function VisibleTicker({ children }: { children: ReactNode }) {
  const { ref, active } = useVisibleMotion<HTMLDivElement>();
  return <div ref={ref} className="site-logo-ticker space-y-3" data-motion-active={active}>{children}</div>;
}
