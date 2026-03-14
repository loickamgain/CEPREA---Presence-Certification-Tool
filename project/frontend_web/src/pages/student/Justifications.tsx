import React, { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { studentCreateJustification, studentGetJustifications, studentGetPresences } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { EmptyState } from "../../components/ui/EmptyState";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

const JUSTIF_TYPES = ["MEDICAL", "TRAIN_DELAY", "OTHER"];

export default function StudentJustificationsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student", "justifications"],
    queryFn: studentGetJustifications,
  });

  const { data: presences, isLoading: isLoadingPresences, error: errorPresences } = useQuery({
    queryKey: ["student", "presences", "all"],
    queryFn: () => studentGetPresences(),
  });

  const absences = useMemo(() => {
    return (presences ?? []).filter((p) =>
      String(p.status || "").toUpperCase().startsWith("ABSENCE")
    );
  }, [presences]);

  const [presenceId, setPresenceId] = useState("");
  const [justifType, setJustifType] = useState("MEDICAL");
  const [intitule, setIntitule] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDataUrl, setFileDataUrl] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [justifOpen, setJustifOpen] = useState(false);

  const createMutation = useMutation({
    mutationFn: studentCreateJustification,
    onSuccess: () => {
      setSelectedFile(null);
      setFileDataUrl("");
      setFileError(null);
      setIntitule("");
      setJustifOpen(false);
      refetch();
    },
  });

  const handleSelectAbsence = (id: string) => {
    setPresenceId(id);
    setSelectedFile(null);
    setFileDataUrl("");
    setFileError(null);
    setJustifOpen(true);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setFileDataUrl("");
    setFileError(null);

    if (!file) {
      return;
    }

    const maxSizeMb = 5;
    if (file.size > maxSizeMb * 1024 * 1024) {
      setFileError(`Fichier trop volumineux (max ${maxSizeMb} Mo).`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFileDataUrl(String(reader.result || ""));
    };
    reader.onerror = () => {
      setFileError("Impossible de lire le fichier.");
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = () => {
    console.assert(presenceId.trim().length > 0, "[StudentJustifications] presenceId requis");
    console.assert(intitule.trim().length > 0, "[StudentJustifications] intitule requis");
    if (!presenceId.trim() || !intitule.trim()) return;
    if (!fileDataUrl) {
      setFileError("Veuillez joindre un fichier (photo ou PDF).");
      return;
    }

    createMutation.mutate({
      presence_id: presenceId,
      justif_type: justifType,
      fichier_ref: fileDataUrl,
      intitule,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Mes absences" description="Liste des absences enregistrées.">
        {isLoadingPresences ? <div>Chargement...</div> : null}
        {errorPresences ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {absences.length > 0 ? (
          <DataTable
            rows={absences}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "horodatage",
                label: "Date",
                render: (row) => formatDateTime(row.horodatage),
              },
              { key: "session_id", label: "Session" },
              { key: "status", label: "Statut" },
              {
                key: "actions",
                label: "",
                className: "text-right",
                render: (row) => (
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => handleSelectAbsence(row.id)}
                    disabled={String(row.status) === "ABSENCE_JUSTIFIEE"}
                  >
                    Justifier mon absence
                  </Button>
                ),
              },
            ]}
            empty="Aucune absence enregistrée."
          />
        ) : null}
        {absences.length === 0 && !isLoadingPresences ? (
          <EmptyState
            title="Aucune absence"
            description="Vous n'avez pas d'absence enregistrée pour le moment."
          />
        ) : null}
      </Section>

      <Section title="Mes justificatifs" description="Historique des justificatifs déposés.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "presence_id", label: "Présence" },
              { key: "justif_type", label: "Type" },
              { key: "intitule", label: "Intitulé" },
              { key: "date_depot", label: "Date dépôt" },
              {
                key: "decision_status",
                label: "Décision",
                render: (row) => formatDecisionStatus(row.decision_status),
              },
              {
                key: "decision_comment",
                label: "Motif du refus",
                render: (row) => row.decision_comment || "—",
              },
            ]}
          />
        ) : null}
      </Section>

      <Modal
        open={justifOpen}
        title="Déposer un justificatif"
        description="Renseignez le type, l'intitulé et joignez le fichier."
        onClose={() => setJustifOpen(false)}
        actions={(
          <>
            <button className="btn btn-secondary" onClick={() => setJustifOpen(false)}>
              Annuler
            </button>
            <button
              className="btn btn-primary"
              onClick={handleCreate}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Envoi..." : "Déposer"}
            </button>
          </>
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Absence sélectionnée">
            <Input
              value={presenceId}
              readOnly
              placeholder="Sélectionnez une absence ci-dessus"
            />
          </FormField>
          <FormField label="Type">
            <select
              className="w-full"
              value={justifType}
              onChange={(e) => setJustifType(e.target.value)}
            >
              {JUSTIF_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Fichier justificatif" hint="Formats acceptés : photo ou PDF.">
            <Input type="file" accept="image/*,application/pdf" onChange={handleFileChange} />
          </FormField>
          <FormField label="Intitulé">
            <Input value={intitule} onChange={(e) => setIntitule(e.target.value)} />
          </FormField>
        </div>
        {fileError ? <div className="mt-3 text-sm text-red-600">{fileError}</div> : null}
        {selectedFile ? (
          <div className="mt-2 text-xs text-slate-500">
            Fichier sélectionné : {selectedFile.name}
          </div>
        ) : null}
        <div className="mt-2 text-sm text-slate-600">
          {createMutation.isSuccess ? "Justificatif enregistré." : null}
          {createMutation.isError ? "Erreur lors de l'envoi." : null}
        </div>
      </Modal>
    </div>
  );
}

function formatDateTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatDecisionStatus(status?: string) {
  if (status === "APPROVED") return "Acceptée";
  if (status === "REJECTED") return "Refusée";
  return "En attente";
}
