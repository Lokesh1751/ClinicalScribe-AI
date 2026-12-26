"use client";
import {
  Activity,
  ChartColumn,
  Users,
  LayoutDashboard,
  AudioLines,
  NotebookPen,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
const links = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["patients", "Patients", Users],
  ["sessions", "Sessions", AudioLines],
  ["clinical-notes", "Clinical notes", NotebookPen],
  ["metrics", "Metrics", ChartColumn],
] as const;
export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="bg-[#0e3038] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 px-3 py-4 lg:p-5 flex flex-col">
      <Link
        href="/dashboard"
        className="flex items-center gap-2 px-2 text-lg font-semibold tracking-tight"
      >
        <Activity
          size={32}
          className="rounded-xl bg-teal-300 text-teal-950 p-1"
        />
        ClinicalScribe <span className="text-teal-300">AI</span>
      </Link>
      <p className="hidden lg:block uppercase tracking-widest text-[11px] text-slate-300 mt-12 px-3 mb-3">
        Workspace
      </p>
      <nav className="grid grid-cols-5 mt-4 lg:mt-0 lg:flex lg:flex-col gap-1">
        {links.map(([slug, title, Icon]) => (
          <Link
            key={slug}
            href={"/" + slug}
            aria-current={path.split("/")[1] === slug ? "page" : undefined}
            className="flex flex-col lg:flex-row gap-1 lg:gap-3 lg:p-3 py-2 items-center text-[11px] lg:text-sm text-center leading-tight rounded-lg text-slate-200 hover:bg-white/10 aria-[current=page]:bg-[#20545a] aria-[current=page]:text-teal-200"
          >
            <Icon size={18} />
            {title}
          </Link>
        ))}
      </nav>
      <div className="hidden lg:block mt-auto border-t border-white/15 pt-5 text-xs text-teal-100">
        OpenEMR sandbox
      </div>
    </aside>
  );
}
