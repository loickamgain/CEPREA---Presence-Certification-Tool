import React, { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  professorApproveJustification,
  professorGetJustifications,
  professorRejectJustification,
  ProfessorJustificationOut,
} from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";

const isPdfDataUrl = (value?: string | null) => Boolean(value?.startsWith("data:application/pdf"));
const isImageDataUrl = (value?: string | null) => Boolean(value?.startsWith("data:image/"));

export default function ProfessorJustificationsPage() {
  const [selected, setSelected] = useState<ProfessorJustificationOut | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["professor", "justifications"],
    queryFn: () => professorGetJustifications(),
  });

  const ordered = useMemo(() => {
    const rows = [...(data ?? [])];
    rows.sort((a, b) => {
      const aKey = `${a.session_jour}T${a.session_start_time}`;
      const bKey = `${b.session_jour}T${b.session_start_time}`;
      if (aKey < bKey) return -1;
      if (aKey > bKey) return 1;
      return a.intitule.localeCompare(b.intitule);
    });
    return rows;
  }, [data]);

  const history = useMemo(() => {
    const rows = [...(data ?? [])];
    rows.sort((a, b) => new Date(b.date_depot).getTime() - new Date(a.date_depot).getTime());
    return rows;
  }, [data]);

  const approveMutation = useMutation({
    mutationFn: professorApproveJustification,
    onSuccess: () => {
      setSelected(null);
      setRejectReason("");
      refetch();
    },
  });
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      professorRejectJustification(id, reason),
    onSuccess: () => {
      setSelected(null);
      setRejectReason("");
      refetch();
    },
  });

  const isBusy = approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="space-y-6">
      <Section
        title="Absences justifiées"
        description="Liste chronologique des absences à analyser."
      >
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {ordered.length > 0 ? (
          <DataTable
            rows={ordered}
            pageSize={15}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "date",
                label: "Date",
                render: (row) => row.session_jour,
              },
              {
                key: "horaire",
                label: "Horaire",
                render: (row) => `${row.session_start_time} - ${row.session_end_time}`,
              },
              { key: "ue_code", label: "UE" },
              { key: "student_matricule", label: "Matricule" },
              { key: "intitule", label: "Intitulé" },
              {
                key: "actions",
                label: "",
                className: "text-right",
                render: (row) => (
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      setSelected(row);
                      setRejectReason("");
                    }}
                  >
                    Analyser
                  </Button>
                ),
              },
            ]}
            empty="Aucune absence enregistrée."
          />
        ) : null}
      </Section>

      <Section title="Historique" description="Statut des justificatifs traités.">
        {history.length > 0 ? (
          <DataTable
            rows={history}
            pageSize={10}
            rowKey={(row) => `${row.id}-history`}
            columns={[
              { key: "date_depot", label: "Date dépôt" },
              { key: "ue_code", label: "UE" },
              { key: "student_matricule", label: "Matricule" },
              { key: "presence_status", label: "Statut" },
            ]}
            empty="Aucun historique disponible."
          />
        ) : null}
      </Section>

      <Modal
        open={Boolean(selected)}
        title="Analyser un justificatif"
        description={
          selected
            ? `Session ${selected.ue_code} • ${selected.session_jour} (${selected.session_start_time} - ${selected.session_end_time})`
            : ""
        }
        onClose={() => {
          setSelected(null);
          setRejectReason("");
        }}
        actions={(
          <>
            <Button variant="secondary" type="button" onClick={() => setSelected(null)} disabled={isBusy}>
              Fermer
            </Button>
            <Button
              variant="danger"
              type="button"
              onClick={() =>
                selected &&
                rejectMutation.mutate({
                  id: selected.id,
                  reason: rejectReason.trim(),
                })
              }
              disabled={!selected || isBusy || rejectReason.trim().length === 0}
            >
              Invalider
            </Button>
            <Button
              variant="primary"
              type="button"
              onClick={() => selected && approveMutation.mutate(selected.id)}
              disabled={!selected || isBusy}
            >
              Valider
            </Button>
          </>
        )}
      >
        {selected ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="text-sm">
                <div className="text-slate-500">Matricule</div>
                <div className="font-medium text-slate-900">{selected.student_matricule}</div>
              </div>
              <div className="text-sm">
                <div className="text-slate-500">Statut actuel</div>
                <div className="font-medium text-slate-900">{selected.presence_status}</div>
              </div>
              <div className="text-sm">
                <div className="text-slate-500">Type</div>
                <div className="font-medium text-slate-900">{selected.justif_type}</div>
              </div>
              <div className="text-sm">
                <div className="text-slate-500">Intitulé</div>
                <div className="font-medium text-slate-900">{selected.intitule}</div>
              </div>
            </div>

            <div>
              <div className="text-sm text-slate-500">Justificatif</div>
              {selected.fichier_ref ? (
                isPdfDataUrl(selected.fichier_ref) ? (
                  <iframe
                    title="Justificatif"
                    src={selected.fichier_ref}
                    className="mt-2 h-80 w-full rounded border"
                  />
                ) : isImageDataUrl(selected.fichier_ref) ? (
                  <img
                    src={selected.fichier_ref}
                    alt="Justificatif"
                    className="mt-2 max-h-80 w-full rounded border object-contain"
                  />
                ) : (
                  <a
                    className="mt-2 inline-flex text-sm text-primary underline"
                    href={selected.fichier_ref}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ouvrir le justificatif
                  </a>
                )
              ) : (
                <div className="mt-2 text-sm text-slate-500">Aucun justificatif joint.</div>
              )}
            </div>
            <div>
              <label className="text-sm text-slate-500" htmlFor="reject-reason">
                Motif du refus (obligatoire pour invalider)
              </label>
              <textarea
                id="reject-reason"
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                rows={3}
                maxLength={1200}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Expliquez la raison du refus pour l'etudiant."
              />
              <div className="mt-1 text-xs text-slate-500">
                {rejectReason.trim().length}/1200
              </div>
            </div>
            <div className="text-sm text-slate-600">
              {approveMutation.isSuccess ? "Justificatif validé." : null}
              {rejectMutation.isSuccess ? "Justificatif invalidé." : null}
              {approveMutation.isError || rejectMutation.isError ? "Erreur lors de l'action." : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
