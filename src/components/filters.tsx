"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Facet } from "@/components/facet";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { isFiltered, toSearch, type Filters as Value } from "@/lib/filters";
import { publicInputError } from "@/lib/public-input";
import { publicTerm, publicTerms } from "@/lib/search-terms";
import { place } from "@/lib/format";
import type { Facets } from "@/lib/queries";

const NONE: Value = { municipality: "", kind: "", emergency: false, q: "" };

export function Filters({
  value,
  facets,
  children,
  publicSearch = false,
}: Readonly<{ publicSearch?: boolean; value: Value; facets: Facets; children: React.ReactNode }>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(value.q);
  const [error, setError] = useState<string | null>(null);
  function apply(next: Value) {
    const invalid = publicInputError(new URLSearchParams(toSearch(next)));
    if (invalid) return setError(invalid);
    const q = publicSearch && next.q ? publicTerm(next.q) : next.q;
    if (q === null) return setError("Elige un término de la lista para consultar la fuente compartida.");
    setError(null);
    const search = toSearch({ ...next, q });
    startTransition(() => router.replace(search ? `/?${search}` : "/", { scroll: false }));
  }

  function clear() {
    setText("");
    apply(NONE);
  }

  return (
    <>
      <div className="mb-4 border-y border-border py-3">
        <div className="flex flex-wrap items-center gap-2 [&>button]:max-sm:grow">
          <form className="flex min-w-0 grow basis-72 items-center gap-2" onSubmit={(e) => {e.preventDefault(); apply({...value, q:text.trim()});}}>
          <InputGroup className="h-10 flex-1 bg-card">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={text}
              maxLength={120} onChange={(event) => {setText(event.target.value); setError(null);}}
              placeholder={publicSearch ? "Elige un término, p. ej. agua" : "Objeto o entidad pública"}
              list={publicSearch ? "public-terms" : undefined}
              autoComplete="off" spellCheck={false}
              aria-label="Buscar en datos públicos" aria-invalid={!!error}
              aria-describedby={error ? "public-search search-error" : "public-search"}
            />
          </InputGroup>
          {publicSearch && <datalist id="public-terms">{publicTerms.map(term =>
            <option key={term} value={term}/>
          )}</datalist>}
          <Button className="h-10" variant="outline" type="submit">Buscar</Button></form>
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
            Menciones de emergencia
          </Toggle>
          {isFiltered(value) ? (
            <Button variant="ghost" size="lg" onClick={clear} className="px-2 font-normal text-muted-foreground">
              <X /> Limpiar
            </Button>
          ) : null}
        </div>
        {error && <p id="search-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        <p id="public-search" className="mt-2 text-xs text-faint">Búsqueda pública. No incluyas nombres de personas, documentos ni datos privados.</p>
      </div>
      <div aria-busy={pending} className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>{children}</div>
    </>
  );
}
