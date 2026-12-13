import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { TableCheck } from "@/lib/analytics/load";

/**
 * Every table the admin numbers come from, how many rows were read and any
 * read that failed. A failed read would otherwise just look like a zero.
 */
export default function DataCheck({ checks, teamExcluded }: { checks: TableCheck[]; teamExcluded: number }) {
  const failed = checks.filter((c) => c.error);
  return (
    <div className="rounded-object border border-grayline bg-paper p-5">
      <p className="flex items-center gap-2 text-sm font-medium">
        {failed.length ? (
          <>
            <AlertTriangle className="h-4 w-4 text-danger" aria-hidden />
            {failed.length} of {checks.length} reads failed. Numbers that use them show as 0 until fixed.
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden />
            All {checks.length} reads worked.
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-graytext">
        {teamExcluded === 1 ? "1 team account" : `${teamExcluded} team accounts`} in staff_roles {teamExcluded === 1 ? "is" : "are"} left out of
        every student number.
      </p>
      <details className="mt-3 text-sm" open={failed.length > 0}>
        <summary className="cursor-pointer select-none text-graytext hover:text-ink">Show each table</summary>
        <div className="mt-2 overflow-auto rounded-input border border-grayline">
          <table className="w-full text-left">
            <thead className="bg-paper-2 text-graytext">
              <tr>
                <th className="px-3 py-2 font-medium">Table</th>
                <th className="px-3 py-2 font-medium">Rows read</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.table} className="border-t border-grayline">
                  <td className="px-3 py-1.5 font-mono text-xs">{c.table}</td>
                  <td className="px-3 py-1.5 tabular-nums">{c.rows.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-1.5">{c.error ? <span className="text-danger">{c.error}</span> : "OK"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
