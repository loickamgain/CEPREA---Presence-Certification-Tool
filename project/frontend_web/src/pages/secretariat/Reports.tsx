import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Section } from "../../components/ui/Section";
import SecretariatReportsGlobalPage from "./ReportsGlobal";
import SecretariatReportsGlobalByUePage from "./ReportsGlobalByUe";
import SecretariatReportsGlobalByBlocPage from "./ReportsGlobalByBloc";
import SecretariatReportsGlobalByProfessorPage from "./ReportsGlobalByProfessor";
import SecretariatReportsGlobalExportCsvPage from "./ReportsGlobalExportCsv";
import SecretariatReportsStudentPage from "./ReportsStudent";
import SecretariatReportsStudentByUePage from "./ReportsStudentByUe";
import SecretariatReportsStudentByProfessorPage from "./ReportsStudentByProfessor";
import SecretariatReportsStudentByBlocPage from "./ReportsStudentByBloc";

type ReportView = {
  key: string;
  label: string;
  Component: React.ComponentType;
};

const REPORT_VIEWS: ReportView[] = [
  { key: "global", label: "Rapport global", Component: SecretariatReportsGlobalPage },
  { key: "global-by-ue", label: "Rapport global par UE", Component: SecretariatReportsGlobalByUePage },
  { key: "global-by-bloc", label: "Rapport global par bloc", Component: SecretariatReportsGlobalByBlocPage },
  { key: "global-by-professor", label: "Rapport global par professeur", Component: SecretariatReportsGlobalByProfessorPage },
  { key: "global-export-csv", label: "Export global CSV", Component: SecretariatReportsGlobalExportCsvPage },
  { key: "student", label: "Rapport étudiant", Component: SecretariatReportsStudentPage },
  { key: "student-by-ue", label: "Rapport étudiant par UE", Component: SecretariatReportsStudentByUePage },
  { key: "student-by-professor", label: "Rapport étudiant par professeur", Component: SecretariatReportsStudentByProfessorPage },
  { key: "student-by-bloc", label: "Rapport étudiant par bloc", Component: SecretariatReportsStudentByBlocPage },
];

const DEFAULT_REPORT_KEY = "global";

export default function SecretariatReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramType = (searchParams.get("type") || DEFAULT_REPORT_KEY).trim();
  const [selected, setSelected] = useState(paramType);

  useEffect(() => {
    if (paramType && paramType !== selected) {
      setSelected(paramType);
    }
  }, [paramType, selected]);

  const viewByKey = useMemo(() => {
    const map = new Map<string, ReportView>();
    REPORT_VIEWS.forEach((v) => map.set(v.key, v));
    return map;
  }, []);

  const current = viewByKey.get(selected) ?? viewByKey.get(DEFAULT_REPORT_KEY)!;
  const CurrentComponent = current.Component;

  const handleSelect = (value: string) => {
    setSelected(value);
    setSearchParams({ type: value });
  };

  return (
    <div className="space-y-6">
      <Section
        title="Rapports"
        description="Sélectionnez le type de rapport à générer."
      >
        <div className="max-w-xl">
          <label className="text-xs uppercase tracking-wide text-slate-400">Type de rapport</label>
          <select
            className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            value={current.key}
            onChange={(e) => handleSelect(e.target.value)}
          >
            {REPORT_VIEWS.map((view) => (
              <option key={view.key} value={view.key}>
                {view.label}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <CurrentComponent />
    </div>
  );
}
