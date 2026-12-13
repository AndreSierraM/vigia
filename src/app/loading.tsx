import { WorkspaceLoading } from "@/components/workspace-loading";

export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-8">
      <div aria-hidden className="mb-7 flex items-center gap-2 border-b pb-4 font-serif text-3xl font-semibold tracking-tight">
        <span className="text-primary">Vigía</span>
      </div>
      <WorkspaceLoading view="mapa" />
    </main>
  );
}
