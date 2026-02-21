import { ReactNode } from "react";
import { ProfileMenu, UserMini } from "../components/ProfileMenu";
import { Sidebar } from "../components/layout/Sidebar";

type Props = {
  title: string;
  subtitle?: string;
  user: UserMini;
  onLogout: () => Promise<void> | void;
  children: ReactNode;
  showSidebar?: boolean;
};

export function AppShell({
  title,
  subtitle,
  user,
  onLogout,
  children,
  showSidebar = true,
}: Props) {
  return (
    <div className="min-h-screen bg-[color:var(--bg)]">
      <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-8 py-4">
          <div>
            <h1 className="text-xl font-semibold text-primary">{title}</h1>
            {subtitle ? <p className="text-sm text-slate-500">{subtitle}</p> : null}
          </div>

          <ProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>

      <div className="app-shell">
        {showSidebar ? <Sidebar /> : null}
        <div className="app-main">
          <main className="app-content">
            <div className="surface-card page-panel fade-up">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
