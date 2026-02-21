import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { me, updateMyPhoto } from "../../api/auth";
import { useAuth } from "../../auth/AuthProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";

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

export default function ProfilePage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: me,
  });
  const { refreshUser, signOut } = useAuth();

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");

  useEffect(() => {
    setPhotoPreview(data?.photo_url ?? null);
  }, [data?.photo_url]);

  const photoMutation = useMutation({
    mutationFn: updateMyPhoto,
    onSuccess: async () => {
      await refetch();
      await refreshUser();
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    console.assert(file.size < 2_000_000, "[Profile] fichier trop volumineux (max 2 Mo)");
    setPhotoName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      setPhotoPreview(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSavePhoto = () => {
    photoMutation.mutate({ photo_url: photoPreview ?? null });
  };

  const lastLogin = (data as { last_login?: string } | null)?.last_login ?? null;

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA"
        title="Mon profil"
        subtitle="Informations personnelles et sécurité du compte."
      />

      <Section title="Informations" description="Coordonnées principales et statut du compte.">
        {isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement du profil.</div> : null}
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
              <div className="text-xs text-slate-500">Matricule</div>
              <div className="font-semibold">{valueOrDash(data.matricule)}</div>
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
                <Badge variant="neutral">{data.status}</Badge>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Date création</div>
              <div className="font-semibold">{formatDate(data.created_at)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Dernière connexion</div>
              <div className="font-semibold">{formatDate(lastLogin)}</div>
            </div>
          </div>
        ) : null}
      </Section>

      <Section title="Sécurité" description="Actions disponibles sur le compte (si applicable).">
        <div className="text-sm text-slate-600">
          Aucune action de sécurité automatique n'est disponible pour le moment.
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" disabled>
            Changer le mot de passe
          </Button>
          <Button variant="secondary" size="sm" disabled>
            Gérer les sessions actives
          </Button>
        </div>
      </Section>

      <Section title="Photo de profil" description="Ajoutez une photo pour personnaliser votre compte.">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="avatar" style={{ width: 140, height: 140 }}>
            {photoPreview ? <img src={photoPreview} alt="Photo de profil" /> : "?"}
          </div>

          <div className="space-y-3">
            <input type="file" accept="image/*" onChange={handleFileChange} />
            {photoName ? <div className="text-xs text-slate-500">Fichier : {photoName}</div> : null}
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={handleSavePhoto} disabled={photoMutation.isPending}>
                {photoMutation.isPending ? "Enregistrement..." : "Enregistrer"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setPhotoPreview(null);
                  setPhotoName("");
                }}
                disabled={photoMutation.isPending}
              >
                Retirer
              </Button>
              <Button variant="secondary" onClick={signOut}>
                Déconnexion
              </Button>
            </div>
            {photoMutation.isError ? (
              <div className="text-xs text-red-600">Erreur lors de la mise à jour de la photo.</div>
            ) : null}
            {photoMutation.isSuccess ? (
              <div className="text-xs text-emerald-600">Photo de profil mise à jour.</div>
            ) : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
