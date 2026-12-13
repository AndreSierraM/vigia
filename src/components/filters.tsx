"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, CornerDownLeft, Hash, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState, useTransition } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Facet } from "@/components/facet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { parseFilters, toSearch, type Filters as Value } from "@/lib/filters";
import { explorerHref, publicId, workspaceHref, workspaceView } from "@/lib/explorer";
import { publicInputError } from "@/lib/public-input";
import { publicTerm, publicTerms } from "@/lib/search-terms";
import { place } from "@/lib/format";
import type { Facets } from "@/lib/queries";

const NONE: Value = { municipality: "", kind: "", emergency: false, q: "" };

// MapLibre updates browser history without re-running the page. Build the link
// from the live view, plus the server-validated filters that produced this row.
export function RecordLink({ filters, id }: { filters: Value; id: string }) {
  const params = useSearchParams();
  const href = workspaceHref(explorerHref(filters, new URLSearchParams(params ?? undefined), id),"expedientes","expediente");
  return <Link prefetch={false} className="inline-flex items-center gap-1 py-1.5 font-medium text-primary underline-offset-4"
    aria-label={"Ver expediente " + id} href={href}>Ver expediente <ArrowUpRight aria-hidden className="size-4"/></Link>;
}

export function ResultsLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const params = useSearchParams();
  const from = new URL(href, "https://local.invalid").searchParams;
  const target = explorerHref(parseFilters(from), new URLSearchParams(params ?? from), from.get("id") ?? "");
  const records = workspaceHref(target,"expedientes","hallazgos");
  return <Link prefetch={false} href={records} className={className}>{children}</Link>;
}

type Props = { publicSearch: boolean; value: Value; facets: Promise<Facets>; id: string; demo: boolean };
type Apply = (v: Value, id?: string) => void;

function MoreFilters({value,facets,apply}: Pick<Props,"value"> & {facets:Facets;apply:Apply}) {
  const [open,setOpen] = useState(false);
  const [draft,setDraft] = useState(value);
  return <Dialog open={open} onOpenChange={next=>{setOpen(next); if(next) setDraft(value);}}>
    <DialogTrigger render={<Button type="button" variant="outline" className="h-10 border-input bg-card px-3"/>}>
      <SlidersHorizontal aria-hidden/>Filtros
    </DialogTrigger>
    <DialogContent showCloseButton={false}
      className="max-h-[90dvh] overflow-y-auto p-5 max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none">
      <div className="flex items-center justify-between">
        <DialogTitle className="text-lg">Filtros de contratación</DialogTitle>
        <DialogClose render={<Button variant="ghost" size="icon-lg" aria-label="Cerrar filtros"/>}><X/></DialogClose>
      </div>
      <DialogDescription>Sedes de las entidades en Chocó. El mapa no indica dónde se ejecutó cada contrato.</DialogDescription>
      <div className="grid gap-2 [&>button]:w-full">
        <span className="text-sm font-medium">Municipio</span>
        <Facet label="Municipio" all="Todos los municipios" searchable value={draft.municipality}
          options={facets.municipalities.map(item=>({...item,label:place(item.label)}))}
          onChange={municipality=>setDraft({...draft,municipality})}/>
        <span className="mt-2 text-sm font-medium">Modalidad</span>
        <Facet label="Modalidad" all="Todas las modalidades" value={draft.kind} options={facets.kinds}
          onChange={kind=>setDraft({...draft,kind})}/>
        <Toggle variant="outline" size="lg" pressed={draft.emergency}
          onPressedChange={emergency=>setDraft({...draft,emergency})}
          className="mt-3 justify-start gap-2 font-normal aria-pressed:border-primary aria-pressed:bg-muted">
          <span aria-hidden className="size-3 rounded-sm border border-primary group-aria-pressed/toggle:bg-primary"/>
          Menciones de emergencia
        </Toggle>
        <p className="text-xs leading-relaxed text-soft">Busca coincidencias en el texto, no una relación probada con el sismo. Esta fuente no filtra por periodo, rubro, actor, monto ni estado de evidencia.</p>
      </div>
      <div className="flex items-center justify-between border-t pt-4">
        <Button type="button" variant="ghost" onClick={()=>setDraft({...NONE,q:value.q})}>Restablecer</Button>
        <Button type="button" size="lg" onClick={()=>{setOpen(false);apply(draft);}}>Aplicar filtros</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

function FacetControls({value,options,apply}: {value:Value;options:Promise<Facets>;apply:Apply}) {
  const facets = use(options);
  return <>
      <div className="hidden lg:block"><Facet label="Municipio" all="Todos los municipios" searchable value={value.municipality}
        options={facets.municipalities.map(item=>({...item,label:place(item.label)}))}
        onChange={municipality=>apply({...value,municipality})}/></div>
      <MoreFilters value={value} facets={facets} apply={apply}/>
  </>;
}

function Toolbar({value,facets,publicSearch,id,demo,apply,pending}: Props & {apply:Apply;pending:boolean}) {
  const [mode,setMode] = useState<"q"|"id">("q");
  const [text,setText] = useState(value.q);
  const [code,setCode] = useState(id);
  const [error,setError] = useState("");
  const byId = mode === "id";
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
        !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k" ||
        document.querySelector('[role="dialog"], [role="alertdialog"]') || input.current?.matches(":disabled")) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);
  function submit() {
    if (byId) {
      const target=code.trim();
      if (!publicId(target) || demo !== /^sim-/i.test(target)) {
        return setError(demo ? "Usa un ID de la simulación, por ejemplo SIM-1." : "Pega un ID completo, por ejemplo secop_ii:CO1.PCCNTR.9851042.");
      }
      return apply(value,target);
    }
    const raw = text.trim();
    const invalid = publicInputError(new URLSearchParams({q:raw}));
    if (invalid) return setError(invalid);
    const q = publicSearch ? publicTerm(raw) : raw;
    if (q === null) return setError("Elige un tema de la lista o borra el texto para verlos todos.");
    setError("");
    apply({...value,q});
  }

  const chips: [string,()=>void][] = [];
  if (value.q) chips.push([value.q,()=>apply({...value,q:""})]);
  if (value.municipality) chips.push([place(value.municipality),()=>apply({...value,municipality:""})]);
  if (value.kind) chips.push([value.kind,()=>apply({...value,kind:""})]);
  if (value.emergency) chips.push(["Menciones de emergencia",()=>apply({...value,emergency:false})]);
  if (id) chips.push([id,()=>apply(value,"")]);

  return <fieldset disabled={pending} aria-label="Consulta de contratos" aria-busy={pending} className="min-w-0">
    <div className="flex items-center gap-2">
      <form className="flex min-w-0 grow items-center gap-1.5" role="search" onSubmit={e=>{e.preventDefault();submit();}}>
        <InputGroup className="h-10 flex-1 bg-card">
          <InputGroupAddon>{byId?<Hash/>:<Search/>}</InputGroupAddon>
          {!byId && publicSearch ? <Autocomplete.Root items={publicTerms} locale="es" value={text}
            onValueChange={next=>{setText(next);setError("");}} disabled={pending} openOnInputClick autoHighlight submitOnItemClick>
            <Autocomplete.Input ref={input} aria-keyshortcuts="Control+k Meta+k" render={<InputGroupInput/>} maxLength={120} placeholder="Tema" autoComplete="off"
              spellCheck={false} aria-label="Buscar en datos públicos" aria-invalid={!!error}
              aria-describedby={error ? "public-search search-error" : "public-search"}/>
            <Autocomplete.Portal>
              <Autocomplete.Positioner sideOffset={5} align="start" className="isolate z-50">
                <Autocomplete.Popup className="w-(--anchor-width) max-w-(--available-width) min-w-[min(16rem,var(--available-width))] overflow-hidden rounded-lg bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10">
                  <Autocomplete.Empty><span className="block p-3 text-soft">Sin coincidencias. Prueba con agua, salud o transporte.</span></Autocomplete.Empty>
                  <Autocomplete.List aria-label="Temas disponibles" className="max-h-[min(17rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 empty:hidden">
                    {(term:string)=><Autocomplete.Item key={term} value={term}
                      className="group/term flex min-h-11 cursor-pointer items-center justify-between rounded-md px-3 data-highlighted:bg-accent data-highlighted:text-accent-foreground sm:min-h-10">
                      <span className="first-letter:uppercase">{term}</span>
                      <CornerDownLeft aria-hidden className="invisible size-3.5 text-primary group-data-highlighted/term:visible"/>
                    </Autocomplete.Item>}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root> : <InputGroupInput ref={input} aria-keyshortcuts="Control+k Meta+k" key={mode} type="search" value={byId?code:text}
            maxLength={byId?60:120} onChange={e=>{if(byId)setCode(e.target.value);else setText(e.target.value);setError("");}}
            placeholder={byId ? "ID SECOP" : "Objeto o entidad pública"} autoComplete="off" spellCheck={false}
            aria-label={byId ? "Código del expediente" : "Buscar en datos públicos"} aria-invalid={!!error}
            aria-describedby={error ? "public-search search-error" : "public-search"}/>}
          <InputGroupAddon align="inline-end">
            <Button type="submit" size="sm" variant="ghost" className="text-primary max-sm:size-8" aria-label="Buscar">
              {pending?<LoaderCircle className="motion-safe:animate-spin"/>:<><span className="hidden sm:inline">Buscar</span><ArrowRight aria-hidden/></>}
            </Button>
          </InputGroupAddon>
        </InputGroup>
        <Toggle type="button" aria-label="Buscar por ID" pressed={byId} onPressedChange={next=>{setMode(next?"id":"q");setError("");requestAnimationFrame(()=>input.current?.focus());}}
          variant="outline" className="h-10 bg-card aria-pressed:border-primary aria-pressed:bg-muted">ID</Toggle>
      </form>
      <Suspense fallback={<>
        <Button type="button" disabled variant="outline" className="hidden h-10 w-52 lg:inline-flex">Municipios</Button>
        <Button type="button" disabled variant="outline" className="h-10 px-3"><SlidersHorizontal aria-hidden/>Filtros</Button>
      </>}>
        <FacetControls value={value} options={facets} apply={apply}/>
      </Suspense>
    </div>
    <div className="flex items-baseline justify-between gap-2 pt-1.5 text-xs leading-relaxed text-soft">
      <p id="public-search">{byId
        ? demo ? "ID de simulación. La consulta ampliada solo está disponible con base local." : "Usa el ID completo de un expediente de esta muestra."
        : <>{publicSearch && <span className="hidden sm:inline">Elige un tema con las flechas y Enter. </span>}No escribas datos personales.</>}</p>
      <span role="status">{pending ? "Buscando…" : ""}</span>
      {!pending && <span aria-hidden className="hidden shrink-0 lg:inline">Buscar · <kbd>Ctrl / ⌘ K</kbd></span>}
    </div>
    {error && <p id="search-error" role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
    {!!chips.length && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="pr-1 text-soft">{chips.length} {chips.length===1?"selección":"selecciones"}</span>
      {chips.map(([label,remove],index)=><Button type="button" key={index} size="sm" variant="secondary" className="max-w-full" onClick={remove} aria-label={"Quitar "+label}><span className="truncate">{label}</span><X aria-hidden/></Button>)}
      <Button type="button" variant="link" size="sm" onClick={()=>apply(NONE,"")}>Limpiar todo</Button>
    </div>}
  </fieldset>;
}

export function Filters({ children,...props }: Readonly<Props & {children: React.ReactNode}>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // A changed query starts a new result set. Keeping the previous record ID
  // here used to strand the user in "Expediente no disponible".
  function apply(next: Value, id = "") {
    const current = new URLSearchParams(window.location.search);
    const target = explorerHref(next,current,id,next.municipality!==props.value.municipality);
    const open = !!id && id !== props.id;
    const view = open ? "expedientes" : workspaceView(current);
    startTransition(() => router.push(workspaceHref(target,view,open?"expediente":""),{scroll:open}));
  }
  return <>
    <Toolbar key={toSearch(props.value)+"|"+props.id} {...props} apply={apply} pending={pending}/>
    <div aria-busy={pending} className={pending?"col-span-full opacity-60 motion-safe:transition-opacity":"col-span-full"}>{children}</div>
  </>;
}
