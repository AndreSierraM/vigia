import { resolveMunicipality } from "./canonical";
import { coordinateWith, type Activity, type Coverage } from "./coordination-core";

export type { Activity, Coverage } from "./coordination-core";

// National adapter: keep DIVIPOLA dictionaries out of the local demo's browser bundle.
export function coordinate(candidate: Activity, activities: Activity[], coverage: Coverage,
    target?: {required: number; source: string}) {
  return coordinateWith(code => resolveMunicipality({code}) !== null, candidate, activities, coverage, target);
}
