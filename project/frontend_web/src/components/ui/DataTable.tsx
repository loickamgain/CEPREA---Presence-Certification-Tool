import React, { useEffect, useMemo, useState } from "react";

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
  pageSize?: number;
}) {
  const { rows, columns, empty = "Aucune donnée.", rowKey, caption, pageSize = 15 } = props;
  console.assert(Array.isArray(rows), "[DataTable] rows doit être un tableau");
  console.assert(columns.length > 0, "[DataTable] columns doit contenir au moins une colonne");

  const safePageSize = pageSize && pageSize > 0 ? pageSize : 0;
  const [page, setPage] = useState(1);

  // On remet la pagination à la première page lorsque les données changent.
  useEffect(() => {
    setPage(1);
  }, [rows, safePageSize]);

  const totalPages = safePageSize ? Math.max(1, Math.ceil(rows.length / safePageSize)) : 1;
  const currentPage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    if (!safePageSize) return rows;
    const start = (currentPage - 1) * safePageSize;
    return rows.slice(start, start + safePageSize);
  }, [rows, safePageSize, currentPage]);

  const pageButtons = useMemo(() => {
    if (totalPages <= 1) return [];
    const maxButtons = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start < maxButtons - 1) {
      start = Math.max(1, end - maxButtons + 1);
    }
    const result: number[] = [];
    for (let i = start; i <= end; i += 1) {
      result.push(i);
    }
    return result;
  }, [currentPage, totalPages]);

  // État vide : on garde la mise en page stable.
  if (!rows || rows.length === 0) {
    return (
      <div className="surface-soft p-6 text-sm text-slate-600">
        <div className="text-base font-semibold text-slate-700">Rien à afficher</div>
        <div className="mt-1">{empty}</div>
      </div>
    );
  }

  return (
    <div className="surface-card">
      <div className="table-wrap">
        <table className="min-w-full text-sm">
          {caption ? (
            <caption className="px-3 py-2 text-left text-xs text-slate-500">{caption}</caption>
          ) : null}
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              {columns.map((col) => (
                <th key={String(col.key)} className={`px-3 py-3 font-medium ${col.className || ""}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row, index) => (
              <tr
                key={rowKey ? rowKey(row, index) : String(index)}
                className={`border-t ${index % 2 === 0 ? "bg-white" : "bg-slate-50/40"}`}
              >
                {columns.map((col) => (
                  <td key={String(col.key)} className={`px-3 py-3 ${col.className || ""}`}>
                    {col.render ? col.render(row) : String(row[col.key as keyof T] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <div className="pagination">
          <span>Page {currentPage} / {totalPages}</span>
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>
            Précédent
          </button>
          {pageButtons.map((p) => (
            <button
              key={p}
              className={p === currentPage ? "is-active" : ""}
              onClick={() => setPage(p)}
            >
              {p}
            </button>
          ))}
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
            Suivant
          </button>
        </div>
      ) : null}
    </div>
  );
}
