import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { me, updateMyPhoto } from "../../api/auth";
import { useAuth } from "../../auth/AuthProvider";
import { Section } from "../../components/ui/Section";

export default function ProfilePage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: me,
  });
  const { refreshUser } = useAuth();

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

  return (
    <div className="space-y-6">
      <Section title="Mon profil" description="Informations issues de /auth/me">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement du profil.</div> : null}
        {data ? (
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <div className="text-xs text-slate-500">Matricule</div>
              <div className="font-semibold">{data.matricule}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Rôle</div>
              <div className="font-semibold">{data.role}</div>
            </div>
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
              <div className="font-semibold">{data.status}</div>
            </div>
          </div>
        ) : null}
      </Section>

      <Section title="Photo de profil" description="Ajoutez une photo pour personnaliser votre compte.">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="avatar" style={{ width: 96, height: 96 }}>
            {photoPreview ? <img src={photoPreview} alt="Photo de profil" /> : "?"}
          </div>

          <div className="space-y-3">
            <input type="file" accept="image/*" onChange={handleFileChange} />
            {photoName ? <div className="text-xs text-slate-500">Fichier : {photoName}</div> : null}
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-primary" onClick={handleSavePhoto} disabled={photoMutation.isPending}>
                {photoMutation.isPending ? "Enregistrement..." : "Enregistrer"}
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setPhotoPreview(null);
                  setPhotoName("");
                }}
                disabled={photoMutation.isPending}
              >
                Retirer
              </button>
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
