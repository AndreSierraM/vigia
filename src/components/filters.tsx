"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { KINDS, toSearch, type Filters as Value } from "@/lib/filters";
import { place } from "@/lib/format";
import type { Option } from "@/lib/queries";

const FIELD = "h-9 border border-line bg-transparent px-3 text-sm outline-none focus:border-paper";

export function Filters({
  value,
  municipalities,
  children,
}: Readonly<{ value: Value; municipalities: Option[]; children: React.ReactNode }>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(value.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(next: Value) {
    const search = toSearch(next);
    startTransition(() => router.replace(search ? `/?${search}` : "/", { scroll: false }));
  }

  function search(q: string) {
    setText(q);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ ...value, q }), 250);
  }

  function clear() {
    clearTimeout(timer.current);
    setText("");
    apply({ municipality: "", kind: "", emergency: false, q: "" });
  }

  const active = Boolean(value.municipality || value.kind || value.emergency || value.q);

  return (
    <>
      <div className="sticky top-0 z-10 -mx-6 border-y border-line bg-ink px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={text}
            onChange={(event) => search(event.target.value)}
            placeholder="Busca en el objeto, la entidad o el contratista"
            aria-label="Buscar"
            className={`${FIELD} min-w-56 flex-1 placeholder:text-faint`}
          />
          <select
            value={value.municipality}
            onChange={(event) => apply({ ...value, municipality: event.target.value })}
            aria-label="Municipio"
            className={FIELD}
          >
            <option value="">Todos los municipios</option>
            {municipalities.map((option) => (
              <option key={option.value} value={option.value}>
                {place(option.label)}
              </option>
            ))}
          </select>
          <select
            value={value.kind}
            onChange={(event) => apply({ ...value, kind: event.target.value })}
            aria-label="Modalidad"
            className={FIELD}
          >
            <option value="">Todas las modalidades</option>
            {KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={value.emergency}
            onClick={() => apply({ ...value, emergency: !value.emergency })}
            className={`${FIELD} ${value.emergency ? "border-signal text-signal" : "text-soft"}`}
          >
            Solo emergencia
          </button>
          {active ? (
            <button type="button" onClick={clear} className="h-9 px-2 text-sm text-soft hover:text-paper">
              Limpiar
            </button>
          ) : null}
        </div>
      </div>
      <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>{children}</div>
    </>
  );
}
