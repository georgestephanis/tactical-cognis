/**
 * Pure helpers for laying out a roster on printed output.
 *
 * Kept out of the component file so the ordering rules can be unit-tested
 * without pulling React in, and so `react-refresh` isn't tripped by a
 * non-component export.
 */
import type {
  RosterUnit,
  MergedDetachment,
  PrintableDetachmentRule,
  DispositionMatchup,
  DeploymentFrequency
} from '../types/data';
import type { MergedFaction } from './dataMapper';

/** A row in the printable roster: a unit plus its indentation and role. */
export interface PrintableUnitWrapper {
  unit: RosterUnit;
  indent: boolean;
  roleLabel?: string;
  count: number;
  pointsRange: string;
}

/** One roster entry (single unit, or a collapsed group of identical units). */
export interface AttachableEntry {
  id: string;
  unit: RosterUnit;
  count: number;
  pointsRange: string;
}

/**
 * Orders roster entries for printing, nesting attachments under the squad they
 * are attached to.
 *
 * The **bodyguard squad is the top-level row**, with its attached Leader and
 * Support characters indented beneath it. The squad is the thing that physically
 * exists on the table and the thing attachments attach *to*, so it reads as the
 * parent — and, unlike leader-first ordering, it stays correct when a squad has
 * a Support character but no Leader (which previously left the squad indented
 * beneath nothing).
 *
 * Entries with no attachment relationship follow as independent rows.
 */
export function groupAttachedEntries(
  entries: AttachableEntry[],
  factionData: MergedFaction | null
): PrintableUnitWrapper[] {
  const result: PrintableUnitWrapper[] = [];
  const handled = new Set<string>();

  const isSupport = (entry: AttachableEntry) => {
    const cat = factionData?.units.find(u => u.slug === entry.unit.unitSlug)
      || factionData?.alliedUnits?.find(u => u.slug === entry.unit.unitSlug);
    return cat?.appDatasheet?.rules?.some(r => r.name.toLowerCase() === 'support') || false;
  };

  entries.filter(e => !e.unit.isCharacter).forEach(squad => {
    const attached = entries.filter(e => e.unit.attachedToId === squad.id);
    if (attached.length === 0) return;

    result.push({
      unit: squad.unit,
      indent: false,
      roleLabel: 'Bodyguard Squad',
      count: squad.count,
      pointsRange: squad.pointsRange
    });
    handled.add(squad.id);

    // Leaders before Support characters, both nested under the squad.
    const nested: [AttachableEntry, string][] = [
      ...attached.filter(e => !isSupport(e)).map(e => [e, 'Attached Leader'] as [AttachableEntry, string]),
      ...attached.filter(e => isSupport(e)).map(e => [e, 'Support Character'] as [AttachableEntry, string])
    ];
    nested.forEach(([entry, roleLabel]) => {
      result.push({
        unit: entry.unit,
        indent: true,
        roleLabel,
        count: entry.count,
        pointsRange: entry.pointsRange
      });
      handled.add(entry.id);
    });
  });

  entries.forEach(entry => {
    if (handled.has(entry.id)) return;
    result.push({
      unit: entry.unit,
      indent: false,
      roleLabel: entry.unit.isCharacter ? 'Independent Character' : 'Independent Squad',
      count: entry.count,
      pointsRange: entry.pointsRange
    });
    handled.add(entry.id);
  });

  return result;
}

/** Detachment-rule components that are flavor, not rules text — left off the print export. */
const NON_RULE_COMPONENTS = new Set(['loreAccordion', 'image']);

/**
 * Flattens the detachment rules granted by every selected detachment into one
 * printable list, tagged with the parent detachment's name. Flavor components
 * (lore accordions, images) are dropped.
 */

export function getPrintableDetachmentRules(
  detachments: MergedDetachment[]
): PrintableDetachmentRule[] {
  return detachments.flatMap(det =>
    (det.rules || []).filter(rule => !NON_RULE_COMPONENTS.has(rule.componentType ?? '')).map(rule => ({
      ...rule,
      detachmentName: det.name
    }))
  );
}

export interface DeploymentAnalysis {
  frequencies: DeploymentFrequency[];
  neverEncountered: string[];
  totalPresets: number;
}

/**
 * Computes the deployment frequency distribution for a disposition's matchups,
 * identifying which map layouts are most likely to appear vs never encountered.
 */
export function calculateDeploymentFrequencies(
  matchups: DispositionMatchup[],
  allDeployments: string[]
): DeploymentAnalysis {
  const allPresets = matchups.flatMap(m =>
    m.presets.map(p => ({
      ...p,
      oppositionName: m.oppositionDispositionName
    }))
  );

  const totalPresets = allPresets.length;
  if (totalPresets === 0) {
    return { frequencies: [], neverEncountered: [...allDeployments].sort(), totalPresets: 0 };
  }

  const countMap = new Map<string, { count: number; matchups: Set<string> }>();
  allDeployments.forEach(dep => countMap.set(dep, { count: 0, matchups: new Set<string>() }));

  allPresets.forEach(preset => {
    if (!countMap.has(preset.deploymentName)) {
      countMap.set(preset.deploymentName, { count: 0, matchups: new Set<string>() });
    }
    const entry = countMap.get(preset.deploymentName)!;
    entry.count += 1;
    entry.matchups.add(preset.oppositionName);
  });

  const frequencies: DeploymentFrequency[] = [];
  const neverEncountered: string[] = [];

  Array.from(countMap.entries()).forEach(([depName, data]) => {
    if (data.count === 0) {
      neverEncountered.push(depName);
    } else {
      frequencies.push({
        deploymentName: depName,
        count: data.count,
        totalPresets,
        percentage: Math.round((data.count / totalPresets) * 100),
        matchups: Array.from(data.matchups).sort()
      });
    }
  });

  frequencies.sort((a, b) => b.count - a.count || a.deploymentName.localeCompare(b.deploymentName));
  neverEncountered.sort();

  return { frequencies, neverEncountered, totalPresets };
}

/**
 * Visual badge metadata for deployment occurrence rates in print / slate views.
 */
export function getDeploymentLikelihoodBadge(percentage: number): {
  label: string;
  color: string;
  textColor: string;
} {
  if (percentage >= 25) {
    return { label: 'Most Likely', color: '#dcfce7', textColor: '#15803d' };
  }
  if (percentage >= 15) {
    return { label: 'Likely', color: '#e0f2fe', textColor: '#0369a1' };
  }
  if (percentage > 0) {
    return { label: 'Rare', color: '#fef3c7', textColor: '#b45309' };
  }
  return { label: 'Never', color: '#f3f4f6', textColor: '#4b5563' };
}

