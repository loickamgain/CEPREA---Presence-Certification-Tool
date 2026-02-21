import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { adminGetUser } from "../../api/admin";
import { PATHS } from "../../router/paths";
import { Badge } from "../../components/ui/Badge";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";

const STATUS_VARIANT: Record<string, "warn" | "success" | "danger" | "neutral"> = {
  PENDING: "warn",
  ACTIVE: "success",
  REFUSED: "danger",
  SUSPENDED: "neutral",
};

const valueOrDash = (value?: string | null) =>
  value && value.trim().length > 0 ? value : "—";

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-BE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function AdminUserDetailPage() {
  const { matricule } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "user", matricule],
    queryFn: () => adminGetUser(matricule as string),
    enabled: !!matricule,
  });

  if (!matricule) {
    return <div className="text-sm text-red-600">Matricule manquant dans l'URL.</div>;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Administration"
        title="Profil utilisateur"
        subtitle={`Matricule : ${matricule}`}
        actions={(
          <Link
            to={PATHS.admin.userEdit.replace(":matricule", matricule)}
            className="btn btn-secondary"
          >
            Modifier
          </Link>
        )}
      />

      <Section title="Informations" description="Fiche détaillée du compte utilisateur.">
        {isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <div className="text-xs text-slate-500">Nom</div>
              <div className="font-semibold">{valueOrDash(data.nom)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Prénom</div>
              <div className="font-semibold">{valueOrDash(data.prenom)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Email</div>
              <div className="font-semibold">{valueOrDash(data.email)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Rôle</div>
              <div className="font-semibold">
                <Badge variant="neutral">{data.role}</Badge>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Statut</div>
              <div className="font-semibold">
                <Badge variant={STATUS_VARIANT[data.status] ?? "neutral"}>{data.status}</Badge>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Date création</div>
              <div className="font-semibold">{formatDate(data.created_at)}</div>
            </div>
          </div>
        ) : null}
      </Section>
    </div>
  );
}
