export const MOBILE_HOME_SECTION_IDS = ["day", "notes", "glance", "upcoming"] as const;
export type MobileHomeSectionId = (typeof MOBILE_HOME_SECTION_IDS)[number];

export const MOBILE_HOME_SECTION_LABELS: Record<MobileHomeSectionId, string> = {
  day: "Daily activity",
  notes: "Notes",
  glance: "At a glance",
  upcoming: "Upcoming expenses",
};

export const MOBILE_INSIGHTS_SECTION_IDS = ["accounts", "income", "spending", "affordability"] as const;
export type MobileInsightsSectionId = (typeof MOBILE_INSIGHTS_SECTION_IDS)[number];

export const MOBILE_INSIGHTS_SECTION_LABELS: Record<MobileInsightsSectionId, string> = {
  accounts: "Accounts",
  income: "Income",
  spending: "Spending",
  affordability: "Affordability",
};

export function moveItemInOrder<T>(order: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= order.length || toIndex >= order.length) {
    return [...order];
  }
  const next = [...order];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

/** Merge saved order with defaults; omit ids not in `allowed`. */
export function normalizeMobileSectionOrder<T extends string>(
  saved: readonly string[] | undefined,
  allIds: readonly T[],
  allowed?: readonly T[],
): T[] {
  const allowedSet = new Set(allowed ?? allIds);
  const canonical = allIds.filter((id) => allowedSet.has(id));
  const result: T[] = [];
  const seen = new Set<string>();

  if (saved) {
    for (const id of saved) {
      if (allowedSet.has(id as T) && !seen.has(id)) {
        result.push(id as T);
        seen.add(id);
      }
    }
  }
  for (const id of canonical) {
    if (!seen.has(id)) {
      result.push(id);
      seen.add(id);
    }
  }
  return result;
}

export function mobileHomeSectionOrder(profile: { mobileHomeSectionOrder?: string[] }): MobileHomeSectionId[] {
  return normalizeMobileSectionOrder(profile.mobileHomeSectionOrder, MOBILE_HOME_SECTION_IDS);
}

export function mobileInsightsSectionOrder(
  profile: { mobileInsightsSectionOrder?: string[] },
  options?: { includeAccounts?: boolean },
): MobileInsightsSectionId[] {
  const includeAccounts = options?.includeAccounts !== false;
  const allowed = MOBILE_INSIGHTS_SECTION_IDS.filter((id) => includeAccounts || id !== "accounts");
  return normalizeMobileSectionOrder(profile.mobileInsightsSectionOrder, MOBILE_INSIGHTS_SECTION_IDS, allowed);
}