import React from "react";
import { Sidebar } from "./Sidebar";
import { AdminTopbar } from "./AdminTopbar";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  console.assert(children !== undefined, "[AdminLayout] children requis");

  return (
    <div className="min-h-screen">
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <AdminTopbar />
          <main className="app-content">
            <div className="surface-card page-panel fade-up">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
