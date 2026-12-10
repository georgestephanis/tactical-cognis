/**
 * Roster-gated leader attachment tests (`resolveRosterGatedRole`).
 *
 * Placeholder names only — no Games Workshop content (see CLAUDE.md).
 */
import { resolveRosterGatedRole } from '../src/utils/attachments';
import type { LeadCondition } from '../src/types/data';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`  ✅ ${msg}`);
}

// A captain who leads the guard squad unless the lord is present, in which
// case he joins it as support instead.
const conditions: LeadCondition[] = [
  { targets: ['testguard'], bodyguardType: 'support', requiresInRoster: ['testlord'], excludedIfInRoster: [] },
  { targets: ['testguard'], bodyguardType: 'leader', requiresInRoster: [], excludedIfInRoster: ['testlord'] },
];

console.log('Roster-gated attachments');
assert(resolveRosterGatedRole(conditions, 'testguard', new Set(['testcaptain', 'testguard'])) === 'leader',
  'leads when the gating datasheet is absent');
assert(resolveRosterGatedRole(conditions, 'testguard', new Set(['testcaptain', 'testguard', 'testlord'])) === 'support',
  'becomes support when the gating datasheet is present');
assert(resolveRosterGatedRole(conditions, 'othersquad', new Set(['testlord'])) === undefined,
  'ungated squads fall back to normal rules');
assert(resolveRosterGatedRole(undefined, 'testguard', new Set()) === undefined,
  'units without conditions fall back to normal rules');
assert(resolveRosterGatedRole([conditions[0]], 'testguard', new Set(['testguard'])) === null,
  'blocked when no gate holds');

console.log('\nAll Attachment Tests Completed Successfully! 🎉');
