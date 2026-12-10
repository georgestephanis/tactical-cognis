import type { LeadCondition } from '../types/data';

/**
 * Resolves a roster-gated leader attachment (`datasheet_bodyguard_group_required_roster_datasheet`
 * / `_excluded_roster_datasheet`). Some characters join a squad in a different role — or not at
 * all — depending on what else is in the army (e.g. a leader who becomes a support character when
 * a specific other leader is also in the roster).
 *
 * All names must be pre-normalized (`normalizeName`). Returns:
 * - `undefined` — no roster-gated group covers this squad; fall back to the ungated rules.
 * - `'leader'` / `'support'` — the role the first group whose gate holds grants.
 * - `null` — gated groups cover this squad but none of their gates hold, so it can't attach.
 */
export function resolveRosterGatedRole(
  conditions: LeadCondition[] | undefined,
  bodyguardName: string,
  rosterNames: Set<string>
): string | null | undefined {
  const relevant = (conditions || []).filter(c => c.targets.includes(bodyguardName));
  if (relevant.length === 0) return undefined;
  const active = relevant.find(c =>
    c.requiresInRoster.every(n => rosterNames.has(n)) &&
    !c.excludedIfInRoster.some(n => rosterNames.has(n))
  );
  return active ? active.bodyguardType : null;
}
