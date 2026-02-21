import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  secretariatCreateUe,
  secretariatDeleteUe,
  secretariatListUes,
} from "../../api/secretariat";
import { PATHS } from "../../router/paths";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatUesPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["secretariat", "ues"],
    queryFn: secretariatListUes,
  });

  const createMutation = useMutation({
    mutationFn: secretariatCreateUe,
    onSuccess: () => refetch(),
  });
  const deleteMutation = useMutation({
    mutationFn: secretariatDeleteUe,
    onSuccess: () => refetch(),
  });

  const [code, setCode] = useState("");
  const [nom, setNom] = useState("");
  const [credits, setCredits] = useState("");
  const [bloc, setBloc] = useState("");
  const [quadri, setQuadri] = useState("");

  const handleCreate = () => {
    console.assert(code.trim().length > 0, "[SecretariatUes] code requis");
    console.assert(nom.trim().length > 0, "[SecretariatUes] nom requis");

    createMutation.mutate({
      code,
      nom,
      credits: credits ? Number(credits) : undefined,
      bloc: bloc || undefined,
      quadri: quadri ? Number(quadri) : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="UE (CRUD)" description="Créer, modifier ou supprimer des UE.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "code", label: "Code" },
              { key: "nom", label: "Nom" },
              { key: "bloc", label: "Bloc" },
              { key: "credits", label: "Crédits" },
              {
                key: "actions",
                label: "Actions",
                render: (row) => (
                  <div className="flex gap-2">
                    <Link
                      className="btn btn-secondary btn-xs"
                      to={PATHS.secretariat.ueDetail.replace(":ueCode", row.code)}
                    >
                      Détail
                    </Link>
                    <button
                      className="btn btn-danger btn-xs"
                      onClick={() => {
                        console.assert(Boolean(row.code), "[SecretariatUes] code requis");
                        deleteMutation.mutate(row.code);
                      }}
                    >
                      Supprimer
                    </button>
                  </div>
                ),
              },
            ]}
          />
        ) : null}
      </Section>

      <Section title="Créer une UE">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Code">
            <input className="w-full" value={code} onChange={(e) => setCode(e.target.value)} />
          </FormField>
          <FormField label="Nom">
            <input className="w-full" value={nom} onChange={(e) => setNom(e.target.value)} />
          </FormField>
          <FormField label="Crédits">
            <input className="w-full" value={credits} onChange={(e) => setCredits(e.target.value)} />
          </FormField>
          <FormField label="Bloc">
            <input className="w-full" value={bloc} onChange={(e) => setBloc(e.target.value)} />
          </FormField>
          <FormField label="Quadri">
            <input className="w-full" value={quadri} onChange={(e) => setQuadri(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Création..." : "Créer"}
          </button>
          <span className="text-sm text-slate-600">
            {createMutation.isSuccess ? "UE créée." : null}
            {createMutation.isError ? "Erreur lors de la création." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
