import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { secretariatDeleteUe, secretariatGetUe, secretariatUpdateUe } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatUeDetailPage() {
  const { ueCode } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["secretariat", "ue", ueCode],
    queryFn: () => secretariatGetUe(ueCode as string),
    enabled: !!ueCode,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => secretariatUpdateUe(ueCode as string, payload),
    onSuccess: () => refetch(),
  });

  const deleteMutation = useMutation({
    mutationFn: () => secretariatDeleteUe(ueCode as string),
  });

  const [nom, setNom] = useState("");
  const [credits, setCredits] = useState("");
  const [bloc, setBloc] = useState("");
  const [quadri, setQuadri] = useState("");

  if (!ueCode) {
    return <div className="text-sm text-red-600">UE code manquant dans l'URL.</div>;
  }

  const handleUpdate = () => {
    console.assert(typeof ueCode === "string", "[UeDetail] ueCode requis");
    updateMutation.mutate({
      nom: nom || undefined,
      credits: credits ? Number(credits) : undefined,
      bloc: bloc || undefined,
      quadri: quadri ? Number(quadri) : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Détail UE" description={`UE: ${ueCode}`}>
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="text-sm text-slate-700">
            <div>Nom: {data.nom}</div>
            <div>Crédits: {data.credits ?? "-"}</div>
            <div>Bloc: {data.bloc ?? "-"}</div>
            <div>Quadri: {data.quadri ?? "-"}</div>
          </div>
        ) : null}
      </Section>

      <Section title="Mettre à jour l'UE">
        <div className="grid gap-4 sm:grid-cols-2">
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
            onClick={handleUpdate}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
          </button>
          <button
            className="btn btn-danger"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            Supprimer
          </button>
          <span className="text-sm text-slate-600">
            {updateMutation.isSuccess ? "UE mise à jour." : null}
            {updateMutation.isError ? "Erreur lors de la mise à jour." : null}
            {deleteMutation.isSuccess ? "UE supprimée." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
