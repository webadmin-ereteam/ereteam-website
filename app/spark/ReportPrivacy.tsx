"use client";

import { createContext, useContext, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";

export type PrivacyMode = "normal" | "hidden";
const ReportPrivacy = createContext<[PrivacyMode, Dispatch<SetStateAction<PrivacyMode>>] | null>(null);

export function ReportPrivacyProvider({ children }: { children: ReactNode }) {
  // Keep masking across client navigations, but never persist it beyond a page reload.
  const mode = useState<PrivacyMode>("normal");
  return <ReportPrivacy.Provider value={mode}>{children}</ReportPrivacy.Provider>;
}

export function useReportPrivacy() {
  const state = useContext(ReportPrivacy);
  if (!state) throw new Error("Spark privacy provider is missing");
  return state;
}
