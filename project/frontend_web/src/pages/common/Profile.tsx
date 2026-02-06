import React from "react";
import { useQuery } from "@tanstack/react-query";
import { me } from "../../api/auth";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";

export default function ProfilePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: me,
  });

  return (
    <div className="space-y-6">
      <Section title="Mon profil" description="Informations issues de /auth/me">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement du profil.</div> : null}
        {data ? (
          <DataTable
            rows={[data]}
            columns={[
              { key: "matricule", label: "Matricule" },
              { key: "nom", label: "Nom" },
              { key: "prenom", label: "Prénom" },
              { key: "email", label: "Email" },
              { key: "role", label: "Rôle" },
              { key: "status", label: "Statut" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}

