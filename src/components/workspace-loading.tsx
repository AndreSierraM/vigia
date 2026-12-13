import { BookOpen, List, Map as MapIcon } from "lucide-react";

const views = {
  mapa: { icon: MapIcon, message: "Cargando el mapa de contratación" },
  expedientes: { icon: List, message: "Consultando expedientes" },
  metodo: { icon: BookOpen, message: "Cargando metodología y fuentes" },
};

type Props = { view: keyof typeof views; source?: string };

function MapPreview() {
  return <div aria-hidden>
    <div className="grid h-[clamp(360px,50svh,490px)] min-[800px]:grid-rows-1 max-[799px]:grid-rows-[1fr_auto] lg:h-[clamp(460px,59svh,810px)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,32%)]">
      <div className="grid place-items-center bg-muted [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:32px_32px]">
        <MapIcon className="size-16 rounded-full bg-muted p-3 text-primary/40" strokeWidth={0.8}/>
      </div>
      <div className="flex h-[54px] items-center gap-3 border-t px-3 min-[800px]:hidden">
        <div className="h-2.5 w-20 rounded-sm bg-border"/>
        <div className="h-2.5 w-24 rounded-sm bg-muted"/>
      </div>
      <div className="hidden space-y-4 border-l p-5 lg:block">
        <div className="h-5 w-1/3 rounded bg-border"/>
        <div className="h-7 w-3/5 rounded bg-border"/>
        <div className="h-3 w-2/3 rounded bg-muted"/>
        <div className="border-t pt-4"><div className="h-8 w-28 rounded bg-muted"/></div>
      </div>
    </div>
    <div className="flex h-[72px] items-center justify-between border-t px-3 lg:hidden">
      <div className="h-4 w-20 rounded bg-border"/>
      <div className="h-4 w-32 rounded bg-muted"/>
    </div>
  </div>;
}

function DocumentPreview({ records }: { records: boolean }) {
  return <div aria-hidden className={records ? "divide-y" : "max-w-3xl"}>
    {Array.from({ length: records ? 5 : 3 }, (_, i) =>
      <div key={i} className={records
        ? "grid grid-cols-[1fr_auto] items-center gap-3 py-5 md:grid-cols-[7rem_2fr_1fr_10rem_9rem] md:gap-5"
        : "space-y-3 py-5"}>
        <div className="h-3 w-20 rounded bg-border"/>
        <div className={records ? "col-span-full space-y-2 md:col-span-1" : "space-y-2"}>
          <div className="h-3 rounded bg-muted"/>
          <div className={i % 2 ? "h-3 w-3/5 rounded bg-muted" : "h-3 w-4/5 rounded bg-muted"}/>
        </div>
        {records && <>
          <div className="hidden h-3 w-3/4 rounded bg-muted md:block"/>
          <div className="col-start-2 row-start-1 h-3 w-24 justify-self-end rounded bg-border md:col-start-4"/>
          <div className="hidden h-3 w-24 justify-self-end rounded bg-muted md:block"/>
        </>}
      </div>)}
  </div>;
}

// Server-rendered Suspense fallback. Only the status is announced, never
// placeholder records, and no map data or client bundle is needed.
export function WorkspaceLoading({ view, source }: Props) {
  const { icon: Icon, message } = views[view];
  const map = view === "mapa";
  return <div role="status" data-loading-view={view} className={map
    ? "mt-2 overflow-hidden rounded-md border bg-card"
    : "mt-2 border-t border-ink"}>
    <p className="flex min-h-[53px] items-center gap-2 border-b px-3 py-2 text-sm text-soft">
      <Icon aria-hidden className="size-4 shrink-0"/>
      {message}{source && view !== "metodo" ? " · " + source : ""}…
    </p>
    <div className="workspace-placeholder">
      {map ? <MapPreview/> : <DocumentPreview records={view === "expedientes"}/>}
    </div>
  </div>;
}
