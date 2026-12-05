import {
  createRiicRoomGroupFallbackPlanAlternatives,
} from "./l63-fallback.js";
import {
  planRiicAutomaticRoomSelections,
} from "./l70-selection-planner.js";
import {
  getRiicRuntimeCandidateContributionBreakdown,
} from "./l60-candidate-ranking.js";
import {
  materializeRiicRoomTeamCandidate,
} from "./l62-room-team-materializer.js";
import {
  getRiicFiammettaTeamStateIndexes,
  normalizeRiicFiammettaRecovery,
} from "./l65-fiammetta-recovery.js";
import {
  buildRiicActiveOperatorIdsByStateIndex,
  buildRiicActiveOperatorIdsByScopeForStateIndexes,
  createRiicPlanRosterStates,
  evaluateRiicActiveRosterPlanEffects,
  getRiicActiveRosterHangerOrder,
  getRiicActiveRosterCandidatePriority,
  getRiicActiveOperatorIdsForStateIndexes,
} from "./l65-active-roster-effects.js";
import {
  RIIC_ACTIVE_ROSTER_RUNTIME_RULES,
  riicActiveRosterScopeMatches,
} from "./riic-active-roster-rule-data.js";
import {
  getRiicLayer3SupportRoomPlacements,
  getRiicReservedDormitorySupportOperatorIds,
} from "./l30-rules.js";

const AUTOMATION_POWER_SUPPORT_OPERATOR_ID = "char_1027_greyy2";

function normalizeRiicFallbackCacheOperatorIds(operatorIds) {
  return [
    ...new Set(
      [...(operatorIds || [])]
        .map((operatorId) => String(operatorId || "").trim())
        .filter(Boolean),
    ),
  ].sort((left, right) => left.localeCompare(right, "en"));
}

// 每次排班新建缓存，补位池在此期间固定，不计入缓存键
function createRiicFallbackPlanCache({ idleFillOperators = [] } = {}) {
  const cacheByCandidate = new WeakMap();

  const get = ({
    candidate,
    selectionKey,
    occupiedOperatorIds,
    excludedOperatorIds,
    activeOperatorIds,
    activeOperatorIdsByScope,
    fiammettaRecovery,
    maxPlanCount,
    create,
  } = {}) => {
    if (
      !candidate ||
      typeof candidate !== "object" ||
      typeof create !== "function"
    ) {
      return {
        plans: typeof create === "function" ? create() : [],
        hit: false,
      };
    }

    const cacheKey = JSON.stringify({
      selectionKey: String(selectionKey || "").trim(),
      occupiedOperatorIds:
        normalizeRiicFallbackCacheOperatorIds(occupiedOperatorIds),
      excludedOperatorIds:
        normalizeRiicFallbackCacheOperatorIds(excludedOperatorIds),
      activeOperatorIds:
        normalizeRiicFallbackCacheOperatorIds(activeOperatorIds),
      activeOperatorIdsByScope,
      fiammettaRecovery: normalizeRiicFiammettaRecovery(
        fiammettaRecovery,
      ),
      maxPlanCount: Number(maxPlanCount),
    });
    let cacheByContext = cacheByCandidate.get(candidate);
    if (!cacheByContext) {
      cacheByContext = new Map();
      cacheByCandidate.set(candidate, cacheByContext);
    }
    if (cacheByContext.has(cacheKey)) {
      return {
        plans: cacheByContext.get(cacheKey),
        hit: true,
      };
    }

    const plans = create();
    cacheByContext.set(cacheKey, plans);
    return {
      plans,
      hit: false,
    };
  };

  return { get };
}

function getAutomaticRoomGroupPriority(group) {
  return ["meeting", "office"].includes(group?.facility) ? 1 : 0;
}

function getActiveRosterProtectionKeys(candidate) {
  const scope = candidate?.candidateScope || candidate?.scope;
  const operatorIds = new Set(candidate?.operatorIds || []);

  return RIIC_ACTIVE_ROSTER_RUNTIME_RULES.filter(
    (rule) =>
      operatorIds.has(rule.ownerId) &&
      riicActiveRosterScopeMatches(rule, scope),
  ).map((rule) => `active-roster:${rule.id}`);
}

function getActiveRosterPlanProtectionKeys(plan) {
  return [
    ...new Set(
      (plan?.selections || []).flatMap((selection) =>
        getActiveRosterProtectionKeys(
          selection?.option?.materializedCandidate,
        ),
      ),
    ),
  ];
}

function isAutomationCandidate(candidate) {
  return Boolean(
    candidate?.automationCalculation ||
      String(candidate?.variantGroupId || "").includes("automation") ||
      (candidate?.fallback?.taggedMemberRequirements || []).some((requirement) =>
        (requirement?.tags || []).includes("automation"),
      ) ||
      (candidate?.fallback?.candidateOperators || []).some((operator) =>
        (operator?.tags || []).includes("automation"),
      ),
  );
}

function hasUnlockedAutomationPowerSupport(ownedOperators = []) {
  const supportOperator = (ownedOperators || []).find(
    (operator) =>
      String(operator?.charId || "").trim() ===
      AUTOMATION_POWER_SUPPORT_OPERATOR_ID,
  );
  return Number(supportOperator?.elite ?? supportOperator?.evolvePhase ?? 0) >= 2;
}

function hasAutomationCandidateStates(
  groups = [],
  candidateStatesByGroupId = {},
) {
  return groups.some((group) =>
    (candidateStatesByGroupId[group.id]?.cohorts || []).some((cohort) =>
      (cohort?.candidates || []).some(isAutomationCandidate),
    ),
  );
}

function getAutomationRuntimeContext({
  layoutData,
  ownedOperators,
  powerSupportReserved = false,
}) {
  if (!powerSupportReserved) {
    return null;
  }

  const powerPlantCount = Number(layoutData?.powerPlantCount || 0);
  return {
    layoutData: layoutData || {},
    ownedOperators,
    powerPlantCount,
    effectivePowerPlantCount: powerPlantCount + 1,
    supportOperatorId: AUTOMATION_POWER_SUPPORT_OPERATOR_ID,
  };
}

export function getRiicAutomaticPlanDiversityKey(plan) {
  const groupId = plan.selections.at(-1)?.slot?.groupId;
  return plan.selections
    .filter((selection) => selection.slot?.groupId === groupId)
    .map((selection) => [
      selection.slot?.cohortId,
      selection.selectionKey,
      selection.option?.candidateKey,
      [...(selection.option?.claimedOperatorIds || [])].sort().join(","),
    ].join(":"))
    .sort()
    .join("|");
}

export function getRiicAutomaticPlanPriorOperatorIds(plan) {
  const groupId = plan.selections.at(-1)?.slot?.groupId;
  return plan.selections
    .filter((selection) => selection.slot?.groupId !== groupId)
    .flatMap((selection) => selection.option?.claimedOperatorIds || []);
}

export function getRiicAutomaticRoomGroupPlanningOrder(groups = []) {
  const orderById = new Map(
    groups.map((group, index) => [group.id, index]),
  );

  return [...groups].sort(
    (left, right) =>
      getAutomaticRoomGroupPriority(left) -
        getAutomaticRoomGroupPriority(right) ||
      Number(orderById.get(left.id) || 0) - Number(orderById.get(right.id) || 0),
  );
}

function getRiicCandidateDurationWeightedValue({
  totalContributionPercent,
  activeStateIndexes = [],
  staffingRotationSegments = [],
} = {}) {
  const cycleHours = staffingRotationSegments.reduce(
    (total, segment) => total + Math.max(0, Number(segment?.durationHours) || 0),
    0,
  );
  const activeHours = staffingRotationSegments.reduce(
    (total, segment) => total + (
      activeStateIndexes.includes(segment?.index)
        ? Math.max(0, Number(segment?.durationHours) || 0)
        : 0
    ),
    0,
  );
  return cycleHours > 0 ? totalContributionPercent * activeHours / cycleHours : 0;
}

function addProjectedSupportOperators({ states, layoutData, ownedOperators, idleFillOperators }) {
  const roomTypes = ["processing", "training"];
  const capacities = layoutData.supportRoomCapacities || Object.fromEntries(
    roomTypes.map((type) => [
      type,
      (layoutData.facilities || []).filter(
        (room) => room.facilityType === type && room.stationLevel > 0,
      ).length * (type === "training" ? 2 : 1),
    ]),
  );
  if (!roomTypes.some((type) => capacities[type] > 0)) return;

  // 先统计各班排定的人员和辅助设施占位，避免把其他班次需要的干员当作空闲。
  const useCount = new Map();
  const freeSlotsByState = states.map((state) => {
    const placements = getRiicLayer3SupportRoomPlacements({
      roomAssignments: state.targets.map(({ scope, operatorIds }) => ({ ...scope, operatorIds })),
      claimedOperatorIds: state.activeOperatorIds,
      roomCapacityByType: capacities,
      ownedOperators,
      layoutData,
      idleFillOperators,
    });
    for (const [type, operators] of Object.entries(placements)) {
      const capacity = roomTypes.includes(type) ? capacities[type] || 0 : operators.length;
      for (const { charId } of operators.slice(0, capacity)) state.activeOperatorIds.add(charId);
    }
    for (const id of state.activeOperatorIds) useCount.set(id, (useCount.get(id) || 0) + 1);
    return roomTypes.reduce((slots, type) =>
      slots + Math.max(0, (capacities[type] || 0) - (placements[type]?.length || 0)), 0);
  });

  for (const [index, state] of states.entries()) {
    const freeSlots = freeSlotsByState[index];
    if (!freeSlots) continue;
    const hangers = getRiicActiveRosterHangerOrder({
      idleFillOperators,
      activeOperatorIds: state.activeOperatorIds,
      activeOperatorIdsByScope: buildRiicActiveOperatorIdsByScopeForStateIndexes({
        selectedEntries: state.targets,
      }),
      stateUseCountByOperatorId: useCount,
      maxStateUseCount: Math.max(1, states.length - 1),
    });
    for (const { charId } of hangers.slice(0, freeSlots)) {
      state.activeOperatorIds.add(charId);
      useCount.set(charId, (useCount.get(charId) || 0) + 1);
    }
  }
}

function getAutomaticRoomTeamOptions({
  candidate,
  selectionKey,
  controlCenterOperatorIds,
  controlCenterRuntimeContext,
  fallbackPlanLimit,
  claimedOperatorIds = new Set(),
  activeOperatorIds = null,
  activeOperatorIdsByScope = null,
  activeStateIndexes = [],
  staffingRotationSegments = [],
  fiammettaTargetStateIndexes = new Set(),
  fiammettaRecovery,
  ownedOperators,
  selectedCandidateKeys = [],
  teamIndex,
  facility,
  automationRuntimeContext,
  reservedPowerOperatorId = "",
  reservedDormitoryOperatorIds = [],
  idleFillOperators = [],
  fallbackPlanCache,
  onFallbackPlanCache,
  reportProgress,
}) {
  const recovery = normalizeRiicFiammettaRecovery(fiammettaRecovery);
  const candidateWithIdleFallback =
    (idleFillOperators || []).length > 0
      ? {
          ...candidate,
          fallback: {
            ...(candidate?.fallback || {}),
            idleCandidateOperators: idleFillOperators,
          },
        }
      : candidate;
  const coreOperatorIds = candidate?.operatorIds || [];
  const reserveOperatorForPower =
    reservedPowerOperatorId && facility !== "power";
  const mustUseReservedPowerOperator =
    reservedPowerOperatorId &&
    facility === "power" &&
    teamIndex === 0 &&
    !claimedOperatorIds.has(reservedPowerOperatorId);
  const activeSelectionOperatorIds = new Set(
    activeOperatorIds ?? [
      ...controlCenterOperatorIds,
      ...claimedOperatorIds,
    ],
  );
  const isReusableTarget = (charId) =>
    recovery.enabled && charId === recovery.targetOperatorId;
  const candidateUsesReusableTarget = coreOperatorIds.some((charId) =>
    isReusableTarget(charId),
  );
  const candidateCanUseReusableTarget =
    candidateUsesReusableTarget ||
    [
      ...(candidate?.fallback?.candidateOperators || []),
      ...(candidate?.fallback?.operators || []),
      ...(candidateWithIdleFallback?.fallback?.idleCandidateOperators || []),
    ].some((operator) => isReusableTarget(operator?.charId));
  if (
    (reserveOperatorForPower &&
      coreOperatorIds.includes(reservedPowerOperatorId)) ||
    (selectedCandidateKeys.includes(candidate?.key) &&
      !candidateCanUseReusableTarget) ||
    coreOperatorIds.some(
      (charId) =>
        (controlCenterOperatorIds.has(charId) && !isReusableTarget(charId)) ||
        (!isReusableTarget(charId) && claimedOperatorIds.has(charId)),
    )
  ) {
    return [];
  }

  const excludedOperatorIds = new Set([...coreOperatorIds, ...reservedDormitoryOperatorIds]);
  if (reserveOperatorForPower) {
    excludedOperatorIds.add(reservedPowerOperatorId);
  }
  reportProgress?.("L70_FALLBACK");
  // 其他班次已占用的干员也不可补位；当前班次名单仍单独用于技能效果计算。
  const occupiedOperatorIds = new Set(
    [...activeSelectionOperatorIds, ...claimedOperatorIds].filter(
      (charId) => !isReusableTarget(charId),
    ),
  );
  const fiammettaRecoveryForFallback = {
    ...recovery,
    usedStateIndexes: [
      ...new Set([
        ...(recovery.usedStateIndexes || []),
        ...fiammettaTargetStateIndexes,
      ]),
    ],
  };
  const fallbackPlanResult = fallbackPlanCache?.get({
    candidate,
    selectionKey,
    occupiedOperatorIds,
    excludedOperatorIds,
    activeOperatorIds: activeSelectionOperatorIds,
    activeOperatorIdsByScope,
    fiammettaRecovery: fiammettaRecoveryForFallback,
    maxPlanCount: fallbackPlanLimit,
    create: () =>
      createRiicRoomGroupFallbackPlanAlternatives({
        selectedEntries: [
          { selectionKey, candidate: candidateWithIdleFallback },
        ],
        occupiedOperatorIds,
        excludedOperatorIds,
        ownedOperators,
        activeOperatorIds: activeSelectionOperatorIds,
        activeOperatorIdsByScopeBySelectionKey: { [selectionKey]: activeOperatorIdsByScope },
        fiammettaRecovery: fiammettaRecoveryForFallback,
        maxPlanCount: fallbackPlanLimit,
      }),
  }) || {
    plans: createRiicRoomGroupFallbackPlanAlternatives({
      selectedEntries: [
        { selectionKey, candidate: candidateWithIdleFallback },
      ],
      occupiedOperatorIds,
      excludedOperatorIds,
      ownedOperators,
      activeOperatorIds: activeSelectionOperatorIds,
      activeOperatorIdsByScopeBySelectionKey: { [selectionKey]: activeOperatorIdsByScope },
      fiammettaRecovery: fiammettaRecoveryForFallback,
      maxPlanCount: fallbackPlanLimit,
    }),
    hit: false,
  };
  onFallbackPlanCache?.(fallbackPlanResult);
  const fallbackPlans = fallbackPlanResult.plans;

  return fallbackPlans.flatMap((fallbackPlan) => {
    const assignedFallbackOperators =
      fallbackPlan.assignmentsBySelectionKey?.[selectionKey] || [];
    const irisWorking = [
      ...coreOperatorIds,
      ...assignedFallbackOperators.map((operator) => operator.charId),
    ].includes("char_338_iris");
    const fallbackOperators = assignedFallbackOperators.map((operator) =>
      irisWorking && operator.charId === "char_4152_morphs" && operator.layer3Bonus >= 15
        ? {
            ...operator,
            percent: operator.percent - 15,
            effectivePercent: operator.effectivePercent - 15,
            layer3Bonus: operator.layer3Bonus - 15,
          }
        : operator,
    );
    const materializedCandidate = materializeRiicRoomTeamCandidate(
      candidate,
      fallbackOperators,
      {
        controlCenterRuntimeContext,
        automationRuntimeContext: isAutomationCandidate(candidate)
          ? automationRuntimeContext
          : null,
      },
    );
    const materializedOperatorIds = materializedCandidate?.operatorIds || [];
    const claimedOperatorIds = materializedOperatorIds.filter(
      (charId) => !isReusableTarget(charId),
    );
    const targetStateIndexes = materializedOperatorIds.includes(
      recovery.targetOperatorId,
    )
      ? getRiicFiammettaTeamStateIndexes(
          fiammettaRecovery?.cohort,
          fiammettaRecovery?.teamIndex,
        )
      : [];

    if (
      !materializedCandidate ||
      materializedOperatorIds.length !== new Set(materializedOperatorIds).size
    ) {
      return [];
    }

    const activeRosterPriority = getRiicActiveRosterCandidatePriority({
      candidate: materializedCandidate,
      activeOperatorIds: activeSelectionOperatorIds,
      activeOperatorIdsByScope,
    });
    const contribution = getRiicRuntimeCandidateContributionBreakdown(materializedCandidate);
    // 来源设施技能的加成已在整组评分中结算，只用挂件规则的优先级引导选人。
    const selectionPriority = activeRosterPriority.applications.reduce(
      (total, application) => total + (application.sourceScope ? 0 : application.roomPriority),
      0,
    );
    const baseRankingValue = contribution.rankingValue;

    return [
      {
        key: `${candidate.key}:${Object.entries(
          fallbackPlan.operatorIdBySlotKey || {},
        )
          .map(([slotKey, charId]) => `${slotKey}=${charId}`)
          .join(",")}`,
        candidateKey: candidate.key,
        candidate,
        fallbackPlan,
        claimedOperatorIds,
        allowDuplicateCandidateKey: materializedOperatorIds.includes(
          recovery.targetOperatorId,
        ),
        fiammettaTargetStateIndexes: targetStateIndexes,
        teamIndex,
        activeStateIndexes,
        staffingTeamIndex: teamIndex,
        staffingRotationSegments,
        activeOperatorIds: [...activeSelectionOperatorIds],
        materializedCandidate,
        activeRosterPriority,
        selectionPriority,
        baseRankingValue,
        rankingValue: baseRankingValue + selectionPriority,
        durationWeightedValue: getRiicCandidateDurationWeightedValue({
          totalContributionPercent: contribution.totalContributionPercent,
          activeStateIndexes, staffingRotationSegments,
        }),
        unmetUpgradeRequirementCount: (
          materializedCandidate?.upgradeRequirements || []
        ).length,
      },
    ].filter(
      (option) =>
        !mustUseReservedPowerOperator ||
        option.materializedCandidate.operatorIds.includes(
          reservedPowerOperatorId,
        ),
    );
  });
}

function createSelectionCohorts({
  groups,
  candidateStatesByGroupId,
}) {
  const unavailableGroupIds = [];
  const selectionCohorts = [];

  for (const group of groups) {
    const state = candidateStatesByGroupId[group.id];
    if (state?.status !== "ready") {
      unavailableGroupIds.push(group.id);
      continue;
    }

    for (const cohort of state.cohorts || []) {
      const teamCount = Math.max(0, Number(cohort?.teamCount || 0));
      if (teamCount <= 0) {
        continue;
      }

      selectionCohorts.push({
        key: `${group.id}:${cohort.id}`,
        groupId: group.id,
        cohortId: cohort.id,
        cohortKey: `${group.id}:${cohort.id}`,
        teamCount,
        facility: group.facility,
        candidateProduct: group.candidateProduct || "all",
        candidates: cohort.candidates || [],
        staffingCohort: cohort,
        rotationSegments: cohort.rotationSegments || [],
      });
    }
  }

  return {
    selectionCohorts,
    unavailableGroupIds,
  };
}

function createAutomaticSelectionDiagnostics({
  selections = [],
  plannerDebug,
  plannerOptionTraces,
  plannerOptionEvaluations,
}) {
  const planningRounds = plannerDebug?.planningRounds || [];

  return (selections || []).map(({ slot, option, parentPlanKey, planKey }, roundIndex) => {
    const trace = (plannerOptionTraces || []).find(
      (item) =>
        item.roundIndex === roundIndex &&
        item.parentPlanKey === parentPlanKey &&
        item.groupId === slot?.groupId &&
        item.cohortId === slot?.cohortId,
    );
    const planningRound = planningRounds.find(
      (item) => item.roundIndex === roundIndex,
    );
    const evaluationsByOptionKey = new Map(
      (plannerOptionEvaluations || [])
        .filter(
          (item) =>
            item.roundIndex === roundIndex &&
            item.parentPlanKey === parentPlanKey &&
            item.groupId === slot?.groupId &&
            item.cohortId === slot?.cohortId &&
            item.selectionKey === trace?.selectionKey,
        )
        .map((item) => [item.optionKey, item]),
    );
    const summarizePlan = (optionTrace) => {
      const optionPlanKey = parentPlanKey
        ? `${parentPlanKey}>>${slot.key}:${trace?.selectionKey}:${optionTrace.key}`
        : `${slot.key}:${trace?.selectionKey}:${optionTrace.key}`;
      const plan = planningRound?.plansByKey?.[optionPlanKey] || null;
      const evaluation = evaluationsByOptionKey.get(optionTrace.key);

      return {
        ...optionTrace,
        planRank: Number(plan?.rank || 0),
        planRankingValue: Number(plan?.rankingValue || 0),
        planBaseRankingValue: Number(plan?.baseRankingValue || 0),
        planRetained: plan?.retained === true,
        rejectionReason: evaluation?.reason || "",
        claimedOperatorId: evaluation?.claimedOperatorId || "",
        fiammettaStateIndex: evaluation?.fiammettaStateIndex ?? null,
      };
    };
    const selected = summarizePlan({
      key: option?.key || "",
      candidateName: option?.materializedCandidate?.name || "",
      operatorIds: option?.materializedCandidate?.operatorIds || [],
      activeStateIndexes: option?.activeStateIndexes || [],
      staffingTeamIndex: option?.staffingTeamIndex,
      staffingRotationSegments: option?.staffingRotationSegments || [],
      activeOperatorIds: option?.activeOperatorIds || [],
      activeRosterPriority: option?.activeRosterPriority || null,
      fallbackPlanScore: Number(option?.fallbackPlan?.score || 0),
      rankingValue: Number(option?.rankingValue || 0),
    });
    const alternatives = (trace?.options || []).map(summarizePlan);
    if (!alternatives.some((item) => item.key === selected.key)) {
      alternatives.push(selected);
    }

    return {
      groupId: slot?.groupId || "",
      cohortId: slot?.cohortId || "",
      selectionKey: trace?.selectionKey || "",
      selected,
      selectedRank: Math.max(
        1,
        alternatives.findIndex((item) => item.key === selected.key) + 1,
      ),
      availableOptionCount: Number(trace?.optionCount || alternatives.length),
      alternatives,
      traceFound: Boolean(trace),
    };
  });
}

/**
 * L70: choose mutually exclusive, fully materialized room-team options.
 * L61 fallback alternatives and L62 formulas are resolved for each beam branch,
 * using the operators that branch has already claimed.
 */
export function buildRiicAutomaticRoomGroupSelections({
  groups = [],
  candidateStatesByGroupId = {},
  controlCenterOperatorIds = [],
  controlCenterRuntimeContext,
  selectionBeamLimit,
  selectionOptionLimit,
  selectionRepresentativeLimit,
  selectionBatchSize,
  fallbackPlanLimit,
  fiammettaRecovery,
  ownedOperators = [],
  layoutData = {},
  controlCenterSegments = [],
  collectPlanningDebug = false,
  collectRuntimeProgress = false,
  idleFillOperators = [],
  onProgress,
} = {}) {
  const reportedProgress = new Set();
  const reportProgress = (phase) => {
    if (reportedProgress.has(phase)) {
      return;
    }
    reportedProgress.add(phase);
    onProgress?.(phase);
  };
  reportProgress("L70_CANDIDATES");
  const automationOpportunity =
    hasUnlockedAutomationPowerSupport(ownedOperators) &&
    hasAutomationCandidateStates(groups, candidateStatesByGroupId);
  const planningGroups = getRiicAutomaticRoomGroupPlanningOrder(groups);
  const reservedPowerOperatorId = automationOpportunity
    ? AUTOMATION_POWER_SUPPORT_OPERATOR_ID
    : "";
  const groupLabelById = new Map(
    planningGroups.map((group) => [group.id, group.label || group.id]),
  );
  const normalizedControlCenterOperatorIds = new Set(
    [...controlCenterOperatorIds]
      .map((charId) => String(charId || "").trim())
      .filter(Boolean),
  );
  const controlCenterActiveOperatorIdsByStateIndex =
    buildRiicActiveOperatorIdsByStateIndex(controlCenterSegments);
  const recovery = normalizeRiicFiammettaRecovery({
    ...fiammettaRecovery,
  });
  const { selectionCohorts, unavailableGroupIds: unavailableStateGroupIds } =
    createSelectionCohorts({
      groups: planningGroups,
      candidateStatesByGroupId,
    });
  const requiredTeamCount = selectionCohorts.reduce((total, cohort) => total + cohort.teamCount, 0);
  const runtimeDebug = collectPlanningDebug || collectRuntimeProgress
    ? {
        status: "running",
        phase: "L70_CANDIDATES",
        startedAt: Date.now(),
        elapsedMs: 0,
        groupCount: planningGroups.length,
        cohortCount: selectionCohorts.length,
        totalCandidateCount: selectionCohorts.reduce(
          (total, cohort) => total + (cohort.candidates || []).length,
          0,
        ),
        processedCandidateCount: 0,
        fallbackInvocationCount: 0,
        fallbackCacheHitCount: 0,
        fallbackCacheMissCount: 0,
        fallbackPlanCount: 0,
        currentGroupIndex: 0,
        currentGroupId: "",
        currentGroupLabel: "",
        currentCohortId: "",
        currentSelectionKey: "",
        currentCandidateIndex: 0,
        currentCandidateCount: 0,
        currentCandidateKey: "",
        currentCandidateName: "",
      }
    : null;
  let lastRuntimeDebugReportAt = 0;
  const reportRuntimeDebug = (
    phase,
    {
      force = false,
      ...patch
    } = {},
  ) => {
    if (!runtimeDebug) {
      return;
    }

    Object.assign(runtimeDebug, patch);
    runtimeDebug.phase = phase;
    runtimeDebug.elapsedMs = Math.max(
      0,
      Date.now() - Number(runtimeDebug.startedAt || Date.now()),
    );
    const now = Date.now();
    if (
      !force &&
      now - lastRuntimeDebugReportAt < 200
    ) {
      return;
    }

    lastRuntimeDebugReportAt = now;
    onProgress?.(phase, { ...runtimeDebug });
  };
  reportRuntimeDebug("L70_CANDIDATES", { force: true });
  reportProgress("L70_COMBINING");
  reportRuntimeDebug("L70_COMBINING", { force: true });
  const plannerOptionTraces = [];
  const plannerOptionEvaluations = [];
  const fallbackPlanCache = createRiicFallbackPlanCache({
    idleFillOperators,
  });
  const dormitoryReservationCache = new Map();
  const getDormitoryReservations = (entries, activeIds = []) => {
    const key = JSON.stringify(entries.flatMap((entry) =>
      (entry.candidate?.operatorIds || []).map((operatorId) =>
        `${entry.scope?.roomType || ""}:${operatorId}`,
      ),
    ).sort()) + JSON.stringify([...activeIds].sort());
    if (!dormitoryReservationCache.has(key)) {
      dormitoryReservationCache.set(key, getRiicReservedDormitorySupportOperatorIds({
        selectedEntries: entries, ownedOperators, layoutData, claimedOperatorIds: activeIds,
      }));
    }
    return dormitoryReservationCache.get(key);
  };
  const {
    bestPlan,
    complete: bestPlanIsComplete,
    incompleteCohorts,
    completePlanCount,
    candidatePlanCount,
    debug: plannerDebug,
  } = planRiicAutomaticRoomSelections({
    selectionCohorts,
    initiallyClaimedOperatorIds: [...normalizedControlCenterOperatorIds].filter(
      (charId) => charId !== recovery.targetOperatorId,
    ),
    beamLimit: selectionBeamLimit,
    optionLimit: selectionOptionLimit,
    representativeLimit: selectionRepresentativeLimit,
    selectionBatchSize,
    getOptionDiversityKey: ({ cohort, selectionKey, option }) =>
      `${cohort.key}:${selectionKey}:${option.candidateKey}`,
    getOptionProtectionKeys: ({ option }) =>
      getActiveRosterProtectionKeys(option?.materializedCandidate),
    getPlanProtectionKeys: getActiveRosterPlanProtectionKeys,
    getPlanDiversityKey: getRiicAutomaticPlanDiversityKey,
    getPlanPriorOperatorIds: getRiicAutomaticPlanPriorOperatorIds,
    resolveTeamOptions: ({
      cohort,
      selectionKey,
      claimedOperatorIds,
      fiammettaTargetStateIndexes,
      selectedCandidateKeys,
      plan,
    }) => {
      const teamIndex = Number(
        String(selectionKey || "").split(":").at(-1),
      );
      const staffingCohort =
        cohort.rotationSegments?.length > 0
          ? cohort
          : cohort.staffingCohort?.rotationSegments?.length > 0
            ? cohort.staffingCohort
          : cohort;
      const targetStateIndexes = getRiicFiammettaTeamStateIndexes(
        staffingCohort,
        teamIndex,
      );
      const priorSelectedEntries = (plan?.selections || []).map(
        (selection) => {
          const selectedTeamIndex = Number(
            selection?.option?.teamIndex ??
              String(selection?.selectionKey || "").split(":").at(-1),
          );
          return {
            groupId: selection?.slot?.groupId,
            scope: { roomType: selection?.slot?.facility },
            selectionKey: selection?.selectionKey,
            cohort:
              selection?.slot?.rotationSegments?.length > 0
                ? selection.slot
                : selection?.slot?.staffingCohort?.rotationSegments?.length > 0
                  ? selection.slot.staffingCohort
                : selection?.slot,
            teamIndex: selectedTeamIndex,
            candidate: {
              candidateScope: selection?.option?.materializedCandidate?.candidateScope,
              operatorIds:
                selection?.option?.materializedCandidate?.operatorIds || [],
            },
          };
        },
      );
      const activeOperatorIds = getRiicActiveOperatorIdsForStateIndexes({
        selectedEntries: priorSelectedEntries,
        stateIndexes: targetStateIndexes,
        baseActiveOperatorIdsByStateIndex:
          controlCenterActiveOperatorIdsByStateIndex,
        baseActiveOperatorIds:
          targetStateIndexes.length === 0 &&
          controlCenterSegments.length === 0
            ? [...normalizedControlCenterOperatorIds]
            : [],
      });
      const activeOperatorIdsByScope = buildRiicActiveOperatorIdsByScopeForStateIndexes({
        selectedEntries: priorSelectedEntries,
        stateIndexes: targetStateIndexes,
      });
      // 支援必须覆盖整个贸易班次；爱丽丝在其中任一状态工作时都不能按完整加成估算。
      if (
        cohort.facility === "trading" &&
        !activeOperatorIds.includes("char_338_iris") &&
        targetStateIndexes.some((stateIndex) =>
          getRiicActiveOperatorIdsForStateIndexes({
            selectedEntries: priorSelectedEntries,
            stateIndexes: [stateIndex],
            baseActiveOperatorIdsByStateIndex:
              controlCenterActiveOperatorIdsByStateIndex,
          }).includes("char_338_iris"),
        )
      ) {
        activeOperatorIds.push("char_338_iris");
      }

      const candidates = cohort.candidates || [];
      const hasDormitory = (layoutData?.facilities || []).some(
        (facility) => facility?.facilityType === "dormitory",
      );
      const overlappingSelections = (plan?.selections || []).filter((selection, index) => {
        const entry = priorSelectedEntries[index];
        const stateIndexes = getRiicFiammettaTeamStateIndexes(entry.cohort, entry.teamIndex);
        return targetStateIndexes.length === 0 || stateIndexes.length === 0 ||
          targetStateIndexes.some((stateIndex) => stateIndexes.includes(stateIndex));
      });
      const overlappingEntries = priorSelectedEntries.filter((_, index) =>
        overlappingSelections.includes(plan.selections[index]),
      );
      const priorFallbackIds = overlappingSelections.flatMap((selection) =>
        (selection?.option?.materializedCandidate?.fallback?.operators || [])
          .map((operator) => operator.charId),
      );
      const candidateOptions = candidates
        .flatMap((candidate, candidateIndex) => {
          const candidateEntry = { scope: { roomType: cohort.facility }, candidate };
          const reservedDormitoryOperatorIds = hasDormitory
            ? getDormitoryReservations([...overlappingEntries, candidateEntry], activeOperatorIds)
            : [];
          if (priorFallbackIds.some((operatorId) => reservedDormitoryOperatorIds.includes(operatorId))) {
            return [];
          }
          if (runtimeDebug) {
            runtimeDebug.fallbackInvocationCount += 1;
          }
          reportRuntimeDebug("L70_FALLBACK", {
            force: runtimeDebug?.fallbackInvocationCount === 1,
            currentGroupIndex:
              planningGroups.findIndex((group) => group.id === cohort.groupId) +
              1,
            currentGroupId: cohort.groupId,
            currentGroupLabel:
              planningGroups.find((group) => group.id === cohort.groupId)
                ?.label || cohort.groupId,
            currentCohortId: cohort.cohortId,
            currentSelectionKey: selectionKey,
            currentCandidateIndex: candidateIndex + 1,
            currentCandidateCount: candidates.length,
            currentCandidateKey: candidate?.key || "",
            currentCandidateName:
              candidate?.name || candidate?.key || "",
          });
          const options = getAutomaticRoomTeamOptions({
              candidate,
              selectionKey,
              controlCenterOperatorIds: normalizedControlCenterOperatorIds,
              controlCenterRuntimeContext,
              fallbackPlanLimit,
              claimedOperatorIds,
              activeOperatorIds,
              activeOperatorIdsByScope,
              activeStateIndexes: targetStateIndexes,
              staffingRotationSegments: staffingCohort.rotationSegments || [],
              fiammettaTargetStateIndexes,
              fiammettaRecovery: {
                ...recovery,
                cohort: cohort.staffingCohort,
                teamIndex,
                stateIndexesBySelectionKey: {
                  [selectionKey]: targetStateIndexes,
                },
              },
              ownedOperators,
              selectedCandidateKeys,
              teamIndex,
              facility: cohort.facility,
              idleFillOperators,
              reservedPowerOperatorId,
              reservedDormitoryOperatorIds,
              automationRuntimeContext: getAutomationRuntimeContext({
                layoutData,
                ownedOperators,
                powerSupportReserved: Boolean(reservedPowerOperatorId),
              }),
              fallbackPlanCache,
              onFallbackPlanCache: (cacheResult) => {
                if (!runtimeDebug) {
                  return;
                }
                if (cacheResult?.hit) {
                  runtimeDebug.fallbackCacheHitCount += 1;
                } else {
                  runtimeDebug.fallbackCacheMissCount += 1;
                }
              },
              reportProgress,
            });
          if (runtimeDebug) {
            runtimeDebug.processedCandidateCount += 1;
            runtimeDebug.fallbackPlanCount += options.length;
          }
          reportRuntimeDebug("L70_FALLBACK", {
            currentGroupIndex:
              planningGroups.findIndex((group) => group.id === cohort.groupId) +
              1,
            currentGroupId: cohort.groupId,
            currentGroupLabel:
              planningGroups.find((group) => group.id === cohort.groupId)
                ?.label || cohort.groupId,
            currentCohortId: cohort.cohortId,
            currentSelectionKey: selectionKey,
            currentCandidateIndex: candidateIndex + 1,
            currentCandidateCount: candidates.length,
            currentCandidateKey: candidate?.key || "",
            currentCandidateName:
              candidate?.name || candidate?.key || "",
          });
          return hasDormitory ? options.filter((option) => {
            const optionIds = option.materializedCandidate?.operatorIds || [];
            const reservedIds = getDormitoryReservations([
              ...overlappingEntries, { ...candidateEntry, candidate: option.materializedCandidate },
            ], optionIds.includes("char_338_iris")
              ? [...activeOperatorIds, "char_338_iris"]
              : activeOperatorIds);
            return ![...priorFallbackIds, ...(option.materializedCandidate?.fallback?.operators || []).map((operator) => operator.charId)]
              .some((operatorId) => reservedIds.includes(operatorId));
          }) : options;
        })
        .sort(
          (left, right) =>
            right.rankingValue - left.rankingValue ||
            left.key.localeCompare(right.key, "en"),
        )
      return candidateOptions;
    },
    evaluatePlan: (plan) => {
      const states = createRiicPlanRosterStates({ plan, controlCenterSegments });
      const activeRosterEffects = evaluateRiicActiveRosterPlanEffects({ states, ownedOperators });
      plan.activeRosterEffects = activeRosterEffects;

      // 搜索时用挂件优先级保留候选。配队完成后，这部分分数以实际可停靠的增益为上限。
      let hangerPriority = plan.selectionPriority;
      if (hangerPriority > 0 && plan.selections.length === requiredTeamCount) {
        addProjectedSupportOperators({ states, layoutData, ownedOperators, idleFillOperators });
        const projected = evaluateRiicActiveRosterPlanEffects({ states, ownedOperators });
        hangerPriority = Math.min(hangerPriority, projected.rankingBonus - activeRosterEffects.rankingBonus);
      }

      return (
        Number(plan.baseRankingValue || 0) +
        Number(activeRosterEffects.rankingBonus || 0) +
        hangerPriority +
        Number(activeRosterEffects.sameShiftPriority?.rankingCorrection || 0)
      );
    },
    collectDebug: collectPlanningDebug,
    onOptionsResolved: collectPlanningDebug
      ? ({
          roundIndex,
          parentPlanKey,
          cohort,
          selectionKey,
          options,
        }) => {
          plannerOptionTraces.push({
            roundIndex,
            parentPlanKey,
            groupId: cohort.groupId,
            cohortId: cohort.cohortId,
            selectionKey,
            optionCount: options.length,
            options: options.slice(0, 12).map((item) => ({
              key: item.key,
              candidateName: item.materializedCandidate?.name || "",
              operatorIds: item.materializedCandidate?.operatorIds || [],
              activeStateIndexes: item.activeStateIndexes || [],
              staffingTeamIndex: item.staffingTeamIndex,
              staffingRotationSegments: item.staffingRotationSegments || [],
              activeOperatorIds: item.activeOperatorIds || [],
              activeRosterPriority: item.activeRosterPriority || null,
              fallbackPlanScore: Number(item.fallbackPlan?.score || 0),
              rankingValue: Number(item.rankingValue || 0),
            })),
          });
        }
      : null,
    onOptionEvaluated: collectPlanningDebug
      ? ({
          roundIndex,
          parentPlanKey,
          cohort,
          selectionKey,
          option,
          status,
          reason,
          claimedOperatorId,
          fiammettaStateIndex,
        }) => {
          plannerOptionEvaluations.push({
            roundIndex,
            parentPlanKey,
            groupId: cohort.groupId,
            cohortId: cohort.cohortId,
            selectionKey,
            optionKey: option.key,
            status,
            reason: reason || "",
            claimedOperatorId: claimedOperatorId || "",
            fiammettaStateIndex:
              fiammettaStateIndex === undefined ? null : fiammettaStateIndex,
          });
        }
      : null,
  });
  const selections = {};
  const fallbackOperatorIdBySlotKeyByGroup = {};
  const selectedRoomTeams = [];
  const incompleteGroupIds = (incompleteCohorts || [])
    .map((cohort) => String(cohort?.groupId || "").trim())
    .filter(Boolean);

  for (const { slot, selectionKey, option } of bestPlan?.selections || []) {
    selections[slot.groupId] = {
      ...selections[slot.groupId],
      [slot.cohortId]: [
        ...(selections[slot.groupId]?.[slot.cohortId] || []),
        option.candidateKey,
      ],
    };
    const operatorIdBySlotKey = option.fallbackPlan?.operatorIdBySlotKey || {};
    if (Object.keys(operatorIdBySlotKey).length > 0) {
      fallbackOperatorIdBySlotKeyByGroup[slot.groupId] = {
        ...(fallbackOperatorIdBySlotKeyByGroup[slot.groupId] || {}),
        ...operatorIdBySlotKey,
      };
    }
    selectedRoomTeams.push({
      groupId: slot.groupId,
      cohortId: slot.cohortId,
      selectionKey,
      teamIndex: Number(String(selectionKey || "").split(":").at(-1)),
      facility: slot.facility,
      product: slot.candidateProduct || "all",
      operatorIds: [
        ...(option.materializedCandidate?.operatorIds || []),
      ],
    });
  }

  reportRuntimeDebug("L70_COMPLETE", {
    force: true,
    status: "completed",
    currentGroupIndex: planningGroups.length,
    currentGroupId: "",
    currentGroupLabel: "",
    currentCohortId: "",
    currentSelectionKey: "",
    currentCandidateIndex: 0,
    currentCandidateCount: 0,
    currentCandidateKey: "",
    currentCandidateName: "",
  });

  return {
    selections,
    fallbackOperatorIdBySlotKeyByGroup,
    selectedRoomTeams,
    unavailableGroups: [
      ...unavailableStateGroupIds,
      ...incompleteGroupIds,
    ]
      .map((groupId) => groupLabelById.get(groupId) || groupId)
      .filter(
        (groupLabel, index, labels) => labels.indexOf(groupLabel) === index,
      ),
    debug: {
      planningOrder: planningGroups.map((group) => ({
        id: group.id,
        label: group.label || group.id,
        facility: group.facility,
      })),
      selectionCohorts: selectionCohorts.map((cohort) => ({
        groupId: cohort.groupId,
        cohortId: cohort.cohortId,
        facility: cohort.facility,
        teamCount: cohort.teamCount,
        candidateCount: cohort.candidates.length,
      })),
      bestPlan: bestPlan
        ? {
            complete: bestPlanIsComplete,
            completePlanCount,
            candidatePlanCount,
            incompleteCohorts,
            baseRankingValue: Number(bestPlan.baseRankingValue || 0),
            rankingValue: Number(bestPlan.rankingValue || 0),
            activeRosterEffects: bestPlan.activeRosterEffects || null,
            sameShiftPriority:
              bestPlan.activeRosterEffects?.sameShiftPriority || null,
            selections: bestPlan.selections.map(({ slot, option }) => ({
              groupId: slot.groupId,
              cohortId: slot.cohortId,
              facility: slot.facility,
              candidateKey: option.candidateKey,
              candidateName: option.materializedCandidate?.name || "",
              operatorIds: option.materializedCandidate?.operatorIds || [],
              fallbackOperatorIds:
                option.materializedCandidate?.fallback?.fallbackOperatorIds ||
                [],
              automationCalculation:
                option.materializedCandidate?.automationCalculation || null,
            })),
          }
        : null,
      selectionDiagnostics: collectPlanningDebug
        ? createAutomaticSelectionDiagnostics({
            selections: bestPlan?.selections,
            plannerDebug,
            plannerOptionTraces,
            plannerOptionEvaluations,
          })
        : [],
      batchDiagnostics: collectPlanningDebug
        ? plannerDebug?.planningBatches || []
        : [],
      runtime: runtimeDebug
        ? {
            ...runtimeDebug,
          }
        : null,
    },
  };
}
