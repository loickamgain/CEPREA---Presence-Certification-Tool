import React from "react";
import { useQuery } from "@tanstack/react-query";
import { adminGetOverview } from "../../api/admin";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";

export default function AdminOverviewPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: adminGetOverview,
  });

  return (
    <div className="space-y-6">
      <Section title="Overview" description="Vue d'ensemble du système.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={[data]}
            columns={[
              { key: "total_users", label: "Utilisateurs" },
              { key: "total_ues", label: "UE" },
              { key: "total_sessions", label: "Sessions" },
              { key: "total_presences", label: "Présences" },
              { key: "total_reports", label: "Rapports" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}

