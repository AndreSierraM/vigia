"use client";

import Link, { useLinkStatus } from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, Files, LoaderCircle, Map, Network, type LucideIcon } from "lucide-react";
import { explorerHref, workspaceHref, type WorkspaceView } from "@/lib/explorer";
import { parseFilters } from "@/lib/filters";
import { FEATURED_CONTRACT_ID } from "@/lib/supplier";

type Props = {
  active: WorkspaceView;
  hrefs: Record<WorkspaceView, string>;
  publicSearch?: boolean;
  id?: string;
};

type Section = {
  label: string;
  detail?: string;
  icon: LucideIcon;
  current: boolean;
  href: string;
};

function NavLabel({ section }: { section: Section }) {
  const { pending } = useLinkStatus();
  const Icon = pending ? LoaderCircle : section.icon;
  return <>
    <Icon aria-hidden strokeWidth={1.75} className={"size-[18px] shrink-0 " + (pending ? "motion-safe:animate-spin" : "")}/>
    <span>{section.label}
      {section.detail && <span className="hidden text-xs font-normal lg:block">{section.detail}</span>}
    </span>
    <span className="sr-only" role="status">{pending ? "Cargando " + section.label : ""}</span>
  </>;
}

export function WorkspaceNav({ active, hrefs, publicSearch, id }: Props) {
  const params = useSearchParams();
  // The server validates the search. Only the camera can change without a server render.
  const validated = new URL(hrefs.expedientes, "https://local.invalid").searchParams;
  const live = new URLSearchParams(params ?? validated);
  const filters = parseFilters(validated);
  const base = explorerHref(filters, live);
  const graph = Boolean(publicSearch && id && live.getAll("red").length === 1 && live.get("red") === "1");
  const sections: Section[] = [
    { label: "Mapa", icon: Map, current: active === "mapa", href: workspaceHref(base, "mapa", "workspace") },
    { label: "Expedientes", icon: Files, current: active === "expedientes" && !graph,
      href: workspaceHref(base, "expedientes", "workspace") },
  ];

  if (publicSearch) {
    // Quibdó is a specific documented case, not a graph of arbitrary search results.
    const path = explorerHref(id ? filters : parseFilters(new URLSearchParams("emergencia=1")),
      live, id || FEATURED_CONTRACT_ID);
    sections.push({
      label: "Red", detail: id ? "Del expediente" : "Caso Quibdó",
      icon: Network, current: graph, href: workspaceHref(path + "&red=1", "expedientes", "seguir-dinero"),
    });
  }
  sections.push({ label: "Método", icon: BookOpen, current: active === "metodo",
    href: workspaceHref(base, "metodo", "workspace") });

  return <nav aria-label="Navegación principal"
    className="sticky top-0 z-20 min-w-0 self-start bg-background lg:top-4 lg:pt-5 print:hidden">
    <ul className="flex items-stretch justify-between border-b lg:flex-col lg:gap-1 lg:border-b-0">
      {sections.map(section =>
        <li key={section.label} className="grow">
          <Link href={section.href} prefetch={false} aria-current={section.current ? "page" : undefined}
            aria-label={section.detail ? section.label + " · " + section.detail : undefined}
            className={"relative -mb-px flex min-h-14 flex-col items-center justify-center gap-1 border-b-2 px-1 py-1.5 text-xs hover:no-underline! focus-visible:z-10 motion-safe:transition-colors sm:flex-row sm:gap-2 sm:text-sm lg:mb-0 lg:min-h-11 lg:justify-start lg:gap-3 lg:rounded-r-md lg:border-b-0 lg:border-l-2 lg:px-3 lg:py-2 " +
              (section.current ? "border-primary bg-accent font-semibold text-primary"
                : "border-transparent font-medium text-soft hover:bg-muted hover:text-ink")}>
            <NavLabel section={section}/>
          </Link>
        </li>
      )}
    </ul>
  </nav>;
}
