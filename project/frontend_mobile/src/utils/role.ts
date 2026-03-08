import type { Role } from "../types/auth";

export function roleLabel(role: Role | null | undefined): string {
  if (role === "ADMIN") return "Administration";
  if (role === "PROFESSEUR") return "Espace professeur";
  if (role === "SECRETARIAT") return "Secrétariat";
  if (role === "ETUDIANT") return "Espace étudiant";
  return "Tableau de bord";
}
