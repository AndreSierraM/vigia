import { cop, number, place } from "@/lib/format";
import type { Municipality } from "@/lib/queries";

export function Municipalities({ rows }: Readonly<{ rows: Municipality[] }>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-2xl text-left text-sm">
        <thead className="font-mono text-xs uppercase tracking-wider text-faint">
          <tr className="border-b border-line">
            <th className="py-2 font-normal">Municipio</th>
            <th className="py-2 text-right font-normal">Población</th>
            <th className="py-2 text-right font-normal">Pobreza (IPM)</th>
            <th className="py-2 text-right font-normal">Contratos</th>
            <th className="py-2 text-right font-normal">Contratado</th>
            <th className="py-2 text-right font-normal">Por persona</th>
            <th className="py-2 text-right font-normal">Emergencia</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-line">
              <td className="py-2.5 font-sans">{place(row.name)}</td>
              <td className="py-2.5 text-right text-soft">{row.population ? number(row.population) : ""}</td>
              <td className="py-2.5 text-right text-soft">{row.ipm === null ? "" : `${row.ipm.toFixed(1)}%`}</td>
              <td className="py-2.5 text-right text-soft">{row.contracts ? number(row.contracts) : "0"}</td>
              <td className="py-2.5 text-right">{row.amount ? cop(row.amount) : "$0"}</td>
              <td className="py-2.5 text-right text-soft">
                {row.amount_per_person === null ? "" : cop(row.amount_per_person)}
              </td>
              <td className={`py-2.5 text-right ${row.emergency_amount ? "text-signal" : "text-faint"}`}>
                {row.emergency_amount ? cop(row.emergency_amount) : "$0"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
