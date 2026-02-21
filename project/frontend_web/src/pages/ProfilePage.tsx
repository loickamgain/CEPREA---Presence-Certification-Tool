import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { updateMyPhoto } from "../api/auth";
import { professorUpdateProfile } from "../api/professor";
import { studentUpdateProfile } from "../api/student";
import { useAuth } from "../auth/AuthProvider";

export type UserProfile = {
  firstName: string;
  lastName: string;
  matricule: string;
  email: string;
  role: string;
  status?: string | null;
  photoUrl?: string | null;
};

type Message = { type: "success" | "error"; text: string };

type Props = {
  user: UserProfile;
  onUpdateProfile?: (patch: Partial<UserProfile>) => Promise<void> | void;
  onUploadPhoto?: (file: File) => Promise<string> | void;
  onDeletePhoto?: () => Promise<void> | void;
  profileMessage?: Message | null;
  photoMessage?: Message | null;
};

function ProfilePageView({
  user,
  onUpdateProfile,
  onUploadPhoto,
  onDeletePhoto,
  profileMessage,
  photoMessage,
}: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);

  useEffect(() => {
    setFirstName(user.firstName);
    setLastName(user.lastName);
  }, [user.firstName, user.lastName]);

  const initials = useMemo(() => {
    return (user.firstName?.[0] ?? "").toUpperCase() + (user.lastName?.[0] ?? "").toUpperCase();
  }, [user.firstName, user.lastName]);

  async function handleSave() {
    if (!onUpdateProfile) return;
    setSaving(true);
    try {
      await onUpdateProfile({ firstName, lastName });
    } finally {
      setSaving(false);
    }
  }

  function handlePickFile() {
    fileRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Veuillez sélectionner une image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Image trop volumineuse (max 5MB).");
      return;
    }

    if (onUploadPhoto) {
      await onUploadPhoto(file);
    }
    e.target.value = "";
  }

  async function handleDeletePhoto() {
    if (!onDeletePhoto) return;
    if (!confirm("Supprimer la photo de profil ?")) return;
    await onDeletePhoto();
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="surface-card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Mon profil</h2>
        <p className="text-sm text-slate-500 mt-1">
          Consultez vos informations et gérez votre photo de profil.
        </p>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="surface-soft p-5">
            <p className="text-sm font-medium text-slate-800">Photo de profil</p>

            <div className="mt-4 flex items-center gap-4">
              <div className="h-20 w-20 rounded-full overflow-hidden bg-slate-100 border flex items-center justify-center">
                {user.photoUrl ? (
                  <img src={user.photoUrl} alt="Photo" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xl font-semibold text-slate-600">{initials}</span>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <button onClick={handlePickFile} className="btn btn-primary btn-sm">
                  {user.photoUrl ? "Remplacer" : "Ajouter"}
                </button>

                <button
                  onClick={handleDeletePhoto}
                  disabled={!user.photoUrl}
                  className="btn btn-secondary btn-sm"
                >
                  Supprimer
                </button>

                <p className="text-xs text-slate-500">Formats : JPG/PNG/WebP — Max 5MB</p>
                {photoMessage ? (
                  <p className={photoMessage.type === "error" ? "text-xs text-red-600" : "text-xs text-emerald-600"}>
                    {photoMessage.text}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 surface-soft p-5">
            <p className="text-sm font-medium text-slate-800">Informations</p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Prénom">
                <input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="form-input"
                  disabled={!onUpdateProfile}
                />
              </Field>

              <Field label="Nom">
                <input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="form-input"
                  disabled={!onUpdateProfile}
                />
              </Field>

              <ReadOnly label="Matricule" value={user.matricule} />
              <ReadOnly label="Email" value={user.email} />
              <ReadOnly label="Rôle" value={user.role} />
              {user.status ? <ReadOnly label="Statut" value={user.status} /> : null}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              {!onUpdateProfile ? (
                <span className="text-xs text-slate-500">
                  Modification indisponible pour ce rôle.
                </span>
              ) : null}
              {profileMessage ? (
                <span
                  className={
                    profileMessage.type === "error" ? "text-sm text-red-600" : "text-sm text-emerald-600"
                  }
                >
                  {profileMessage.text}
                </span>
              ) : null}
              <button
                onClick={handleSave}
                disabled={!onUpdateProfile || saving}
                className="btn btn-primary"
              >
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-600">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-600">{label}</label>
      <div className="mt-1 surface-soft border rounded-lg p-2 text-sm text-slate-800">
        {value}
      </div>
    </div>
  );
}

async function fileToDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Impossible de lire le fichier"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Erreur de lecture du fichier"));
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const { user, role, refreshUser } = useAuth();
  const [profileMessage, setProfileMessage] = useState<Message | null>(null);
  const [photoMessage, setPhotoMessage] = useState<Message | null>(null);

  if (!user) {
    return <div className="text-sm text-slate-500">Chargement du profil...</div>;
  }

  const mappedUser: UserProfile = {
    firstName: user.prenom,
    lastName: user.nom,
    matricule: user.matricule,
    email: user.email,
    role: user.role ?? "",
    status: user.status ?? null,
    photoUrl: user.photo_url ?? null,
  };

  const canEditProfile = role === "ETUDIANT" || role === "PROFESSEUR";

  const handleUpdateProfile = async (patch: Partial<UserProfile>) => {
    if (!canEditProfile) return;
    setProfileMessage(null);
    try {
      const payload: { nom?: string | null; prenom?: string | null } = {};
      if (patch.lastName !== undefined) payload.nom = patch.lastName;
      if (patch.firstName !== undefined) payload.prenom = patch.firstName;

      if (role === "ETUDIANT") {
        await studentUpdateProfile(payload);
      } else if (role === "PROFESSEUR") {
        await professorUpdateProfile(payload);
      }

      await refreshUser();
      setProfileMessage({ type: "success", text: "Profil mis à jour." });
    } catch (error) {
      console.error("[ProfilePage] update profile failed", error);
      setProfileMessage({ type: "error", text: "Erreur lors de la mise à jour." });
    }
  };

  const handleUploadPhoto = async (file: File) => {
    setPhotoMessage(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      await updateMyPhoto({ photo_url: dataUrl });
      await refreshUser();
      setPhotoMessage({ type: "success", text: "Photo mise à jour." });
      return dataUrl;
    } catch (error) {
      console.error("[ProfilePage] upload photo failed", error);
      setPhotoMessage({ type: "error", text: "Erreur lors de l'envoi de la photo." });
    }
  };

  const handleDeletePhoto = async () => {
    setPhotoMessage(null);
    try {
      await updateMyPhoto({ photo_url: null });
      await refreshUser();
      setPhotoMessage({ type: "success", text: "Photo supprimée." });
    } catch (error) {
      console.error("[ProfilePage] delete photo failed", error);
      setPhotoMessage({ type: "error", text: "Erreur lors de la suppression." });
    }
  };

  return (
    <ProfilePageView
      user={mappedUser}
      onUpdateProfile={canEditProfile ? handleUpdateProfile : undefined}
      onUploadPhoto={handleUploadPhoto}
      onDeletePhoto={handleDeletePhoto}
      profileMessage={profileMessage}
      photoMessage={photoMessage}
    />
  );
}
