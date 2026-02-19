import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { adminCreateUser, adminListUsers } from "../../api/admin";
import { Role } from "../../api/auth";
import { PATHS } from "../../router/paths";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { Badge } from "../../components/ui/Badge";

const ROLES: Role[] = ["ETUDIANT", "PROFESSEUR", "SECRETARIAT", "ADMIN"];
const STATUSES = ["PENDING", "ACTIVE", "REFUSED", "SUSPENDED"];
const STATUS_VARIANT: Record<string, "warn" | "success" | "danger" | "neutral"> = {
  PENDING: "warn",
  ACTIVE: "success",
  REFUSED: "danger",
  SUSPENDED: "neutral",
};

export default function AdminUsersPage() {
  const [role, setRole] = useState<Role | "">("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "users", role, status, search],
    queryFn: () =>
      adminListUsers({
        role: role || null,
        status_filter: status || null,
        search: search || null,
      }),
  });

  const createMutation = useMutation({
    mutationFn: adminCreateUser,
    onSuccess: () => refetch(),
  });

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [newRole, setNewRole] = useState<Role>("ETUDIANT");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [matricule, setMatricule] = useState("");

  const handleCreate = () => {
    console.assert(nom.trim().length > 0, "[AdminUsers] nom requis");
    console.assert(prenom.trim().length > 0, "[AdminUsers] prenom requis");
    console.assert(password.length > 0, "[AdminUsers] mot de passe requis");

    // Keep the payload aligned with backend expectations.
    createMutation.mutate({
      nom,
      prenom,
      date_naissance: dateNaissance,
      role: newRole as any,
      password,
      email: email || undefined,
      matricule: matricule || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Utilisateurs" description="Liste, recherche et création d'utilisateurs.">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-3">
            <FormField label="Rôle">
              <select
                className="w-full"
                value={role}
                onChange={(e) => setRole(e.target.value as Role | "")}
              >
                <option value="">Tous</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Statut">
              <select className="w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Tous</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Recherche">
              <input className="w-full" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="matricule, nom, email..." />
            </FormField>
          </div>

          {isLoading ? <div>Chargement...</div> : null}
          {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
          {data ? (
            <DataTable
              rows={data}
              columns={[
                { key: "matricule", label: "Matricule" },
                { key: "nom", label: "Nom" },
                { key: "prenom", label: "Prénom" },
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
                {
                  key: "actions",
                  label: "Actions",
                  render: (row) => (
                    <div className="flex gap-2">
                      <Link
                        className="btn btn-secondary btn-xs"
                        to={PATHS.admin.userDetail.replace(":matricule", row.matricule)}
                      >
                        Détail
                      </Link>
                      <Link
                        className="btn btn-secondary btn-xs"
                        to={PATHS.admin.userEdit.replace(":matricule", row.matricule)}
                      >
                        Modifier
                      </Link>
                    </div>
                  ),
                },
              ]}
            />
          ) : null}
        </div>
      </Section>

      <Section title="Créer un utilisateur">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-3">
            <FormField label="Nom">
              <input className="w-full" value={nom} onChange={(e) => setNom(e.target.value)} />
            </FormField>
            <FormField label="Prénom">
              <input className="w-full" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
            </FormField>
            <FormField label="Date naissance">
              <input type="date" className="w-full" value={dateNaissance} onChange={(e) => setDateNaissance(e.target.value)} />
            </FormField>
            <FormField label="Rôle">
              <select className="w-full" value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Mot de passe">
              <input type="password" className="w-full" value={password} onChange={(e) => setPassword(e.target.value)} />
            </FormField>
            <FormField label="Email (ADMIN uniquement)">
              <input className="w-full" value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
            <FormField label="Matricule (ADMIN uniquement)">
              <input className="w-full" value={matricule} onChange={(e) => setMatricule(e.target.value)} />
            </FormField>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handleCreate}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Création..." : "Créer"}
            </button>
            <span className="text-sm text-slate-600">
              {createMutation.isSuccess ? "Utilisateur créé." : null}
              {createMutation.isError ? "Erreur lors de la création." : null}
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}
