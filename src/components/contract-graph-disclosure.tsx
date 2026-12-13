"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Network } from "lucide-react";
import type { ContractNetwork } from "@/lib/contract-network";
import { Button } from "./ui/button";

const InteractiveGraph = dynamic(() => import("./contract-graph").then(m => m.ContractGraph), {
  loading: () => <div role="status" className="space-y-3 py-3 text-sm text-soft">
    Cargando relaciones documentadas…
    <div aria-hidden className="grid gap-4 motion-safe:animate-pulse sm:grid-cols-3">
      {[0, 1, 2].map(i => <div key={i} className="h-20 rounded-md bg-muted"/>)}
    </div>
  </div>,
});

type Props = {
  network: ContractNetwork | null;
  status?: "error" | "empty";
  availableIds?: string[];
};

function Retry() {
  const router = useRouter();
  return <div className="flex flex-wrap items-center gap-2 py-3">
    <span role="alert">No se pudo consultar la red de este expediente.</span>
    <Button type="button" variant="outline" onClick={() => router.refresh()}>Reintentar</Button>
  </div>;
}

export function ContractGraphDisclosure(props: Props) {
  const query = useSearchParams();
  const flags = query?.getAll("red");
  const direct = flags?.length === 1 && flags[0] === "1";
  return <Disclosure key={(props.network?.root ?? query?.get("id") ?? "")} {...props} direct={direct}/>;
}

function Disclosure({ network, status, availableIds, direct }: Props & { direct: boolean }) {
  const [opened, setOpened] = useState(direct);
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // Streaming may insert the target after the browser's native anchor pass.
    // Never schedule a late scroll after the user moves on to another section.
    if (!direct || window.location.hash !== "#seguir-dinero") return;
    const frame = requestAnimationFrame(() => {
      if (window.location.hash !== "#seguir-dinero" || !root.current?.open) return;
      const top = root.current.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * .5) {
        root.current.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
    const cancel = () => cancelAnimationFrame(frame);
    window.addEventListener("wheel", cancel, {once:true, passive:true});
    window.addEventListener("touchmove", cancel, {once:true, passive:true});
    return () => {
      cancel();
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchmove", cancel);
    };
  }, [direct]);
  return <details id="seguir-dinero" ref={root} open={direct} className="group/network no-print scroll-mt-16 border-t py-2" onToggle={e => {
    const open = e.currentTarget.open;
    if (open) setOpened(true);
    if (open === direct) return;
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set("red","1");
      url.hash = "seguir-dinero";
    } else {
      url.searchParams.delete("red");
      if (url.hash === "#seguir-dinero") url.hash = "expediente";
    }
    window.history.replaceState(null, "", url);
  }}>
    <summary className="flex min-h-14 items-center gap-2 font-semibold text-primary">
      <Network aria-hidden className="size-4"/>Seguir el dinero
      <span className="hidden text-xs font-normal text-soft sm:inline">Entidades, contratos y proveedores</span>
      <ChevronDown aria-hidden className="ml-auto size-4 motion-safe:transition-transform group-open/network:rotate-180"/>
    </summary>
    {opened && (network ? <InteractiveGraph key={network.root + network.asOf} network={network} availableIds={availableIds}/>
      : status === "error" ? <Retry/> :
        <p className="pb-3 text-soft">Sin relaciones documentadas para este expediente en el corte consultado. No implica que no existan.</p>)}
  </details>;
}
