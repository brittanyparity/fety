const PLANNER_ID_KEY = "fety-planner-id-v1";

function randomPlannerId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `fp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Stable anonymous id for this browser install (used before optional account linking). */
export function getOrCreatePlannerId(): string {
  try {
    const existing = localStorage.getItem(PLANNER_ID_KEY);
    if (existing?.trim()) return existing.trim();
    const next = randomPlannerId();
    localStorage.setItem(PLANNER_ID_KEY, next);
    return next;
  } catch {
    return randomPlannerId();
  }
}