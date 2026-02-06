import React from "react";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
};

export function DataTable<T extends Record<string, any>>(props: {
  rows: T[];
  columns: Column<T>[];
  empty?: string;
  rowKey?: (row: T, index: number) => string;
  caption?: string;
}) {
  const { rows, columns, empty = "Aucune donnée.", rowKey, caption } = props;
  console.assert(Array.isArray(rows), "[DataTable] rows doit être un tableau");
  console.assert(columns.length > 0, "[DataTable] columns doit contenir au moins une colonne");

  // Empty state keeps layout stable when no data is returned.
  if (!rows || rows.length === 0) {
    return (
      <div className="surface-soft p-6 text-sm text-slate-600">
        <div className="text-base font-semibold text-slate-700">Rien à afficher</div>
        <div className="mt-1">{empty}</div>
      </div>
    );
  }

  return (
    <div className="surface-card overflow-x-auto">
      <table className="min-w-full text-sm">
        {caption ? (
          <caption className="px-3 py-2 text-left text-xs text-slate-500">{caption}</caption>
        ) : null}
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            {columns.map((col) => (
              <th key={String(col.key)} className={`px-3 py-2 font-medium ${col.className || ""}`}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={rowKey ? rowKey(row, index) : String(index)}
              className={`border-t ${index % 2 === 0 ? "bg-white" : "bg-slate-50/40"}`}
            >
              {columns.map((col) => (
                <td key={String(col.key)} className={`px-3 py-2 ${col.className || ""}`}>
                  {col.render ? col.render(row) : String(row[col.key as keyof T] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
