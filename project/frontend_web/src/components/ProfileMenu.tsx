import { useEffect, useRef, useState } from "react";
import { LogOut, Pencil, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PATHS } from "../router/paths";

export type UserMini = {
  firstName: string;
  lastName: string;
  matricule: string;
  role?: string;
  photoUrl?: string | null;
};

type Props = {
  user: UserMini;
  onLogout: () => Promise<void> | void;
  showAvatar?: boolean;
};

export function ProfileMenu({ user, onLogout, showAvatar = true }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const initials =
    (user.firstName?.[0] ?? "").toUpperCase() + (user.lastName?.[0] ?? "").toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="account-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {showAvatar ? (
          <div className="avatar" style={{ width: 36, height: 36 }}>
            {user.photoUrl ? (
              <img src={user.photoUrl} alt="Photo de profil" />
            ) : (
              <span className="text-sm font-semibold text-slate-600">{initials}</span>
            )}
          </div>
        ) : null}

        <div className="hidden sm:flex flex-col items-start leading-tight">
          <span className="text-sm font-semibold text-slate-900">
            {user.firstName} {user.lastName}
          </span>
          <span className="text-xs text-slate-500">{user.matricule}</span>
        </div>

        <ChevronDown className="h-4 w-4 text-slate-500" />
      </button>

      {open ? (
        <div className="dropdown-menu" role="menu">
          <div className="dropdown-header">
            <div className="text-sm font-semibold text-slate-900">
              {user.firstName} {user.lastName}
            </div>
            <div className="text-xs text-slate-500">{user.matricule}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate(PATHS.common.profile);
            }}
            className="dropdown-item"
            role="menuitem"
          >
            <Pencil className="h-4 w-4" />
            Modifier le profil
          </button>

          <button
            type="button"
            onClick={async () => {
              setOpen(false);
              await onLogout();
            }}
            className="dropdown-item text-red-600"
            role="menuitem"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      ) : null}
    </div>
  );
}
