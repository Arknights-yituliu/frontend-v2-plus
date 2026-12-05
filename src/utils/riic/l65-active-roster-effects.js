import {
  RIIC_ACTIVE_ROSTER_RUNTIME_RULES,
  RIIC_ACTIVE_ROSTER_SELECTION_PRIORITY_RULES,
  getRiicActiveRosterMatchingOperatorIds,
  riicActiveRosterScopeMatches,
} from "./riic-active-roster-rule-data.js";
import { getRiicOperatorName as getOperatorName } from "./riic-operator-identity.js";
import {
  getRiicSameShiftBindingBonusBreakdown,
} from "./l51-control-effects.js";
import {
  getRiicFiammettaTeamStateIndexes,
} from "./l65-fiammetta-recovery.js";
import {
  recalculateRiicRoomTeamCandidateForActiveControlBindings,
} from "./l62-team-calculation.js";

function toFiniteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toNonNegativeInteger(value, fallback = 0) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : fallback;
}

function normalizeOperatorId(value) {
  return String(value || "").trim();
}

function getRosterById(ownedOperators) {
  return new Map(
    (ownedOperators || []).flatMap((operator) => {
      const charId = normalizeOperatorId(operator?.charId);
      return charId
        ? [
            [
              charId,
              {
                charId,
                elite: toNonNegativeInteger(operator?.elite),
              },
            ],
          ]
        : [];
    }),
  );
}

function getCandidateScope(candidate) {
  const scope = candidate?.candidateScope || candidate?.scope || {};
  return {
    roomType: String(scope?.roomType || "").trim(),
    product: String(scope?.product || "").trim(),
  };
}

function getActiveRosterScopeKey(scope) {
  const roomType = normalizeOperatorId(scope?.roomType);
  if (!roomType) {
    return "";
  }
  return `${roomType}:${normalizeOperatorId(scope?.product) || "all"}`;
}

function getScopedActiveOperatorIds(activeOperatorIdsByScope, scope) {
  const key = getActiveRosterScopeKey(scope);
  if (!key) {
    return [];
  }
  const entries =
    activeOperatorIdsByScope instanceof Map
      ? [...activeOperatorIdsByScope.entries()]
      : Object.entries(activeOperatorIdsByScope || {});
  const roomType = normalizeOperatorId(scope?.roomType);
  const product = normalizeOperatorId(scope?.product) || "all";
  const exactEntry = entries.find(([scopeKey]) => scopeKey === key);
  if (exactEntry) {
    return Array.isArray(exactEntry[1]) ? exactEntry[1] : [];
  }
  const scopedEntries = entries.filter(([scopeKey]) =>
    product === "all"
      ? scopeKey.startsWith(`${roomType}:`)
      : scopeKey === key || scopeKey === `${roomType}:all`,
  );
  return [
    ...new Set(
      scopedEntries.flatMap(([, ids]) => (Array.isArray(ids) ? ids : [])),
    ),
  ];
}

/**
 * L65 runtime selection priority for a candidate considered after earlier
 * selections in the same automatic-scheduling branch.
 */
export function getRiicActiveRosterCandidatePriority({
  candidate,
  activeOperatorIds = [],
  activeOperatorIdsByScope = null,
} = {}) {
  const activeIds = new Set(
    Array.from(activeOperatorIds || []).map(normalizeOperatorId).filter(Boolean),
  );
  const candidateOperatorIds = [
    ...new Set(
      (candidate?.operatorIds || []).map(normalizeOperatorId).filter(Boolean),
    ),
  ];
  const applications = [];
  let roomPriority = 0;

  for (const rule of RIIC_ACTIVE_ROSTER_SELECTION_PRIORITY_RULES) {
    if (!activeIds.has(rule.triggerOperatorId)) {
      continue;
    }

    const matchingOperatorIds = candidateOperatorIds.filter((operatorId) =>
      rule.taggedOperatorIds.has(operatorId),
    );
    if (matchingOperatorIds.length === 0) {
      continue;
    }

    const matchingRuntimeRules = RIIC_ACTIVE_ROSTER_RUNTIME_RULES.filter(
      (runtimeRule) =>
        runtimeRule.ownerId === rule.triggerOperatorId &&
        runtimeRule.tag === rule.tag,
    );
    if (
      activeOperatorIdsByScope &&
      matchingRuntimeRules.length &&
      !matchingRuntimeRules.some((runtimeRule) =>
        getScopedActiveOperatorIds(activeOperatorIdsByScope, runtimeRule)
          .includes(rule.triggerOperatorId),
      )
    ) {
      continue;
    }
    const maximumOperatorCount = matchingRuntimeRules.length
      ? Math.min(
          ...matchingRuntimeRules.map(
            (runtimeRule) => runtimeRule.maximumOperatorCount,
          ),
        )
      : Number.POSITIVE_INFINITY;
    const activeTaggedOperatorCount = new Set(
      [...activeIds].filter((operatorId) =>
        rule.taggedOperatorIds.has(operatorId),
      ),
    ).size;
    const availableOperatorCount = Math.max(
      0,
      maximumOperatorCount - activeTaggedOperatorCount,
    );
    const prioritizedOperatorIds = matchingOperatorIds
      .filter((operatorId) => !activeIds.has(operatorId))
      .slice(0, availableOperatorCount);
    const priority =
      prioritizedOperatorIds.length * rule.roomPriorityPerOperator;
    if (priority <= 0) {
      continue;
    }
    roomPriority += priority;
    applications.push({
      ruleId: rule.id,
      triggerOperatorId: rule.triggerOperatorId,
      triggerName: rule.triggerName,
      tag: rule.tag,
      matchingOperatorIds: prioritizedOperatorIds,
      matchingOperatorNames: prioritizedOperatorIds.map(getOperatorName),
      roomPriority: priority,
    });
  }

  const candidateScope = getCandidateScope(candidate);
  for (const rule of RIIC_ACTIVE_ROSTER_RUNTIME_RULES) {
    if (
      !rule.sourceScope ||
      !candidateOperatorIds.includes(rule.ownerId) ||
      !riicActiveRosterScopeMatches(
        { roomType: rule.roomType, product: rule.product },
        candidateScope,
      )
    ) {
      continue;
    }

    const matchingOperatorIds = [
      ...new Set(
        getScopedActiveOperatorIds(activeOperatorIdsByScope, rule.sourceScope)
          .map(normalizeOperatorId)
          .filter((operatorId) => rule.taggedOperatorIds.has(operatorId)),
      ),
    ].sort((left, right) => left.localeCompare(right, "en"));
    const matchingOperatorCount = Math.min(
      matchingOperatorIds.length,
      rule.maximumOperatorCount,
    );
    if (matchingOperatorCount <= 0) {
      continue;
    }

    const priority = matchingOperatorCount * rule.percentPerOperator;
    roomPriority += priority;
    applications.push({
      ruleId: rule.id,
      triggerOperatorId: "",
      triggerName: "",
      tag: rule.tag,
      matchingOperatorIds,
      matchingOperatorNames: matchingOperatorIds.map(getOperatorName),
      roomPriority: priority,
      metric: rule.metric,
      sourceScope: rule.sourceScope,
    });
  }

  return {
    roomPriority,
    applications,
  };
}

function getActiveRosterHangerRules(application) {
  return RIIC_ACTIVE_ROSTER_RUNTIME_RULES.filter(
    (rule) =>
      rule.id === application?.ruleId ||
      (rule.ownerId === application?.triggerOperatorId &&
        rule.tag === application?.tag),
  );
}

function getActiveRosterHangerRuleCount(
  rule,
  activeOperatorIds,
  activeOperatorIdsByScope,
) {
  const activeIds = rule.sourceScope && activeOperatorIdsByScope
    ? getScopedActiveOperatorIds(activeOperatorIdsByScope, rule.sourceScope)
    : [...(activeOperatorIds || [])];
  return new Set(
    activeIds
      .map(normalizeOperatorId)
      .filter((operatorId) => rule.taggedOperatorIds.has(operatorId)),
  ).size;
}

function hasActiveRosterHangerHeadroom(
  application,
  candidateOperatorId,
  activeOperatorIds,
  activeOperatorIdsByScope,
) {
  const matchingRules = getActiveRosterHangerRules(application);
  if (matchingRules.length === 0) {
    return true;
  }

  return matchingRules.some(
    (rule) =>
      !rule.taggedOperatorIds.has(candidateOperatorId) ||
      getActiveRosterHangerRuleCount(
        rule,
        activeOperatorIds,
        activeOperatorIdsByScope,
      ) < rule.maximumOperatorCount,
  );
}

export function buildRiicActiveOperatorIdsByStateIndex(segments = []) {
  return Object.fromEntries(
    (segments || []).map((segment, index) => {
      const segmentIndex = Number(segment?.index);
      const stateIndex =
        Number.isInteger(segmentIndex) && segmentIndex >= 0
          ? segmentIndex
          : index;
      return [
        stateIndex,
        [
          ...new Set(
            (segment?.operatorIds || [])
              .map(normalizeOperatorId)
              .filter(Boolean),
          ),
        ],
      ];
    }),
  );
}

export function getRiicActiveOperatorIdsForStateIndexes({
  selectedEntries = [],
  stateIndexes = [],
  baseActiveOperatorIds = [],
  baseActiveOperatorIdsByStateIndex = {},
} = {}) {
  const targetStateIndexes = [
    ...new Set(
      (stateIndexes || [])
        .map(Number)
        .filter((index) => Number.isInteger(index) && index >= 0),
    ),
  ];
  const result = new Set(
    Array.from(baseActiveOperatorIds || [])
      .map(normalizeOperatorId)
      .filter(Boolean),
  );
  const getBaseIds = (stateIndex) =>
    baseActiveOperatorIdsByStateIndex instanceof Map
      ? baseActiveOperatorIdsByStateIndex.get(stateIndex) || []
      : baseActiveOperatorIdsByStateIndex?.[stateIndex] || [];

  if (targetStateIndexes.length === 0) {
    for (const stateIds of
      baseActiveOperatorIdsByStateIndex instanceof Map
        ? baseActiveOperatorIdsByStateIndex.values()
        : Object.values(baseActiveOperatorIdsByStateIndex || {})) {
      for (const operatorId of stateIds || []) {
        const normalizedId = normalizeOperatorId(operatorId);
        if (normalizedId) {
          result.add(normalizedId);
        }
      }
    }
    for (const entry of selectedEntries || []) {
      for (const operatorId of
        entry.operatorIds || entry.candidate?.operatorIds || []) {
        const normalizedId = normalizeOperatorId(operatorId);
        if (normalizedId) {
          result.add(normalizedId);
        }
      }
    }
    return [...result];
  }

  // A cross-room owner must be on duty throughout the target team's active
  // window before the team is scored as benefiting from that owner.
  const activeIdsByState = targetStateIndexes.map(
    (stateIndex) =>
      new Set(
        [
          ...result,
          ...getBaseIds(stateIndex),
        ]
          .map(normalizeOperatorId)
          .filter(Boolean),
      ),
  );
  for (const entry of selectedEntries || []) {
    const entryStateIndexes = Array.isArray(entry.stateIndexes)
      ? entry.stateIndexes
      : getRiicFiammettaTeamStateIndexes(entry.cohort, entry.teamIndex);
    if (
      entryStateIndexes.length === 0 ||
      !targetStateIndexes.every((stateIndex) =>
        entryStateIndexes.includes(stateIndex),
      )
    ) {
      continue;
    }
    for (const operatorId of
      entry.operatorIds || entry.candidate?.operatorIds || []) {
      const normalizedId = normalizeOperatorId(operatorId);
      if (normalizedId) {
        for (const activeIds of activeIdsByState) {
          activeIds.add(normalizedId);
        }
      }
    }
  }

  const firstStateIds = activeIdsByState[0] || new Set();
  for (const operatorId of firstStateIds) {
    if (activeIdsByState.every((activeIds) => activeIds.has(operatorId))) {
      result.add(operatorId);
    }
  }
  return [...result];
}

/**
 * Builds the on-duty operator set for each fallback selection key
 * (groupId:cohort:teamIndex). Rules that depend on who is actually stationed must only
 * count operators that share a shift with the slot being filled, otherwise a
 * hanger would be parked in shifts where its owner is off duty.
 */
export function buildRiicActiveOperatorIdsBySelectionKey({
  selectedEntries = [],
  baseActiveOperatorIds = [],
  baseActiveOperatorIdsByStateIndex = {},
} = {}) {
  const entries = (selectedEntries || []).flatMap((entry) => {
    const selectionKey = normalizeOperatorId(entry?.selectionKey);
    if (!selectionKey) {
      return [];
    }

    return [
      {
        groupId: normalizeOperatorId(entry?.groupId),
        selectionKey,
        operatorIds: [
          ...new Set(
            (entry?.candidate?.operatorIds || [])
              .map(normalizeOperatorId)
              .filter(Boolean),
          ),
        ],
        stateIndexes: Array.isArray(entry?.activeStateIndexes)
          ? [
              ...new Set(
                entry.activeStateIndexes
                  .map(Number)
                  .filter((index) => Number.isInteger(index) && index >= 0),
              ),
            ]
          : getRiicFiammettaTeamStateIndexes(
              entry?.cohort,
              entry?.teamIndex,
            ),
      },
    ];
  });

  return Object.fromEntries(
    entries.map((entry) => [
      entry.groupId
        ? `${entry.groupId}:${entry.selectionKey}`
        : entry.selectionKey,
      getRiicActiveOperatorIdsForStateIndexes({
        selectedEntries: entries,
        stateIndexes: entry.stateIndexes,
        baseActiveOperatorIds,
        baseActiveOperatorIdsByStateIndex,
      }),
    ]),
  );
}

export function buildRiicActiveOperatorIdsByScopeForStateIndexes({
  selectedEntries = [],
  stateIndexes = [],
} = {}) {
  const targetStateIndexes = [
    ...new Set(
      (stateIndexes || [])
        .map(Number)
        .filter((index) => Number.isInteger(index) && index >= 0),
    ),
  ];
  const scopedEntries = [];

  for (const entry of selectedEntries || []) {
    const entryStateIndexes = Array.isArray(entry?.activeStateIndexes)
      ? entry.activeStateIndexes
      : Array.isArray(entry?.stateIndexes)
        ? entry.stateIndexes
        : getRiicFiammettaTeamStateIndexes(entry?.cohort, entry?.teamIndex);
    const scope =
      entry?.candidate?.candidateScope ||
      entry?.candidate?.scope ||
      entry?.scope || {
        roomType: entry?.group?.facility,
        product: entry?.group?.candidateProduct,
      };
    const scopeKey = getActiveRosterScopeKey(scope);
    if (!scopeKey) {
      continue;
    }

    scopedEntries.push({
      scope,
      entryStateIndexes,
      operatorIds: (entry?.operatorIds || entry?.candidate?.operatorIds || [])
        .map(normalizeOperatorId)
        .filter(Boolean),
    });
  }
  const scopes = new Map();
  for (const scope of [
    ...scopedEntries.map((entry) => entry.scope),
    ...RIIC_ACTIVE_ROSTER_RUNTIME_RULES,
    ...RIIC_ACTIVE_ROSTER_RUNTIME_RULES.map((rule) => rule.sourceScope).filter(
      Boolean,
    ),
  ]) {
    const key = getActiveRosterScopeKey(scope);
    if (key) {
      scopes.set(key, scope);
    }
  }
  return Object.fromEntries(
    [...scopes].map(([scopeKey, scope]) => {
      const matchingEntries = scopedEntries.filter((entry) =>
        riicActiveRosterScopeMatches(scope, entry.scope),
      );
      const idsForState = (stateIndex) =>
        new Set(
          matchingEntries
            .filter((entry) =>
              stateIndex === null || entry.entryStateIndexes.includes(stateIndex),
            )
            .flatMap((entry) => entry.operatorIds),
        );
      const stateSets = (targetStateIndexes.length ? targetStateIndexes : [null])
        .map(idsForState);
      return [
        scopeKey,
        [...stateSets[0]].filter((id) => stateSets.every((ids) => ids.has(id))),
      ];
    }),
  );
}

/**
 * Orders the spare operators that exist only to provide a cross-room effect
 * (S.E.E.S. members while 结城理 works, 莱茵生命 members while 娜斯提 works).
 * Higher roomPriority first, then the idle order, then the name. Callers decide
 * how many of them fit into the free parking slots.
 */
export function getRiicActiveRosterHangerOrder({
  idleFillOperators = [],
  activeOperatorIds = [],
  claimedOperatorIds = [],
  stateUseCountByOperatorId = null,
  maxStateUseCount = Number.POSITIVE_INFINITY,
  activeOperatorIdsByScope = null,
  targetScope = null,
} = {}) {
  const claimedIds = new Set(
    [...(claimedOperatorIds || []), ...(activeOperatorIds || [])]
      .map(normalizeOperatorId)
      .filter(Boolean),
  );

  const candidates = (idleFillOperators || [])
    .flatMap((operator) => {
      const charId = normalizeOperatorId(operator?.charId);
      if (!charId || claimedIds.has(charId)) {
        return [];
      }

      const stateUseCount = Number(
        stateUseCountByOperatorId?.get?.(charId) ??
          stateUseCountByOperatorId?.[charId] ??
          0,
      );
      if (
        Number.isFinite(Number(maxStateUseCount)) &&
        stateUseCount >= Number(maxStateUseCount)
      ) {
        return [];
      }

      const candidatePriority = getRiicActiveRosterCandidatePriority({
        candidate: {
          operatorIds: [charId],
          ...(targetScope ? { candidateScope: targetScope } : {}),
        },
        activeOperatorIds,
        activeOperatorIdsByScope,
      });
      const applications = targetScope
        ? candidatePriority.applications.filter(
            (application) => application.sourceScope,
          )
        : candidatePriority.applications;
      const applicableHangerEffects = applications.filter((application) =>
        hasActiveRosterHangerHeadroom(
          application,
          charId,
          activeOperatorIds,
          activeOperatorIdsByScope,
        ),
      );
      const roomPriority = applicableHangerEffects.reduce(
        (total, application) =>
          total + toFiniteNumber(application.roomPriority),
        0,
      );
      if (roomPriority <= 0) {
        return [];
      }

      return [
        {
          operator,
          charId,
          roomPriority,
          applications: applicableHangerEffects,
        },
      ];
    })
    .sort(
      (left, right) =>
        right.roomPriority - left.roomPriority ||
        toFiniteNumber(left.operator?.idleFillPriority) -
          toFiniteNumber(right.operator?.idleFillPriority) ||
        String(left.operator?.name || left.charId).localeCompare(
          String(right.operator?.name || right.charId),
          "zh-CN",
        ),
    );
  const allocatedByRuleId = new Map();
  const result = [];

  for (const candidate of candidates) {
    const applications = candidate.applications.filter((application) => {
      const matchingRules = getActiveRosterHangerRules(application);
      return (
        matchingRules.length === 0 ||
        matchingRules.some((rule) => {
          if (!rule.taggedOperatorIds.has(candidate.charId)) {
            return true;
          }

          const currentCount = getActiveRosterHangerRuleCount(
            rule,
            activeOperatorIds,
            activeOperatorIdsByScope,
          );
          const allocatedCount = Number(
            allocatedByRuleId.get(rule.id) || 0,
          );
          return currentCount + allocatedCount < rule.maximumOperatorCount;
        })
      );
    });
    const roomPriority = applications.reduce(
      (total, application) =>
        total + toFiniteNumber(application.roomPriority),
      0,
    );
    if (roomPriority <= 0) {
      continue;
    }

    for (const application of applications) {
      for (const rule of getActiveRosterHangerRules(application)) {
        if (!rule.taggedOperatorIds.has(candidate.charId)) {
          continue;
        }
        allocatedByRuleId.set(
          rule.id,
          Number(allocatedByRuleId.get(rule.id) || 0) + 1,
        );
      }
    }
    result.push({ ...candidate, roomPriority, applications });
  }

  return result;
}

/**
 * L65 runtime estimate for a fallback operator that is about to enter a room.
 * It adds only effects whose owner is that operator and keeps JSON rates intact.
 */
export function applyRiicActiveRosterFallbackOperatorEffects({
  candidate,
  fallbackOperators = [],
  ownedOperators = [],
  activeOperatorIds = [],
  activeOperatorIdsByScope = null,
} = {}) {
  const rosterById = getRosterById(ownedOperators);
  const scope = getCandidateScope(candidate);
  const baseActiveOperatorIds = new Set([
    ...Array.from(activeOperatorIds || [])
      .map(normalizeOperatorId)
      .filter(Boolean),
    ...(candidate?.operatorIds || []).map(normalizeOperatorId).filter(Boolean),
  ]);

  return (fallbackOperators || []).map((fallbackOperator) => {
    const operatorId = normalizeOperatorId(fallbackOperator?.charId);
    if (!operatorId) {
      return fallbackOperator;
    }

    const projectedActiveOperatorIds = new Set(baseActiveOperatorIds);
    projectedActiveOperatorIds.add(operatorId);
    const applications = [];
    let activeRosterBonusPercent = 0;

    for (const rule of RIIC_ACTIVE_ROSTER_RUNTIME_RULES) {
      if (
        rule.ownerId !== operatorId ||
        rule.roomType !== scope.roomType ||
        (rule.product !== "all" && rule.product !== scope.product)
      ) {
        continue;
      }

      const owner = rosterById.get(rule.ownerId);
      if (!owner || owner.elite < rule.eliteAtLeast) {
        continue;
      }

      const activeIds = rule.sourceScope
        ? new Set(
            getScopedActiveOperatorIds(activeOperatorIdsByScope, rule.sourceScope)
              .map(normalizeOperatorId)
              .filter(Boolean),
          )
        : projectedActiveOperatorIds;
      const matchingOperatorIds = [...activeIds]
        .filter(
          (activeOperatorId) =>
            rule.taggedOperatorIds.has(activeOperatorId) &&
            (!rule.excludeOwner || activeOperatorId !== rule.ownerId),
        )
        .sort((left, right) => left.localeCompare(right, "en"));
      const matchingOperatorCount = Math.min(
        matchingOperatorIds.length,
        rule.maximumOperatorCount,
      );
      const bonusPercent = matchingOperatorCount * rule.percentPerOperator;

      if (bonusPercent <= 0) {
        continue;
      }

      activeRosterBonusPercent += bonusPercent;
      applications.push({
        ruleId: rule.id,
        matchingOperatorCount,
        matchingOperatorIds,
        matchingOperatorNames: matchingOperatorIds.map(getOperatorName),
        bonusPercent,
      });
    }

    const effectivePercent =
      toFiniteNumber(
        fallbackOperator?.effectivePercent ?? fallbackOperator?.percent,
      ) + activeRosterBonusPercent;

    return {
      ...fallbackOperator,
      activeRosterBonusPercent,
      activeRosterEffects: applications,
      effectivePercent,
    };
  });
}

function getPlanSelectionKey(selection) {
  return [
    String(selection?.slot?.groupId || "").trim(),
    String(selection?.slot?.cohortId || "").trim(),
    Number(selection?.option?.teamIndex || 0),
  ].join(":");
}

function getPlanSelectionScope(selection) {
  const scope = selection?.option?.materializedCandidate?.candidateScope || {};
  return {
    roomType: String(scope?.roomType || "").trim(),
    product: String(scope?.product || "").trim(),
    stationLevel: Number(scope?.stationLevel),
  };
}

function getPlanSelectionOperatorIds(selection) {
  return [
    ...new Set(
      (selection?.option?.materializedCandidate?.operatorIds || [])
        .map(normalizeOperatorId)
        .filter(Boolean),
    ),
  ];
}

function getSegmentCycleHours(segments) {
  return (segments || []).reduce(
    (total, segment) =>
      total + Math.max(0, toFiniteNumber(segment?.durationHours, 0)),
    0,
  );
}

function getSegmentAtHour(segments, hour) {
  const cycleHours = getSegmentCycleHours(segments);
  if (cycleHours <= 0) {
    return null;
  }

  let cursor = ((Number(hour) % cycleHours) + cycleHours) % cycleHours;
  for (const segment of segments || []) {
    const durationHours = Math.max(
      0,
      toFiniteNumber(segment?.durationHours, 0),
    );
    if (durationHours <= 0) {
      continue;
    }
    if (cursor < durationHours) {
      return segment;
    }
    cursor -= durationHours;
  }

  return segments?.[segments.length - 1] || null;
}

function greatestCommonDivisor(left, right) {
  let a = Math.abs(Math.round(left));
  let b = Math.abs(Math.round(right));
  while (b > 0) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}

function leastCommonMultiple(left, right) {
  if (left <= 0 || right <= 0) {
    return 0;
  }
  return Math.abs(left * right) / greatestCommonDivisor(left, right);
}

function getPlanCycleHours(plan, controlCenterSegments) {
  const cycles = [
    getSegmentCycleHours(controlCenterSegments),
    ...(plan?.selections || []).map((selection) =>
      getSegmentCycleHours(selection?.slot?.staffingCohort?.rotationSegments),
    ),
  ].filter((value) => value > 0);

  return cycles.reduce(
    (cycleHours, currentCycleHours) =>
      cycleHours > 0
        ? leastCommonMultiple(cycleHours, currentCycleHours)
        : currentCycleHours,
    0,
  );
}

function getPlanTimelineBoundaries(plan, controlCenterSegments, cycleHours) {
  const segmentLists = [
    controlCenterSegments,
    ...(plan?.selections || []).map(
      (selection) => selection?.slot?.staffingCohort?.rotationSegments || [],
    ),
  ];
  const boundaries = new Set([0, cycleHours]);

  for (const segments of segmentLists) {
    const segmentCycleHours = getSegmentCycleHours(segments);
    if (segmentCycleHours <= 0) {
      continue;
    }

    for (
      let cycleOffset = 0;
      cycleOffset < cycleHours;
      cycleOffset += segmentCycleHours
    ) {
      let segmentOffset = cycleOffset;
      boundaries.add(segmentOffset);
      for (const segment of segments || []) {
        segmentOffset += Math.max(
          0,
          toFiniteNumber(segment?.durationHours, 0),
        );
        if (segmentOffset < cycleHours) {
          boundaries.add(segmentOffset);
        }
      }
    }
  }

  return [...boundaries].sort((left, right) => left - right);
}

function getActivePlanSelectionAtHour(selection, hour) {
  const segment = getSegmentAtHour(
    selection?.slot?.staffingCohort?.rotationSegments,
    hour,
  );
  const teamIndex = Number(selection?.option?.teamIndex);
  const activeTeamIndexes = segment?.activeTeamIndexes || [];

  if (!Number.isInteger(teamIndex) || !activeTeamIndexes.includes(teamIndex)) {
    return null;
  }

  const candidate = selection?.option?.materializedCandidate || null;
  const teamCalculationExpectedBonusPercent = toFiniteNumber(
    candidate?.teamCalculation?.result?.coreBonusAdjustmentPercent ??
      candidate?.teamCalculation?.preview?.coreBonusAdjustmentPercent,
    0,
  );

  return {
    key: getPlanSelectionKey(selection),
    groupId: String(selection?.slot?.groupId || "").trim(),
    cohortId: String(selection?.slot?.cohortId || "").trim(),
    teamIndex,
    candidateName: String(
      candidate?.name || "",
    ).trim(),
    scope: getPlanSelectionScope(selection),
    operatorIds: getPlanSelectionOperatorIds(selection),
    candidate,
    sameShiftBindings: candidate?.sameShiftBindings || [],
    controlCenterExpectedBonusPercent:
      toFiniteNumber(candidate?.controlCenterExpectedBonusPercent, 0) +
      teamCalculationExpectedBonusPercent,
    teamCalculationExpectedBonusPercent,
  };
}

export function createRiicPlanRosterStates({ plan, controlCenterSegments }) {
  const cycleHours = getPlanCycleHours(plan, controlCenterSegments);
  const boundaries = getPlanTimelineBoundaries(
    plan,
    controlCenterSegments,
    cycleHours,
  );

  return Array.from(
    { length: Math.max(0, boundaries.length - 1) },
    (_, stateIndex) => {
      const startHour = boundaries[stateIndex];
      const durationHours = boundaries[stateIndex + 1] - startHour;
      const controlSegment = getSegmentAtHour(controlCenterSegments, startHour);
      const targets = (plan?.selections || [])
        .map((selection) => getActivePlanSelectionAtHour(selection, startHour))
        .filter(Boolean);
      const controlCenterOperatorIds = (
        controlSegment?.operatorIds || []
      )
        .map(normalizeOperatorId)
        .filter(Boolean);
      const activeOperatorIds = new Set([
        ...controlCenterOperatorIds,
        ...targets.flatMap((target) => target.operatorIds),
      ]);

      return {
        index: stateIndex,
        startHour,
        durationHours,
        controlCenterTeamIndex: Number.isInteger(
          Number(controlSegment?.teamIndex),
        )
          ? Number(controlSegment.teamIndex)
          : null,
        activeOperatorIds,
        controlCenterOperatorIds,
        targets,
      };
    },
  );
}

function getActiveRuleApplications({ states, rosterById }) {
  const summariesByTargetAndRule = new Map();
  const applications = [];

  for (const state of states || []) {
    for (const target of state?.targets || []) {
      const targetOperatorIds = new Set(target?.operatorIds || []);
      for (const rule of RIIC_ACTIVE_ROSTER_RUNTIME_RULES) {
        if (
          target?.scope?.roomType !== rule.roomType ||
          (rule.product !== "all" && target?.scope?.product !== rule.product) ||
          !targetOperatorIds.has(rule.ownerId)
        ) {
          continue;
        }

        const owner = rosterById.get(rule.ownerId);
        if (!owner || owner.elite < rule.eliteAtLeast) {
          continue;
        }

        const matchingOperatorIds = getRiicActiveRosterMatchingOperatorIds({
          rule,
          state,
        });
        const matchingOperatorCount = Math.min(
          matchingOperatorIds.length,
          rule.maximumOperatorCount,
        );
        const bonusPercent = matchingOperatorCount * rule.percentPerOperator;
        const summaryKey = `${target.key}:${rule.id}`;
        const summary = summariesByTargetAndRule.get(summaryKey) || {
          targetKey: target.key,
          roomKey: target.roomKey || "",
          groupId: target.groupId,
          cohortId: target.cohortId,
          teamIndex: target.teamIndex,
          candidateName: target.candidateName,
          ruleId: rule.id,
          ownerId: rule.ownerId,
          ownerName: rule.ownerName,
          tag: rule.tag,
          metric: rule.metric,
          sourceScope: rule.sourceScope,
          activeHours: 0,
          bonusPercentHours: 0,
          states: [],
        };
        const durationHours = toFiniteNumber(state?.durationHours, 1) || 1;

        summary.activeHours += durationHours;
        summary.bonusPercentHours += bonusPercent * durationHours;
        summary.states.push({
          stateIndex: Number(state?.index || 0),
          durationHours,
          matchingOperatorCount,
          matchingOperatorIds,
          matchingOperatorNames: matchingOperatorIds.map(getOperatorName),
          bonusPercent,
        });
        summariesByTargetAndRule.set(summaryKey, summary);
        applications.push({
          targetKey: target.key,
          roomKey: target.roomKey || "",
          stateIndex: Number(state?.index || 0),
          ruleId: rule.id,
          ownerId: rule.ownerId,
          ownerName: rule.ownerName,
          metric: rule.metric,
          sourceScope: rule.sourceScope,
          matchingOperatorCount,
          matchingOperatorIds,
          matchingOperatorNames: matchingOperatorIds.map(getOperatorName),
          bonusPercent,
        });
      }
    }
  }

  const summaries = [...summariesByTargetAndRule.values()]
    .map((summary) => ({
      ...summary,
      expectedBonusPercent:
        summary.activeHours > 0
          ? summary.bonusPercentHours / summary.activeHours
          : 0,
    }))
    .sort(
      (left, right) =>
        left.targetKey.localeCompare(right.targetKey, "en") ||
        left.ruleId.localeCompare(right.ruleId, "en"),
    );

  return {
    summaries,
    applications,
  };
}

function normalizeBindingRoomType(value) {
  const roomType = String(value || "").trim();
  return roomType === "office" ? "hire" : roomType;
}

function normalizeBindingProduct(value) {
  return String(value || "").trim() || "all";
}

function getTargetSameShiftBindings(target) {
  const roomType = normalizeBindingRoomType(target?.scope?.roomType);
  const product = normalizeBindingProduct(target?.scope?.product);

  return (target?.sameShiftBindings || []).filter((binding) => {
    const bindingRoomType = normalizeBindingRoomType(binding?.roomType);
    const bindingProduct = normalizeBindingProduct(binding?.product);
    return (
      bindingRoomType === roomType &&
      (bindingProduct === "all" || bindingProduct === product)
    );
  });
}

function areSameShiftConditionsSatisfied(effect, controlOperatorIds) {
  const requiredOperatorIds = (
    effect?.conditions?.controlCoassignedOperatorIds || []
  )
    .map(normalizeOperatorId)
    .filter(Boolean);
  return requiredOperatorIds.every((operatorId) =>
    controlOperatorIds.has(operatorId),
  );
}

function getActiveSameShiftBindingEffects(binding, controlOperatorIds) {
  return (binding?.effects || []).filter((effect) => {
    const sourceOperatorIds = (effect?.sourceOperatorIds || [])
      .map(normalizeOperatorId)
      .filter(Boolean);
    return (
      (sourceOperatorIds.length === 0 ||
        sourceOperatorIds.some((operatorId) =>
          controlOperatorIds.has(operatorId),
        )) &&
      areSameShiftConditionsSatisfied(effect, controlOperatorIds)
    );
  });
}

function evaluateRiicPlanSameShiftPriority({ states = [] } = {}) {
  const summariesByTarget = new Map();
  const applications = [];

  for (const state of states) {
    const controlTeamIndex = state?.controlCenterTeamIndex;
    if (!Number.isInteger(controlTeamIndex)) {
      continue;
    }

    const controlOperatorIds = new Set(
      (state?.controlCenterOperatorIds || [])
        .map(normalizeOperatorId)
        .filter(Boolean),
    );
    const durationHours = toFiniteNumber(state?.durationHours, 0);
    if (durationHours <= 0) {
      continue;
    }

    for (const target of state?.targets || []) {
      const bindings = getTargetSameShiftBindings(target);
      if (bindings.length === 0) {
        continue;
      }

      const summary = summariesByTarget.get(target.key) || {
        targetKey: target.key,
        groupId: target.groupId,
        cohortId: target.cohortId,
        teamIndex: target.teamIndex,
        candidateName: target.candidateName,
        expectedBonusPercent: toFiniteNumber(
          target.controlCenterExpectedBonusPercent,
          0,
        ),
        activeHours: 0,
        expectedBonusPercentHours: 0,
        realizedBonusPercentHours: 0,
        expectedBindingHours: 0,
        realizedBindingHours: 0,
        states: [],
      };

      const matchingBindings = bindings
        .filter(
          (binding) =>
            Number(binding?.sourceTeamIndex) === controlTeamIndex,
        )
        .map((binding) => {
          const activeBinding = {
            ...binding,
            effects: getActiveSameShiftBindingEffects(
              binding,
              controlOperatorIds,
            ),
          };
          return {
            binding: activeBinding,
            ...getRiicSameShiftBindingBonusBreakdown(activeBinding),
          };
        })
        .filter(
          (binding) =>
            binding?.binding?.effects?.length > 0 ||
            Math.abs(Number(binding?.bonusPercent || 0)) > 1e-9,
        );
      const bindingBonusPercent = matchingBindings.reduce(
        (total, binding) => total + Number(binding.bonusPercent || 0),
        0,
      );
      const teamCalculation = recalculateRiicRoomTeamCandidateForActiveControlBindings({
        candidate: target.candidate,
        scope: target.scope,
        fallbackOperators: target?.candidate?.fallback?.operators || [],
        controlBindings: matchingBindings.map((binding) => binding.binding),
      });
      const teamCalculationBonusPercent = toFiniteNumber(
        teamCalculation?.coreBonusAdjustmentPercent,
        0,
      );
      const realizedBonusPercent =
        bindingBonusPercent + teamCalculationBonusPercent;

      summary.activeHours += durationHours;
      summary.expectedBonusPercentHours +=
        summary.expectedBonusPercent * durationHours;
      summary.realizedBonusPercentHours +=
        realizedBonusPercent * durationHours;
      summary.expectedBindingHours += bindings.length * durationHours;
      summary.realizedBindingHours +=
        matchingBindings.length * durationHours;
      summary.states.push({
        stateIndex: Number(state?.index || 0),
        startHour: toFiniteNumber(state?.startHour, 0),
        durationHours,
        controlTeamIndex,
        controlOperatorIds: [...controlOperatorIds],
        realizedBindingCount: matchingBindings.length,
        bindingBonusPercent,
        teamCalculationBonusPercent,
        realizedBonusPercent,
      });
      summariesByTarget.set(target.key, summary);
      applications.push({
        targetKey: target.key,
        stateIndex: Number(state?.index || 0),
        startHour: toFiniteNumber(state?.startHour, 0),
        durationHours,
        controlTeamIndex,
        candidateName: target.candidateName,
        realizedBindingCount: matchingBindings.length,
        bindingBonusPercent,
        teamCalculationBonusPercent,
        realizedBonusPercent,
      });
    }
  }

  const summaries = [...summariesByTarget.values()]
    .map((summary) => {
      const realizedBonusPercent =
        summary.activeHours > 0
          ? summary.realizedBonusPercentHours / summary.activeHours
          : 0;
      const expectedBonusPercent =
        summary.activeHours > 0
          ? summary.expectedBonusPercentHours / summary.activeHours
          : summary.expectedBonusPercent;

      return {
        ...summary,
        realizedBonusPercent,
        expectedBonusPercent,
        rankingCorrection:
          realizedBonusPercent - expectedBonusPercent,
      };
    })
    .sort((left, right) => left.targetKey.localeCompare(right.targetKey, "en"));
  const rankingCorrection = summaries.reduce(
    (total, summary) => total + Number(summary.rankingCorrection || 0),
    0,
  );

  return {
    summaries,
    applications,
    expectedBindingHours: summaries.reduce(
      (total, summary) => total + Number(summary.expectedBindingHours || 0),
      0,
    ),
    realizedBindingHours: summaries.reduce(
      (total, summary) => total + Number(summary.realizedBindingHours || 0),
      0,
    ),
    rankingCorrection,
  };
}

/**
 * L65: trial rules whose inputs depend on operators actually active in each
 * schedule state. L70 uses only the returned ranking bonus.
 */
export function evaluateRiicActiveRosterPlanEffects({
  plan,
  ownedOperators = [],
  controlCenterSegments = [],
  states = createRiicPlanRosterStates({ plan, controlCenterSegments }),
} = {}) {
  const result = getActiveRuleApplications({
    states,
    rosterById: getRosterById(ownedOperators),
  });
  const sameShiftPriority = evaluateRiicPlanSameShiftPriority({ states });
  const rankingBonus = result.summaries.reduce(
    (total, summary) => total + Number(summary.expectedBonusPercent || 0),
    0,
  );

  return {
    ...result,
    rankingBonus,
    sameShiftPriority,
  };
}

export { applyRiicActiveRosterPreviewEffects } from "./l79-active-roster-settlement.js";
