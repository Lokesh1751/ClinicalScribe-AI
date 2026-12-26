import "./globals.css";
import { QueryProvider } from "@/src/providers/query-provider";
import { DashboardShell } from "@/src/components/common/dashboard-shell";
export const metadata = {
  title: "ClinicalScribe AI · Documentation",
  description: "Synthetic visit documentation workspace",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
<html lang="en" suppressHydrationWarning>
      <body>
        <QueryProvider>
          <DashboardShell>{children}</DashboardShell>
        </QueryProvider>
      </body>
    </html>
  );
}
