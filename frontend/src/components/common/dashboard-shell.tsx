import { Sidebar } from "./sidebar";
import { Header } from "./header";
export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f5f8f9] lg:pl-60">
      <Sidebar />
      <Header />
      <main className="mx-auto max-w-7xl p-4 sm:p-8 xl:p-10">{children}</main>
    </div>
  );
}
