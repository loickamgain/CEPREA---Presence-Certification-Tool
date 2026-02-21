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
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Select } from "../../components/ui/Select";
import { Section } from "../../components/ui/Section";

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

    updateMutation.mutate({
      nom: nom || undefined,
      prenom: prenom || undefined,
      status: status || undefined,
      password: password || undefined,
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Administration"
        title="Modifier utilisateur"
        subtitle={`Matricule : ${matricule}`}
      />

      <Section title="Informations actuelles" description="Résumé du profil avant modification.">
        {isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <div className="text-xs text-slate-500">Nom</div>
              <div className="font-semibold">{data.nom}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Prénom</div>
              <div className="font-semibold">{data.prenom}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Email</div>
              <div className="font-semibold">{data.email}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Statut</div>
              <div className="font-semibold">
                <Badge variant="neutral">{data.status}</Badge>
              </div>
            </div>
          </div>
        ) : null}
      </Section>

      <Section title="Mise à jour" description="Modifiez uniquement les champs nécessaires.">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-2">
            <FormField label="Nom">
              <Input
                value={nom}
                onChange={(event) => setNom(event.target.value)}
                placeholder={data?.nom}
              />
            </FormField>
            <FormField label="Prénom">
              <Input
                value={prenom}
                onChange={(event) => setPrenom(event.target.value)}
                placeholder={data?.prenom}
              />
            </FormField>
            <FormField label="Statut">
              <Select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">(inchangé)</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Nouveau mot de passe">
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>
          </div>
          <div className="form-actions">
            <Button variant="primary" onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
            </Button>
            <span className="text-sm text-slate-600">
              {updateMutation.isSuccess ? "Utilisateur mis à jour." : null}
              {updateMutation.isError ? "Erreur lors de la mise à jour." : null}
            </span>
          </div>
        </div>
      </Section>

      <Section title="Actions rapides" description="Changer l'état du compte ou supprimer définitivement.">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={() => activateMutation.mutate()}>
            Activer
          </Button>
          <Button variant="secondary" size="sm" onClick={() => suspendMutation.mutate()}>
            Suspendre
          </Button>
          <Button variant="secondary" size="sm" onClick={() => refuseMutation.mutate()}>
            Refuser
          </Button>
          <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate()}>
            Supprimer
          </Button>
        </div>
      </Section>
    </div>
  );
}
