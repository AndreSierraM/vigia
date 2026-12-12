import { cop, date } from "@/lib/format";
import type { Week } from "@/lib/queries";

export function Weeks({ weeks }: Readonly<{ weeks: Week[] }>) {
  const top = Math.max(...weeks.map((week) => week.amount), 1);

  return (
    <div>
      <div className="flex h-48 items-end gap-1">
        {weeks.map((week) => (
          <div
            key={week.week}
            title={`Semana del ${date(week.week)}: ${cop(week.amount)} en ${week.contracts} contratos, ${cop(week.emergency_amount)} de emergencia`}
            className="flex h-full flex-1 flex-col justify-end"
          >
            <div className="bg-bar" style={{ height: `${((week.amount - week.emergency_amount) / top) * 100}%` }} />
            <div className="bg-signal" style={{ height: `${(week.emergency_amount / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-xs text-faint">
        <span>{date(weeks[0]?.week ?? null)}</span>
        <span>{date(weeks.at(-1)?.week ?? null)}</span>
      </div>
      <div className="mt-4 flex gap-6 text-sm text-soft">
        <span className="flex items-center gap-2">
          <i className="size-2.5 bg-signal" /> Menciona la emergencia
        </span>
        <span className="flex items-center gap-2">
          <i className="size-2.5 bg-bar" /> Resto de la contratación
        </span>
      </div>
    </div>
  );
}
