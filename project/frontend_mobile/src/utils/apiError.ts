import axios from "axios";

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "Serveur indisponible. Vérifiez que l'API tourne et que l'URL est correcte.";
    }

    const status = error.response.status;
    const payload = error.response.data as { detail?: unknown } | undefined;
    const detail = (() => {
      const value = payload?.detail;
      if (typeof value === "string") return value;
      if (Array.isArray(value)) {
        const messages = value
          .map((item) => (item && typeof item === "object" ? (item as { msg?: unknown }).msg : null))
          .filter((msg): msg is string => typeof msg === "string");
        if (messages.length > 0) return messages.join(" ");
      }
      return undefined;
    })();

    if ((status === 400 || status === 409) && detail) return detail;
    if (detail) return detail;
    if (status === 401) return "Identifiants invalides.";
    if (status === 403) return detail || "Compte non actif. Contactez l'administration.";
    if (status === 404) return detail || "Ressource introuvable.";
    if (status === 422) return detail || "Requête invalide. Vérifiez les champs saisis.";
    if (status >= 500) return "Erreur serveur. Réessayez plus tard.";
  }

  return fallback;
}
