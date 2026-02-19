import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  adminActivateUser,
  adminDeleteUser,
  adminGetUser,
  adminRefuseUser,
  adminSuspendUser,
  adminUpdateUser,
} from "../../api/admin";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";
import { Badge } from "../../components/ui/Badge";

const STATUSES = ["PENDING", "ACTIVE", "REFUSED", "SUSPENDED"];

export default function AdminUserEditPage() {
  const { matricule } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "user", "edit", matricule],
    queryFn: () => adminGetUser(matricule as string),
    enabled: !!matricule,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => adminUpdateUser(matricule as string, payload),
    onSuccess: () => refetch(),
  });
  const activateMutation = useMutation({
    mutationFn: () => adminActivateUser(matricule as string),
    onSuccess: () => refetch(),
  });
  const suspendMutation = useMutation({
    mutationFn: () => adminSuspendUser(matricule as string),
    onSuccess: () => refetch(),
  });
  const refuseMutation = useMutation({
    mutationFn: () => adminRefuseUser(matricule as string),
    onSuccess: () => refetch(),
  });
  const deleteMutation = useMutation({
    mutationFn: () => adminDeleteUser(matricule as string),
  });

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [status, setStatus] = useState("");
  const [password, setPassword] = useState("");

  if (!matricule) {
    return <div className="text-sm text-red-600">Matricule manquant dans l'URL.</div>;
  }

  const handleUpdate = () => {
    console.assert(typeof matricule === "string", "[AdminUserEdit] matricule requis");

    // Keep optional fields undefined when not provided.
    updateMutation.mutate({
      nom: nom || undefined,
      prenom: prenom || undefined,
      status: status || undefined,
      password: password || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Modifier utilisateur" description={`Matricule: ${matricule}`}>
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="text-sm text-slate-700">
            <div>Nom: {data.nom}</div>
            <div>Prénom: {data.prenom}</div>
            <div className="flex items-center gap-2">
              <span>Statut:</span>
              <Badge variant="neutral">{data.status}</Badge>
            </div>
          </div>
        ) : null}
      </Section>

      <Section title="Mise à jour">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-2">
            <FormField label="Nom">
              <input
                className="w-full"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder={data?.nom}
              />
            </FormField>
            <FormField label="Prénom">
              <input
                className="w-full"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder={data?.prenom}
              />
            </FormField>
            <FormField label="Statut">
              <select className="w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">(inchangé)</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Nouveau mot de passe">
              <input type="password" className="w-full" value={password} onChange={(e) => setPassword(e.target.value)} />
            </FormField>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handleUpdate}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
            </button>
            <button className="btn btn-secondary btn-xs" onClick={() => activateMutation.mutate()}>
              Activer
            </button>
            <button className="btn btn-secondary btn-xs" onClick={() => suspendMutation.mutate()}>
              Suspendre
            </button>
            <button className="btn btn-secondary btn-xs" onClick={() => refuseMutation.mutate()}>
              Refuser
            </button>
            <button className="btn btn-danger btn-xs" onClick={() => deleteMutation.mutate()}>
              Supprimer
            </button>
            <span className="text-sm text-slate-600">
              {updateMutation.isSuccess ? "Utilisateur mis à jour." : null}
              {updateMutation.isError ? "Erreur lors de la mise à jour." : null}
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}
