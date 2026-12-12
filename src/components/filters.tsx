"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Facet } from "@/components/facet";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { isFiltered, toSearch, type Filters as Value } from "@/lib/filters";
import { place } from "@/lib/format";
import type { Facets } from "@/lib/queries";

const NONE: Value = { municipality: "", kind: "", emergency: false, q: "" };

export function Filters({
  value,
  facets,
  children,
}: Readonly<{ value: Value; facets: Facets; children: React.ReactNode }>) {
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
    apply(NONE);
  }

  return (
    <>
      <div className="sticky top-0 z-10 -mx-6 border-y border-border bg-background px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="h-9 min-w-56 flex-1">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={text}
              onChange={(event) => search(event.target.value)}
              placeholder="Busca en el objeto, la entidad o el contratista"
              aria-label="Buscar"
            />
          </InputGroup>
          <Facet
            label="Municipio"
            all="Todos los municipios"
            searchable
            value={value.municipality}
            options={facets.municipalities.map((option) => ({ ...option, label: place(option.label) }))}
            onChange={(municipality) => apply({ ...value, municipality })}
          />
          <Facet
            label="Modalidad"
            all="Todas las modalidades"
            value={value.kind}
            options={facets.kinds}
            onChange={(kind) => apply({ ...value, kind })}
          />
          <Toggle
            variant="outline"
            size="lg"
            pressed={value.emergency}
            onPressedChange={(emergency) => apply({ ...value, emergency })}
            className="px-3 font-normal aria-pressed:border-signal aria-pressed:bg-transparent aria-pressed:text-signal"
          >
            Solo emergencia
          </Toggle>
          {isFiltered(value) ? (
            <Button variant="ghost" size="lg" onClick={clear} className="px-2 font-normal text-muted-foreground">
              <X /> Limpiar
            </Button>
          ) : null}
        </div>
      </div>
      <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>{children}</div>
    </>
  );
}
