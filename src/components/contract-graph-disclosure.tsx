"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Network } from "lucide-react";
import type { ContractNetwork } from "@/lib/contract-network";
import { Button } from "./ui/button";

const InteractiveGraph = dynamic(() => import("./contract-graph").then(m => m.ContractGraph), {
  loading: () => <p className="py-3 text-sm text-soft" role="status">Cargando relaciones documentadas…</p>,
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
  return <Disclosure key={(props.network?.root ?? query?.get("id") ?? "") + ":" + direct} {...props} direct={direct}/>;
}

function Disclosure({ network, status, availableIds, direct }: Props & { direct: boolean }) {
  const [opened, setOpened] = useState(direct);
  return <details id="seguir-dinero" open={direct} className="group/network no-print scroll-mt-16 border-t py-2" onToggle={e => {
    if (e.currentTarget.open) setOpened(true);
  }}>
    <summary className="flex min-h-11 items-center gap-2 font-semibold text-primary">
      <Network aria-hidden className="size-4"/>Seguir el dinero
      <span className="hidden text-xs font-normal text-soft sm:inline">Entidades, contratos y proveedores</span>
      <ChevronDown aria-hidden className="ml-auto size-4 group-open/network:rotate-180"/>
    </summary>
    {opened && (network ? <InteractiveGraph key={network.root + network.asOf} network={network} availableIds={availableIds}/>
      : status === "error" ? <Retry/> :
        <p className="pb-3 text-soft">Sin relaciones documentadas para este expediente en el corte consultado. No implica que no existan.</p>)}
  </details>;
}
