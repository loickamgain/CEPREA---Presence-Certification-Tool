import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, Settings, User } from "lucide-react";
import { useAuth } from "../../auth/AuthProvider";
import { PATHS } from "../../router/paths";
import { Badge } from "../ui/Badge";
import { Dropdown } from "../ui/Dropdown";

export function AccountMenu() {
  const { user, role, signOut } = useAuth();
  console.assert(typeof signOut === "function", "[AccountMenu] signOut requis");

  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Administrateur";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "A";
  const matricule = user?.matricule ?? "--";

  return (
    <Dropdown
      triggerClassName="account-trigger"
      trigger={
        <>
          <div className="avatar" style={{ width: 36, height: 36 }}>
            {user?.photo_url ? <img src={user.photo_url} alt={displayName} /> : initials}
          </div>
          <div className="account-details">
            <span className="text-sm font-semibold text-slate-900">{displayName}</span>
            <span className="text-xs text-slate-500">{matricule}</span>
          </div>
          <ChevronDown size={16} className="text-slate-500" />
        </>
      }
    >
      <div className="dropdown-header">
        <div className="flex items-center gap-3">
          <div className="avatar" style={{ width: 42, height: 42 }}>
            {user?.photo_url ? <img src={user.photo_url} alt={displayName} /> : initials}
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">{displayName}</div>
            <div className="text-xs text-slate-500">{user?.email ?? ""}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Matricule: {matricule}</span>
              <Badge variant="neutral">{role ?? "ADMIN"}</Badge>
            </div>
          </div>
        </div>
      </div>

      <Link
        to={PATHS.common.profile}
        className="dropdown-item"
        role="menuitem"
        data-dropdown-close
      >
        <User size={16} />
        Mon profil
      </Link>
      <button
        type="button"
        className="dropdown-item"
        aria-disabled="true"
        disabled
        role="menuitem"
      >
        <Settings size={16} />
        Paramètres (bientôt)
      </button>
      <div className="dropdown-divider" />
      <button
        type="button"
        className="dropdown-item"
        onClick={signOut}
        data-dropdown-close
        role="menuitem"
      >
        <LogOut size={16} />
        Déconnexion
      </button>
    </Dropdown>
  );
}
