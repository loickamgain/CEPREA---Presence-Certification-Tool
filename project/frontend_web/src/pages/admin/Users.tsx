import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { UserPlus, Users, UserX } from "lucide-react";
import { adminCreateUser, adminListUsers } from "../../api/admin";
import { Role } from "../../api/auth";
import { PATHS } from "../../router/paths";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormField } from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { PageHeader } from "../../components/ui/PageHeader";
import { Select } from "../../components/ui/Select";
import { Section } from "../../components/ui/Section";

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
  const [isCreateOpen, setIsCreateOpen] = useState(false);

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

  useEffect(() => {
    if (createMutation.isSuccess) {
      setNom("");
      setPrenom("");
      setDateNaissance("");
      setNewRole("ETUDIANT");
      setPassword("");
      setEmail("");
      setMatricule("");
    }
  }, [createMutation.isSuccess]);

  const handleCreate = () => {
    console.assert(nom.trim().length > 0, "[AdminUsers] nom requis");
    console.assert(prenom.trim().length > 0, "[AdminUsers] prenom requis");
    console.assert(password.length > 0, "[AdminUsers] mot de passe requis");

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

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    createMutation.reset();
  };

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Administration"
        title="Gestion des utilisateurs"
        subtitle="Filtrer, consulter et créer de nouveaux comptes administratifs."
        actions={(
          <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
            <UserPlus size={16} />
            Créer un utilisateur
          </Button>
        )}
      />

      <Section title="Filtres" description="Affinez la recherche par rôle, statut ou identifiant.">
        <div className="form-grid sm:grid-cols-3">
          <FormField label="Rôle">
            <Select value={role} onChange={(event) => setRole(event.target.value as Role | "")}
            >
              <option value="">Tous</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Statut">
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Tous</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Recherche">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="matricule, nom, email..."
            />
          </FormField>
        </div>
      </Section>

      <Section
        title="Liste des utilisateurs"
        description="Matricule, rôle, statut et actions rapides."
        actions={(
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Users size={16} />
            {data ? `${data.length} résultat(s)` : "--"}
          </div>
        )}
      >
        {isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data && data.length > 0 ? (
          <DataTable
            rows={data}
            columns={[
              { key: "matricule", label: "Matricule" },
              {
                key: "nom",
                label: "Nom",
                render: (row) => `${row.nom} ${row.prenom}`,
              },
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
              {
                key: "actions",
                label: "Actions",
                render: (row) => (
                  <div className="flex flex-wrap gap-2">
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
            empty="Aucun utilisateur ne correspond aux filtres."
          />
        ) : null}

        {data && data.length === 0 && !isLoading ? (
          <EmptyState
            title="Aucun utilisateur"
            description="Aucun compte ne correspond aux filtres actuels."
            icon={<UserX size={22} />}
            action={(
              <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
                Créer un utilisateur
              </Button>
            )}
          />
        ) : null}
      </Section>

      <Modal
        open={isCreateOpen}
        title="Créer un utilisateur"
        description="Renseignez les informations essentielles pour créer un compte."
        onClose={closeCreateModal}
        actions={(
          <>
            <Button variant="secondary" type="button" onClick={closeCreateModal}>
              Fermer
            </Button>
            <Button variant="primary" type="button" onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Création..." : "Créer"}
            </Button>
          </>
        )}
      >
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-2">
            <FormField label="Nom">
              <Input value={nom} onChange={(event) => setNom(event.target.value)} />
            </FormField>
            <FormField label="Prénom">
              <Input value={prenom} onChange={(event) => setPrenom(event.target.value)} />
            </FormField>
            <FormField label="Date de naissance">
              <Input
                type="date"
                value={dateNaissance}
                onChange={(event) => setDateNaissance(event.target.value)}
              />
            </FormField>
            <FormField label="Rôle">
              <Select value={newRole} onChange={(event) => setNewRole(event.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Mot de passe">
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>
            <FormField label="Email (optionnel)">
              <Input value={email} onChange={(event) => setEmail(event.target.value)} />
            </FormField>
            <FormField label="Matricule (optionnel)">
              <Input value={matricule} onChange={(event) => setMatricule(event.target.value)} />
            </FormField>
          </div>
          {createMutation.isError ? (
            <div className="text-sm text-red-600">Erreur lors de la création.</div>
          ) : null}
          {createMutation.isSuccess ? (
            <div className="text-sm text-emerald-600">Utilisateur créé.</div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
