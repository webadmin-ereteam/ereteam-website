import type { ReactNode } from "react";
import { ReportPrivacyProvider } from "./ReportPrivacy";

export default function SparkLayout({ children }: { children: ReactNode }) {
  return <ReportPrivacyProvider>{children}</ReportPrivacyProvider>;
}
