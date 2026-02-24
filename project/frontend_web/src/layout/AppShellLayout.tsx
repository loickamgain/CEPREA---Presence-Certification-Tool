import { ReactNode, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { logout as apiLogout } from "../api/auth";
import { useAuth } from "../auth/AuthProvider";
import { roleLabel } from "../auth/role";
import { PATHS } from "../router/paths";
import { AppShell } from "./AppShell";

export function AppShellLayout({ children }: { children: ReactNode }) {
  const { user, role, signOut, refreshUser } = useAuth();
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

  const isInactive = Boolean(user && user.status !== "ACTIVE");

  return (
    <>
      <AppShell title={title} subtitle={subtitle} user={userMini} onLogout={handleLogout}>
        {children}
      </AppShell>
      {isInactive ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          <div className="surface-card w-[92%] max-w-xl p-6 text-center">
            <h2 className="text-xl font-semibold text-primary">Compte en attente d'activation</h2>
            <p className="mt-2 text-sm text-slate-600">
              Votre compte n'est pas encore actif. Vous pouvez vous connecter, mais l'accès aux services
              est bloqué tant que l'administration n'a pas activé votre compte.
            </p>
            <p className="mt-2 text-xs text-slate-500">Statut actuel : {user?.status}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                className="btn btn-primary"
                onClick={refreshUser}
              >
                Vérifier l'activation
              </button>
              <button className="btn btn-secondary" onClick={handleLogout}>
                Se déconnecter
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
