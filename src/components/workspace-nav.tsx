"use client";

import Link, { useLinkStatus } from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, List, LoaderCircle, Map } from "lucide-react";
import { explorerHref, workspaceHref, type WorkspaceView } from "@/lib/explorer";
import { parseFilters } from "@/lib/filters";

const sections = [
  { key: "mapa", label: "Mapa", icon: Map },
  { key: "expedientes", label: "Expedientes", icon: List },
  { key: "metodo", label: "Método", icon: BookOpen },
] as const;

type Section = (typeof sections)[number];

// A pan can change the URL without refreshing the server component. Replace
// the entire old camera (including cleared fields), never the validated query.
function viewHref(href: string, view: WorkspaceView, live: URLSearchParams | null) {
  const target = new URL(href, "https://local.invalid").searchParams;
  return workspaceHref(explorerHref(parseFilters(target), live ?? target), view);
}

function NavLabel({ section }: { section: Section }) {
  const { pending } = useLinkStatus();
  const Icon = pending ? LoaderCircle : section.icon;
  return <>
    <Icon aria-hidden strokeWidth={1.8} className={"size-4 shrink-0 max-[340px]:hidden lg:size-[18px]" +
      (pending ? " motion-safe:animate-spin" : "")}/>
    {section.label}
    <span className="sr-only" role="status">{pending ? "Cargando " + section.label : ""}</span>
  </>;
}

export function WorkspaceNav({ active, hrefs }: { active: WorkspaceView; hrefs: Record<WorkspaceView, string> }) {
  const params = useSearchParams();
  const live = params ? new URLSearchParams(params) : null;

  return <nav aria-label="Navegación principal"
    className="sticky top-0 z-20 min-w-0 self-start bg-background lg:top-4 lg:pt-5 print:hidden">
    <p className="eyebrow mb-3 hidden lg:block">Observatorio</p>
    <ul className="grid grid-cols-[1fr_1.4fr_1fr] border-b lg:grid-cols-1 lg:border-b-0 lg:border-l">
      {sections.map(section => {
        const current = active === section.key;
        return <li key={section.key}>
          <Link href={viewHref(hrefs[section.key], section.key, live)} prefetch={false}
            aria-current={current ? "page" : undefined}
            className={"-mb-px flex min-h-12 items-center justify-center gap-1.5 border-b-[3px] pt-[3px] text-[13px] hover:no-underline! focus-visible:z-10 focus-visible:relative lg:mb-0 lg:-ml-px lg:justify-start lg:gap-3 lg:border-b-0 lg:border-l-[3px] lg:pt-0 lg:pl-3.5 lg:text-sm " +
              (current ? "border-primary bg-accent font-semibold text-primary"
                : "border-transparent font-medium text-soft hover:bg-muted hover:text-ink")}>
            <NavLabel section={section}/>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
