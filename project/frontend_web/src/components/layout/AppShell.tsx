import React from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  console.assert(children !== undefined, "[AppShell] children requis");

  return (
    <div className="min-h-screen">
      {/* Mise en page globale : sidebar + colonne principale */}
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <Topbar />
          <main className="app-content">
            <div className="surface-card page-panel fade-up">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
