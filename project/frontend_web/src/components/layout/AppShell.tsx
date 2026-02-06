import React from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  console.assert(children !== undefined, "[AppShell] children requis");

  return (
    <div className="min-h-screen text-slate-900">
      {/* Shared shell layout: sidebar + main column with sticky topbar */}
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <Topbar />
          <main className="app-content">{children}</main>
        </div>
      </div>
    </div>
  );
}
