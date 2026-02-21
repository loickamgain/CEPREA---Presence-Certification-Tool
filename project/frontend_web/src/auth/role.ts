import { Role } from "../api/auth";
import { PATHS } from "../router/paths";

export function dashboardPathForRole(role: Role): string {
  switch (role) {
    case "ETUDIANT":
      return PATHS.student.sessions;
    case "PROFESSEUR":
      return PATHS.professor.sessions;
    case "SECRETARIAT":
      return PATHS.secretariat.ues;
    case "ADMIN":
      return PATHS.admin.overview;
    default: {
      const _exhaustive: never = role;
      return _exhaustive;
    }
  }
}

export function roleLabel(role: Role | null | undefined): string {
  if (role === "ADMIN") return "Administration";
  if (role === "PROFESSEUR") return "Espace professeur";
  if (role === "SECRETARIAT") return "Secrétariat";
  if (role === "ETUDIANT") return "Espace étudiant";
  return "Tableau de bord";
}
