import React from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { adminGetUser } from "../../api/admin";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { Badge } from "../../components/ui/Badge";

const STATUS_VARIANT: Record<string, "warn" | "success" | "danger" | "neutral"> = {
  PENDING: "warn",
  ACTIVE: "success",
  REFUSED: "danger",
  SUSPENDED: "neutral",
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
    <div className="space-y-6">
      <Section title="Détail utilisateur" description={`Matricule: ${matricule}`}>
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={[data]}
            columns={[
              { key: "matricule", label: "Matricule" },
              { key: "nom", label: "Nom" },
              { key: "prenom", label: "Prénom" },
              { key: "email", label: "Email" },
              {
                key: "role",
                label: "Rôle",
                render: (row) => <Badge variant="neutral">{row.role}</Badge>,
              },
              {
                key: "status",
                label: "Statut",
                render: (row) => (
                  <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{row.status}</Badge>
                ),
              },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}
