import { ReactNode, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { logout as apiLogout } from "../api/auth";
import { useAuth } from "../auth/AuthProvider";
import { roleLabel } from "../auth/role";
import { PATHS } from "../router/paths";
import { AppShell } from "./AppShell";

export function AppShellLayout({ children }: { children: ReactNode }) {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();

  const title = "CEPREA";
  const subtitle = user ? `Bonjour, ${user.prenom} ${user.nom}` : roleLabel(role);

  const userMini = useMemo(() => {
    if (!user) return null;
    return {
      firstName: user.prenom,
      lastName: user.nom,
      matricule: user.matricule,
      role: user.role,
      photoUrl: user.photo_url ?? null,
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch (error) {
      console.warn("[AppShellLayout] Logout API failed", error);
    } finally {
      signOut();
      navigate(PATHS.public.login, { replace: true });
    }
  };

  if (!userMini) {
    return <div className="p-6 text-sm text-slate-500">Chargement...</div>;
  }

  return (
    <AppShell title={title} subtitle={subtitle} user={userMini} onLogout={handleLogout}>
      {children}
    </AppShell>
  );
}
