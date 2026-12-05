import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  server: {
    middlewareMode: true,
  },
  appType: "custom",
});

try {
  const {
    createRiicFallbackEstimate,
    createRiicRoomGroupFallbackPlan,
    createRiicRoomGroupFallbackPlanAlternatives,
    getRiicFallbackPreviewOperators,
    getRiicFallbackPreviewTotalPercent,
  } = await vite.ssrLoadModule("/src/utils/riic/l63-fallback.js");
  const {
    planRiicAutomaticRoomSelections,
  } = await vite.ssrLoadModule("/src/utils/riic/l70-selection-planner.js");
  const {
    buildRiicAutomaticRoomGroupSelections,
    getRiicAutomaticPlanDiversityKey,
    getRiicAutomaticPlanPriorOperatorIds,
  } = await vite.ssrLoadModule("/src/utils/riic/l70-automatic-room-selection.js");
  const {
    buildRiicTailFillResult,
    getRiicIdleFillOperators,
  } = await vite.ssrLoadModule("/src/utils/riic/l71-idle-fill.js");
  const {
    getRiicRoomGroupStaffingRequirement,
  } = await vite.ssrLoadModule("/src/utils/riic/l60-staffing.js");
  const {
    materializeRiicRoomTeamCandidate,
  } = await vite.ssrLoadModule("/src/utils/riic/l62-room-team-materializer.js");
  const {
    getRiicAutomationOperatorLayer3Bonus,
  } = await vite.ssrLoadModule("/src/utils/riic/l62-automation-calculation.js");
  const {
    getRiicLayer3OperatorLocalBonus,
  } = await vite.ssrLoadModule("/src/utils/riic/l30-rules.js");
  const {
    getRiicRuntimeCandidateRankingValue,
  } = await vite.ssrLoadModule("/src/utils/riic/l60-candidate-ranking.js");
  const {
    applyRiicActiveRosterFallbackOperatorEffects,
    evaluateRiicActiveRosterPlanEffects,
  } = await vite.ssrLoadModule("/src/utils/riic/l65-active-roster-effects.js");
  const {
    applyRiicActiveRosterPreviewEffects,
  } = await vite.ssrLoadModule("/src/utils/riic/P12-active-roster-core.js");
  const {
    settleRiicMaaScheduleEfficiency,
  } = await vite.ssrLoadModule(
    "/src/utils/riic/l79-preview-efficiency-settlement.js",
  );

  const manualEntry = {
    groupId: "office",
    selectionKey: "office:0",
    candidate: {
      key: "office",
      fallback: {
        count: 1,
        idleCandidateOperators: [
          { charId: "hanger", name: "挂件" },
          { charId: "other", name: "其他" },
        ],
      },
    },
  };
  const manualPlanOptions = {
    selectedEntries: [manualEntry],
    preferredOperatorIdsBySelectionKey: { "office:0": ["hanger"] },
    allowAutomaticFill: false,
  };
  assert.deepEqual(
    createRiicRoomGroupFallbackPlan(manualPlanOptions).selectedOperatorIds,
    ["hanger"],
    "自动队列应继续优先安排挂件",
  );
  assert.deepEqual(
    createRiicRoomGroupFallbackPlan({
      ...manualPlanOptions,
      preserveManualSelection: true,
    }).selectedOperatorIds,
    [],
    "手动移出挂件后应保留空位",
  );
  assert.deepEqual(
    createRiicRoomGroupFallbackPlan({
      ...manualPlanOptions,
      preserveManualSelection: true,
      preferredOperatorIdBySlotKey: { "office:0:fallback:0": "other" },
    }).selectedOperatorIds,
    ["other"],
    "手动选择的闲置干员不应被挂件替换",
  );

  const seesRoster = [
    { charId: "char_4217_makoto", name: "结城理", elite: 2, level: 1 },
    { charId: "char_4218_aigis", name: "埃癸斯", elite: 0, level: 1 },
    { charId: "char_4219_yukari", name: "岳羽由加莉", elite: 0, level: 1 },
    { charId: "char_4220_kormr", name: "虎狼丸", elite: 0, level: 1 },
  ];
  const makotoFallbackCandidate = {
    candidateScope: { roomType: "manufacture", product: "experience" },
    operatorIds: [],
  };
  for (const product of ["experience", "gold"]) {
    const [makoto] = applyRiicActiveRosterFallbackOperatorEffects({
      candidate: {
        ...makotoFallbackCandidate,
        candidateScope: { roomType: "manufacture", product },
      },
      fallbackOperators: [
        { charId: "char_4217_makoto", name: "结城理", percent: 20 },
      ],
      ownedOperators: seesRoster,
      activeOperatorIds: seesRoster.map((operator) => operator.charId),
    });
    assert.equal(makoto.effectivePercent, 40);
    assert.equal(makoto.activeRosterBonusPercent, 20);
  }
  const [soloMakoto] = applyRiicActiveRosterFallbackOperatorEffects({
    candidate: makotoFallbackCandidate,
    fallbackOperators: [
      { charId: "char_4217_makoto", name: "结城理", percent: 20 },
    ],
    ownedOperators: [seesRoster[0]],
    activeOperatorIds: ["char_4217_makoto"],
  });
  assert.equal(soloMakoto.effectivePercent, 25);
  const previewWithSees = applyRiicActiveRosterPreviewEffects({
    preview: {
      states: [
        {
          durationHours: 12,
          rooms: [
            {
              key: "manufacture:experience:1",
              facility: "manufacture",
              product: "experience",
              efficiency: 100,
              efficiencyMetrics: { actual: { status: "calculated" } },
              operators: [{ charId: "char_4217_makoto" }],
            },
            {
              key: "power:1",
              facility: "power",
              product: "all",
              efficiencyMetrics: { actual: { status: "calculated" } },
              operators: [{ charId: "char_4218_aigis" }],
            },
            {
              key: "hire:1",
              facility: "hire",
              product: "all",
              efficiencyMetrics: { actual: { status: "calculated" } },
              operators: [{ charId: "char_4219_yukari" }],
            },
            {
              key: "meeting:1",
              facility: "meeting",
              product: "all",
              efficiencyMetrics: { actual: { status: "calculated" } },
              operators: [{ charId: "char_4220_kormr" }],
            },
          ],
        },
      ],
    },
    ownedOperators: seesRoster,
  });
  assert.equal(
    previewWithSees.states[0].rooms[0].activeRosterBonusPercent,
    20,
  );
  assert.equal(previewWithSees.states[0].rooms[0].efficiency, 120);

  const powerPreview = (sourceFacility, sourceProduct = "experience") => ({
    states: [
      {
        durationHours: 12,
        rooms: [
          {
            key: "power:0",
            facility: "power",
            product: "all",
            efficiency: 115,
            efficiencyMetrics: {
              actual: { status: "calculated", value: 115 },
            },
            operators: [{ charId: "char_4218_aigis" }],
          },
          ...(sourceFacility
            ? [
                {
                  key: `${sourceFacility}:0`,
                  facility: sourceFacility,
                  product: sourceProduct,
                  efficiency: 100,
                  efficiencyMetrics: {
                    actual: { status: "calculated", value: 100 },
                  },
                  operators: [{ charId: "char_4217_makoto" }],
                },
              ]
            : []),
        ],
      },
    ],
  });

  assert.equal(
    applyRiicActiveRosterPreviewEffects({
      preview: powerPreview(""),
      ownedOperators: seesRoster,
    }).states[0].rooms[0].efficiency,
    115,
  );
  for (const product of ["experience", "gold"]) {
    const settled = applyRiicActiveRosterPreviewEffects({
      preview: powerPreview("manufacture", product),
      ownedOperators: seesRoster,
    });
    assert.equal(settled.states[0].rooms[0].efficiency, 120);
    assert.equal(settled.states[0].rooms[0].activeRosterBonusPercent, 5);
  }
  assert.equal(
    applyRiicActiveRosterPreviewEffects({
      preview: powerPreview("trading"),
      ownedOperators: seesRoster,
    }).states[0].rooms[0].efficiency,
    115,
  );

  const offsetPreview = applyRiicActiveRosterPreviewEffects({
    preview: {
      states: [
        powerPreview("manufacture").states[0],
        powerPreview("trading").states[0],
      ],
    },
    ownedOperators: seesRoster,
  });
  assert.deepEqual(
    offsetPreview.states.map((state) => state.rooms[0].efficiency),
    [120, 115],
  );

  const createPlanSelection = ({
    groupId,
    roomType,
    product,
    operatorIds,
    activeFirst,
  }) => ({
    slot: {
      groupId,
      cohortId: `${groupId}:0`,
      staffingCohort: {
        rotationSegments: [
          {
            durationHours: 12,
            activeTeamIndexes: activeFirst ? [0] : [1],
          },
          {
            durationHours: 12,
            activeTeamIndexes: activeFirst ? [1] : [0],
          },
        ],
      },
    },
    option: {
      teamIndex: 0,
      materializedCandidate: {
        candidateScope: { roomType, product },
        operatorIds,
      },
    },
  });
  const evaluateCrossPlan = ({
    sourceRoomType = "manufacture",
    sourceProduct = "experience",
    sourceActiveFirst = true,
  } = {}) =>
    evaluateRiicActiveRosterPlanEffects({
      plan: {
        selections: [
          createPlanSelection({
            groupId: "makoto-source",
            roomType: sourceRoomType,
            product: sourceProduct,
            operatorIds: ["char_4217_makoto"],
            activeFirst: sourceActiveFirst,
          }),
          createPlanSelection({
            groupId: "aigis-target",
            roomType: "power",
            product: "all",
            operatorIds: ["char_4218_aigis"],
            activeFirst: true,
          }),
        ],
      },
      ownedOperators: seesRoster,
    });
  const overlappingPlanEffects = evaluateCrossPlan();
  const overlappingCrossEffect = overlappingPlanEffects.summaries.find(
    (summary) => summary.ruleId === "aigis-power-makoto-manufacture",
  );
  assert.equal(overlappingCrossEffect?.expectedBonusPercent, 5);
  assert.equal(overlappingPlanEffects.rankingBonus, 15);
  assert.equal(
    evaluateCrossPlan({ sourceProduct: "gold" }).summaries.find(
      (summary) => summary.ruleId === "aigis-power-makoto-manufacture",
    )?.expectedBonusPercent,
    5,
  );
  assert.equal(
    evaluateCrossPlan({ sourceRoomType: "trading" }).summaries.find(
      (summary) => summary.ruleId === "aigis-power-makoto-manufacture",
    )?.expectedBonusPercent,
    0,
  );
  assert.equal(
    evaluateCrossPlan({ sourceRoomType: "control" }).summaries.find(
      (summary) => summary.ruleId === "aigis-power-makoto-manufacture",
    )?.expectedBonusPercent,
    0,
  );
  assert.equal(
    evaluateCrossPlan({ sourceActiveFirst: false }).summaries.find(
      (summary) => summary.ruleId === "aigis-power-makoto-manufacture",
    )?.expectedBonusPercent,
    0,
  );

  const settlementWithCrossFacilityEffect = settleRiicMaaScheduleEfficiency({
    schedule: {
      plans: [
        {
          duration: 1440,
          rooms: {
            manufacture: [
              {
                level: 3,
                product: "Battle Record",
                operators: ["结城理"],
              },
            ],
            power: [
              {
                level: 3,
                operators: ["埃癸斯"],
              },
            ],
          },
        },
      ],
    },
    operatorProfiles: seesRoster,
  });
  assert.equal(
    settlementWithCrossFacilityEffect.states[0].rooms.find(
      (room) => room.facility === "power",
    )?.efficiency,
    120,
  );
  const settlementWithOffsetCrossFacilityEffect =
    settleRiicMaaScheduleEfficiency({
      schedule: {
        plans: [
          {
            duration: 720,
            rooms: {
              manufacture: [
                {
                  level: 3,
                  product: "Battle Record",
                  operators: ["结城理"],
                },
              ],
              power: [{ level: 3, operators: ["埃癸斯"] }],
            },
          },
          {
            duration: 720,
            rooms: {
              manufacture: [],
              power: [{ level: 3, operators: ["埃癸斯"] }],
            },
          },
        ],
      },
      operatorProfiles: seesRoster,
    });
  assert.deepEqual(
    settlementWithOffsetCrossFacilityEffect.states.map(
      (state) =>
        state.rooms.find((room) => room.facility === "power")?.efficiency,
    ),
    [120, 115],
  );

  const settlementWithWaaiFuTeammateProduction =
    settleRiicMaaScheduleEfficiency({
      schedule: {
        plans: [
          {
            duration: 1440,
            rooms: {
              manufacture: [
                {
                  level: 3,
                  product: "Battle Record",
                  operators: ["结城理", "罗比菈塔", "槐琥"],
                },
              ],
              power: [{ level: 3, operators: ["埃癸斯"] }],
            },
          },
        ],
      },
      operatorProfiles: [
        ...seesRoster,
        { charId: "char_484_robrta", elite: 1, level: 60 },
        { charId: "char_243_waaifu", elite: 2, level: 50 },
      ],
    });
  const waaiFuManufactureRoom =
    settlementWithWaaiFuTeammateProduction.states[0].rooms.find(
      (room) => room.facility === "manufacture",
    );
  assert.equal(waaiFuManufactureRoom?.activeRosterBonusPercent, 10);
  assert.equal(
    waaiFuManufactureRoom?.efficiencyMetrics?.actual?.breakdown
      ?.roomStateCalculation?.productionBonusPercent,
    40,
  );
  assert.equal(waaiFuManufactureRoom?.efficiency, 198);

  // 补位方案数量受限时，不能让已排在其他班次的干员挤掉仍可使用的干员。
  const rotatingFallbackOperators = ["first", "second", "third", "fourth"].map(
    (name, index) => ({ charId: name, name, percent: 40 - index * 10 }),
  );
  const selectRotatingFallbackTeams = ({
    operators = rotatingFallbackOperators,
    shiftMode = "twice",
    twoShiftRotationMode = "maa",
    stationCount = 1,
    ...options
  } = {}) => {
    const { cohorts } = getRiicRoomGroupStaffingRequirement({
      stations: Array.from({ length: stationCount }, () => ({
        stationLevel: 3,
        slotCount: 1,
      })),
      roomType: "power",
      shiftMode,
      twoShiftRotationMode,
    });
    return buildRiicAutomaticRoomGroupSelections({
      groups: [
        { id: "rotating-power", label: "rotating power", facility: "power" },
      ],
      candidateStatesByGroupId: {
        "rotating-power": {
          status: "ready",
          cohorts: cohorts.map((cohort) => ({
            ...cohort,
            candidates: Array.from({ length: cohort.teamCount }, (_, index) => ({
              key: `${cohort.id}:fallback-${index}`,
              candidateScope: { roomType: "power", product: "all" },
              operatorIds: [],
              corePercent: 100,
              fallback: { count: 1, candidateOperators: operators },
            })),
          })),
        },
      },
      selectionBeamLimit: 1,
      selectionOptionLimit: 1,
      selectionRepresentativeLimit: 1,
      fallbackPlanLimit: 1,
      collectPlanningDebug: true,
      ...options,
    });
  };
  for (const [shiftMode, twoShiftRotationMode] of [
    ["once", "maa"],
    ["twice", "maa"],
    ["twice", "manual"],
    ["threeTimes", "manual"],
  ]) {
    const selected = selectRotatingFallbackTeams({
      shiftMode,
      twoShiftRotationMode,
    });
    assert.deepEqual(
      selected.unavailableGroups,
      [],
      `${shiftMode}/${twoShiftRotationMode}`,
    );
    const operatorIds = selected.selectedRoomTeams.flatMap(
      (team) => team.operatorIds,
    );
    assert.equal(new Set(operatorIds).size, operatorIds.length);
  }
  const controlReservedSelection = selectRotatingFallbackTeams({
    controlCenterOperatorIds: ["first"],
    controlCenterSegments: [
      { index: 0, durationHours: 12, operatorIds: [] },
      { index: 1, durationHours: 12, operatorIds: ["first"] },
    ],
  });
  assert.deepEqual(controlReservedSelection.unavailableGroups, []);
  assert.deepEqual(
    controlReservedSelection.selectedRoomTeams.flatMap((team) => team.operatorIds),
    ["second", "third"],
    "中枢已占用干员在其休息班次也不能挤掉可用的生产补位",
  );
  assert.deepEqual(
    selectRotatingFallbackTeams({
      operators: rotatingFallbackOperators.slice(0, 1),
    }).unavailableGroups,
    ["rotating power"],
    "实际缺人时不能重复使用普通干员来伪装排满",
  );
  const recovery = { enabled: true, targetOperatorId: "first" };
  const recoverySelection = selectRotatingFallbackTeams({
    operators: rotatingFallbackOperators.slice(0, 1),
    fiammettaRecovery: recovery,
  });
  assert.deepEqual(recoverySelection.unavailableGroups, []);
  assert.deepEqual(
    recoverySelection.selectedRoomTeams.flatMap((team) => team.operatorIds),
    ["first", "first"],
    "菲亚梅塔恢复目标仍可在不重叠班次复用",
  );
  const parallelRecoverySelection = selectRotatingFallbackTeams({
    stationCount: 2,
    operators: rotatingFallbackOperators.slice(0, 3),
    fiammettaRecovery: recovery,
    fallbackPlanLimit: 4,
  });
  assert.deepEqual(parallelRecoverySelection.unavailableGroups, []);
  const parallelStaffing = getRiicRoomGroupStaffingRequirement({
    stations: Array.from({ length: 2 }, () => ({ stationLevel: 3, slotCount: 1 })),
    roomType: "power",
    shiftMode: "twice",
    twoShiftRotationMode: "maa",
  });
  for (const segment of parallelStaffing.cohorts[0].rotationSegments) {
    assert.equal(
      parallelRecoverySelection.selectedRoomTeams.filter(
        (team) =>
          team.operatorIds.includes("first") &&
          segment.activeTeamIndexes.includes(team.teamIndex),
      ).length,
      1,
      "恢复目标不能在同一班次进入两个房间",
    );
  }

  const automaticCrossInput = {
    groups: [
      {
        id: "automatic-manufacture",
        label: "automatic manufacture",
        facility: "manufacture",
        candidateProduct: "experience",
      },
      {
        id: "automatic-power",
        label: "automatic power",
        facility: "power",
        candidateProduct: "all",
      },
    ],
    candidateStatesByGroupId: {
      "automatic-manufacture": {
        status: "ready",
        cohorts: [
          {
            id: "manufacture:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "automatic-makoto",
                candidateScope: {
                  roomType: "manufacture",
                  product: "experience",
                },
                operatorIds: ["char_4217_makoto"],
                corePercent: 120,
                localBonusPercent: 20,
                fallback: { count: 0, candidateOperators: [] },
              },
            ],
          },
        ],
      },
      "automatic-power": {
        status: "ready",
        cohorts: [
          {
            id: "power:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "automatic-aigis",
                candidateScope: { roomType: "power", product: "all" },
                operatorIds: ["char_4218_aigis"],
                corePercent: 115,
                localBonusPercent: 15,
                fallback: { count: 0, candidateOperators: [] },
              },
            ],
          },
        ],
      },
    },
    ownedOperators: seesRoster,
    selectionBeamLimit: 8,
    selectionOptionLimit: 8,
    selectionRepresentativeLimit: 8,
    fallbackPlanLimit: 4,
    collectPlanningDebug: true,
  };
  const automaticCrossSelection = buildRiicAutomaticRoomGroupSelections(automaticCrossInput);
  assert.deepEqual(automaticCrossSelection.unavailableGroups, []);
  assert.equal(
    automaticCrossSelection.debug.bestPlan.activeRosterEffects.rankingBonus,
    15,
  );
  assert.equal(
    automaticCrossSelection.debug.bestPlan.baseRankingValue,
    35,
    "候选基础分只包含结城理和埃癸斯各自的基础效率",
  );
  assert.equal(
    automaticCrossSelection.debug.bestPlan.rankingValue,
    50,
    "跨设施联动只由整表在岗效果计分一次",
  );
  for (const [ordinaryBonus, expectedId] of [
    [26, "ordinary-power"],
    [24, "char_4218_aigis"],
  ]) {
    const competingInput = structuredClone(automaticCrossInput);
    competingInput.candidateStatesByGroupId["automatic-power"].cohorts[0].candidates.push({
      key: "ordinary-power",
      candidateScope: { roomType: "power", product: "all" },
      operatorIds: ["ordinary-power"],
      corePercent: 100 + ordinaryBonus,
      localBonusPercent: ordinaryBonus,
      fallback: { count: 0, candidateOperators: [] },
    });
    const selected = buildRiicAutomaticRoomGroupSelections(competingInput);
    assert.deepEqual(
      selected.selectedRoomTeams.find((team) => team.groupId === "automatic-power")?.operatorIds,
      [expectedId],
      "比较实际联动后，应选整体评分更高的发电站候选",
    );
  }
  for (const [hasRoom, idleRoster, capacities, expectedId] of [
    [false, seesRoster, null, "ordinary-power"],
    [true, seesRoster.slice(0, 2), null, "ordinary-power"],
    [true, seesRoster, { processing: 0, training: 0 }, "ordinary-power"],
    [true, seesRoster, { processing: 0, training: 1 }, "char_4218_aigis"],
    [true, seesRoster, null, "char_4218_aigis"],
  ]) {
    const competingInput = structuredClone(automaticCrossInput);
    competingInput.layoutData = {
      facilities: hasRoom ? [{ facilityType: "processing", stationLevel: 3 }] : [],
      ...(capacities ? { supportRoomCapacities: capacities } : {}),
    };
    competingInput.idleFillOperators = getRiicIdleFillOperators({ roster: idleRoster });
    competingInput.candidateStatesByGroupId["automatic-power"].cohorts[0].candidates.push({
      key: "ordinary-power",
      candidateScope: { roomType: "power", product: "all" },
      operatorIds: ["ordinary-power"],
      corePercent: 126,
      localBonusPercent: 26,
      fallback: { count: 0, candidateOperators: [] },
    });
    const selected = buildRiicAutomaticRoomGroupSelections(competingInput);
    assert.deepEqual(
      selected.selectedRoomTeams.find((team) => team.groupId === "automatic-power")?.operatorIds,
      [expectedId],
      "只有存在空闲挂件和辅助设施时才预估额外停靠收益",
    );
  }
  const twoParkingSlots = buildRiicAutomaticRoomGroupSelections({
    ...automaticCrossInput,
    layoutData: { supportRoomCapacities: { processing: 0, training: 2 } },
    idleFillOperators: getRiicIdleFillOperators({ roster: seesRoster }),
  });
  assert.equal(twoParkingSlots.debug.bestPlan.rankingValue, 55,
    "两个训练位的预计收益不能把一名已选挂件的 5 点优先级翻倍");
  const fullHangerInput = structuredClone(automaticCrossInput);
  fullHangerInput.layoutData = {
    facilities: [{ facilityType: "processing", stationLevel: 3 }],
  };
  fullHangerInput.idleFillOperators = getRiicIdleFillOperators({ roster: seesRoster });
  fullHangerInput.controlCenterOperatorIds = ["char_4219_yukari", "char_4220_kormr"];
  fullHangerInput.controlCenterSegments = [
    { index: 0, durationHours: 12, operatorIds: fullHangerInput.controlCenterOperatorIds },
    { index: 1, durationHours: 12, operatorIds: [] },
  ];
  const fullHangerSelection = buildRiicAutomaticRoomGroupSelections(fullHangerInput);
  assert.equal(
    fullHangerSelection.debug.bestPlan.baseRankingValue,
    35,
    "在岗挂件已达到上限时不应再预估额外停靠收益",
  );
  const partlyBusyInput = structuredClone(automaticCrossInput);
  partlyBusyInput.layoutData = {
    facilities: [{ facilityType: "processing", stationLevel: 3 }],
  };
  partlyBusyInput.idleFillOperators = getRiicIdleFillOperators({ roster: seesRoster.slice(0, 3) });
  partlyBusyInput.controlCenterOperatorIds = ["char_4219_yukari"];
  partlyBusyInput.controlCenterSegments = [
    { index: 0, durationHours: 12, operatorIds: ["char_4219_yukari"] },
    { index: 1, durationHours: 12, operatorIds: [] },
  ];
  for (const state of Object.values(partlyBusyInput.candidateStatesByGroupId)) {
    state.cohorts[0].rotationSegments[1].activeTeamIndexes = [0];
  }
  partlyBusyInput.candidateStatesByGroupId["automatic-power"].cohorts[0].candidates.push({
    key: "ordinary-power",
    candidateScope: { roomType: "power", product: "all" },
    operatorIds: ["ordinary-power"],
    corePercent: 126,
    localBonusPercent: 26,
    fallback: { count: 0, candidateOperators: [] },
  });
  const partlyBusySelection = buildRiicAutomaticRoomGroupSelections(partlyBusyInput);
  assert.deepEqual(
    partlyBusySelection.selectedRoomTeams.find((team) => team.groupId === "automatic-power")?.operatorIds,
    ["ordinary-power"],
    "挂件在任一重叠状态工作时，不能预估为整个班次都可停靠",
  );
  const reservedSupportInput = structuredClone(automaticCrossInput);
  reservedSupportInput.layoutData = {
    facilities: [{ facilityType: "processing", stationLevel: 3 }],
    supportRoomCapacities: { processing: 1, training: 0 },
  };
  reservedSupportInput.ownedOperators.push(
    { charId: "char_4212_nasti", name: "娜斯提", elite: 2, level: 1 },
    { charId: "char_202_demkni", name: "塞雷娅", elite: 0, level: 1 },
  );
  reservedSupportInput.idleFillOperators = getRiicIdleFillOperators({
    roster: reservedSupportInput.ownedOperators,
  });
  reservedSupportInput.candidateStatesByGroupId["automatic-manufacture"].cohorts[0]
    .candidates[0].operatorIds.push("char_4212_nasti");
  const reservedSupportSelection = buildRiicAutomaticRoomGroupSelections(reservedSupportInput);
  assert.equal(
    reservedSupportSelection.debug.bestPlan.baseRankingValue,
    35,
    "加工站已为塞雷娅预留且训练室关闭时，不应预估额外停靠收益",
  );

  const laterSelectedHangerInput = structuredClone(automaticCrossInput);
  laterSelectedHangerInput.layoutData = {
    facilities: [{ facilityType: "processing", stationLevel: 3 }],
    supportRoomCapacities: { processing: 1, training: 0 },
  };
  laterSelectedHangerInput.idleFillOperators = getRiicIdleFillOperators({
    roster: seesRoster.slice(0, 3),
  });
  laterSelectedHangerInput.groups.push({
    id: "other-power", facility: "power", candidateProduct: "all",
  });
  laterSelectedHangerInput.candidateStatesByGroupId["other-power"] = {
    status: "ready",
    cohorts: [{
      id: "other-power:0", teamCount: 1,
      rotationSegments: [
        { durationHours: 12, activeTeamIndexes: [0] },
        { durationHours: 12, activeTeamIndexes: [1] },
      ],
      candidates: [{
        key: "yukari", candidateScope: { roomType: "power", product: "all" },
        operatorIds: ["char_4219_yukari"], corePercent: 110,
        localBonusPercent: 10, fallback: { count: 0, candidateOperators: [] },
      }],
    }],
  };
  const laterSelectedHanger = buildRiicAutomaticRoomGroupSelections(laterSelectedHangerInput);
  const powerStage = laterSelectedHanger.debug.selectionDiagnostics.find(
    (stage) => stage.groupId === "automatic-power",
  );
  assert.equal(powerStage.selected.planRankingValue, 55,
    "搜索时保留 S.E.E.S. 的 5 点选人优先级，埃癸斯的发电加成只结算一次");
  assert.equal(laterSelectedHanger.debug.bestPlan.baseRankingValue, 45);
  assert.equal(laterSelectedHanger.debug.bestPlan.rankingValue, 65,
    "预计挂件进入生产设施后，不应重复计算停靠收益");

  const laterReservedSupportInput = structuredClone(laterSelectedHangerInput);
  laterReservedSupportInput.groups[2].facility = "manufacture";
  laterReservedSupportInput.candidateStatesByGroupId["other-power"].cohorts[0].candidates[0] = {
    key: "nasti", candidateScope: { roomType: "manufacture", product: "experience" },
    operatorIds: ["char_4212_nasti"], corePercent: 110,
    localBonusPercent: 10, fallback: { count: 0, candidateOperators: [] },
  };
  laterReservedSupportInput.ownedOperators.push(
    { charId: "char_4212_nasti", name: "娜斯提", elite: 2, level: 1 },
    { charId: "char_202_demkni", name: "塞雷娅", elite: 0, level: 1 },
  );
  const laterReservedSupport = buildRiicAutomaticRoomGroupSelections(laterReservedSupportInput);
  assert.equal(laterReservedSupport.debug.bestPlan.rankingValue, 60,
    "后续选人预留了唯一辅助设施位置后，应撤销之前预计的停靠收益");

  const fullCycleHangerInput = structuredClone(automaticCrossInput);
  fullCycleHangerInput.layoutData = laterSelectedHangerInput.layoutData;
  fullCycleHangerInput.idleFillOperators = getRiicIdleFillOperators({
    roster: seesRoster.slice(0, 3),
  });
  for (const state of Object.values(fullCycleHangerInput.candidateStatesByGroupId)) {
    state.cohorts[0].rotationSegments[1].activeTeamIndexes = [0];
  }
  const fullCycleHanger = buildRiicAutomaticRoomGroupSelections(fullCycleHangerInput);
  assert.equal(fullCycleHanger.debug.bestPlan.baseRankingValue, 35);
  assert.equal(fullCycleHanger.debug.bestPlan.rankingValue, 52.5,
    "挂件只能停靠一个状态时，全天班次只应获得半天的平均收益");

  const lowRankActiveRosterOwners = createRiicRoomGroupFallbackPlanAlternatives({
    selectedEntries: [
      {
        selectionKey: "active-roster-owner:0",
        candidate: {
          key: "active-roster-owner-candidate",
          candidateScope: { roomType: "manufacture", product: "experience" },
          fallback: {
            count: 1,
            candidateOperators: [
              ...Array.from({ length: 20 }, (_, index) => ({
                charId: `ordinary-${index}`,
                name: `ordinary-${index}`,
                percent: 50,
              })),
              {
                charId: "char_4217_makoto",
                name: "结城理",
                percent: 20,
              },
            ],
          },
        },
      },
    ],
    ownedOperators: seesRoster,
    maxPlanCount: 1,
  });
  assert.ok(
    lowRankActiveRosterOwners.some((plan) =>
      plan.selectedOperatorIds.includes("char_4217_makoto"),
    ),
  );

  const automaticFallbackOwnerSelection = buildRiicAutomaticRoomGroupSelections({
    groups: [
      {
        id: "automatic-fallback-manufacture",
        label: "automatic fallback manufacture",
        facility: "manufacture",
        candidateProduct: "experience",
      },
      {
        id: "automatic-fallback-power",
        label: "automatic fallback power",
        facility: "power",
        candidateProduct: "all",
      },
    ],
    candidateStatesByGroupId: {
      "automatic-fallback-manufacture": {
        status: "ready",
        cohorts: [
          {
            id: "manufacture:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "automatic-fallback-makoto",
                candidateScope: {
                  roomType: "manufacture",
                  product: "experience",
                },
                operatorIds: [],
                corePercent: 100,
                fallback: {
                  count: 1,
                  candidateOperators: [
                    { charId: "ordinary-manufacture", percent: 50 },
                    {
                      charId: "char_4217_makoto",
                      name: "结城理",
                      percent: 20,
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
      "automatic-fallback-power": {
        status: "ready",
        cohorts: [
          {
            id: "power:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "automatic-fallback-aigis",
                candidateScope: { roomType: "power", product: "all" },
                operatorIds: [],
                corePercent: 100,
                fallback: {
                  count: 1,
                  candidateOperators: [
                    { charId: "ordinary-power", percent: 50 },
                    {
                      charId: "char_4218_aigis",
                      name: "埃癸斯",
                      percent: 15,
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    },
    ownedOperators: seesRoster,
    selectionBeamLimit: 4,
    selectionOptionLimit: 4,
    selectionRepresentativeLimit: 4,
    fallbackPlanLimit: 1,
    collectPlanningDebug: true,
  });
  assert.deepEqual(
    automaticFallbackOwnerSelection.debug.bestPlan.selections.flatMap(
      (selection) => selection.operatorIds,
    ),
    ["char_4217_makoto", "char_4218_aigis"],
  );
  assert.equal(
    automaticFallbackOwnerSelection.debug.bestPlan.activeRosterEffects
      .rankingBonus,
    15,
  );

  const protectedActiveRosterSelection = buildRiicAutomaticRoomGroupSelections({
    groups: [
      {
        id: "protected-manufacture",
        label: "protected manufacture",
        facility: "manufacture",
        candidateProduct: "experience",
      },
      {
        id: "protected-power",
        label: "protected power",
        facility: "power",
        candidateProduct: "all",
      },
    ],
    candidateStatesByGroupId: {
      "protected-manufacture": {
        status: "ready",
        cohorts: [
          {
            id: "manufacture:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "protected-manufacture-candidate",
                candidateScope: {
                  roomType: "manufacture",
                  product: "experience",
                },
                operatorIds: [],
                corePercent: 100,
                fallback: {
                  count: 1,
                  candidateOperators: [
                    { charId: "ordinary-manufacture", percent: 50 },
                    { charId: "char_4217_makoto", percent: 20 },
                  ],
                },
              },
            ],
          },
        ],
      },
      "protected-power": {
        status: "ready",
        cohorts: [
          {
            id: "power:0",
            teamCount: 1,
            rotationSegments: [
              { durationHours: 12, activeTeamIndexes: [0] },
              { durationHours: 12, activeTeamIndexes: [1] },
            ],
            candidates: [
              {
                key: "protected-power-candidate",
                candidateScope: { roomType: "power", product: "all" },
                operatorIds: [],
                corePercent: 100,
                fallback: {
                  count: 1,
                  candidateOperators: [
                    { charId: "ordinary-power", percent: 50 },
                    { charId: "char_4218_aigis", percent: 15 },
                  ],
                },
              },
            ],
          },
        ],
      },
    },
    ownedOperators: seesRoster,
    selectionBeamLimit: 4,
    selectionOptionLimit: 4,
    selectionRepresentativeLimit: 4,
    fallbackPlanLimit: 12,
    collectPlanningDebug: true,
  });
  const protectedRetainedPlans = protectedActiveRosterSelection.debug.batchDiagnostics
    .flatMap((batch) => batch.retainedPlans || []);
  assert.ok(
    protectedRetainedPlans.some((plan) => {
      const operatorIds = [
        ...(plan.priorSelections || []),
        ...(plan.selections || []),
      ].flatMap(
        (selection) => selection.operatorIds || [],
      );
      return (
        operatorIds.includes("char_4217_makoto") &&
        operatorIds.includes("char_4218_aigis")
      );
    }),
    JSON.stringify(protectedRetainedPlans),
  );

const candidate = {
  key: "candidate-a",
  fallback: {
    count: 2,
    percent: 25,
    candidateOperators: [
      { charId: "private-45", name: "Private 45", percent: 45 },
      {
        charId: "public-50",
        name: "Public 50",
        percent: 50,
        publicSkill: true,
      },
      { charId: "private-35", name: "Private 35", percent: 35 },
      {
        charId: "public-40",
        name: "Public 40",
        percent: 40,
        publicSkill: true,
      },
      { charId: "basic-25", name: "Basic 25", percent: 25 },
      { charId: "basic-20", name: "Basic 20", percent: 20 },
    ],
  },
};

const plan = createRiicRoomGroupFallbackPlan({
  selectedEntries: [{ selectionKey: "cohort:0", candidate }],
});

assert.equal(plan.status, "ready");
assert.equal(plan.pendingCount, 2);
assert.equal(plan.selectedCount, 2);
assert.deepEqual(plan.selectedOperatorIds.sort(), ["private-45", "public-50"]);
assert.deepEqual(
  plan.operators.map((operator) => operator.charId),
  [
    "public-50",
    "private-45",
    "public-40",
    "private-35",
    "basic-25",
    "basic-20",
  ],
);
assert.deepEqual(
  createRiicRoomGroupFallbackPlan({
    selectedEntries: [{ selectionKey: "cohort:0", candidate }],
    occupiedOperatorIds: new Set(["private-45", "private-35"]),
  }).selectedOperatorIds.sort(),
  ["public-40", "public-50"],
);
assert.deepEqual(
  createRiicRoomGroupFallbackPlan({
    selectedEntries: [{ selectionKey: "cohort:0", candidate }],
    occupiedOperatorIds: new Set([
      "private-45",
      "private-35",
      "public-40",
      "public-50",
      "basic-25",
    ]),
  }).selectedOperatorIds,
  ["basic-20"],
);

const occupiedLeadingFallbackCandidate = {
  key: "occupied-leading-fallback",
  fallback: {
    count: 1,
    candidateOperators: Array.from({ length: 30 }, (_, index) => ({
      charId: `occupied-leading-${index + 1}`,
      name: `Occupied leading ${index + 1}`,
      percent: 100 - index,
    })),
  },
};
const occupiedLeadingFallbackPlan =
  createRiicRoomGroupFallbackPlanAlternatives({
    selectedEntries: [
      {
        selectionKey: "occupied-leading:0",
        candidate: occupiedLeadingFallbackCandidate,
      },
    ],
    occupiedOperatorIds: new Set(
      Array.from({ length: 24 }, (_, index) => `occupied-leading-${index + 1}`),
    ),
    maxPlanCount: 1,
  })[0];
assert.deepEqual(occupiedLeadingFallbackPlan.selectedOperatorIds, [
  "occupied-leading-25",
]);

const oneGapCandidate = {
  ...candidate,
  key: "candidate-with-one-gap",
  fallback: {
    ...candidate.fallback,
    count: 1,
  },
};
const missingTeamPlan = createRiicRoomGroupFallbackPlan({
  selectedEntries: [
    { selectionKey: "cohort:0", candidate: oneGapCandidate },
    { selectionKey: "cohort:1", candidate: oneGapCandidate },
    { selectionKey: "cohort:2", candidate },
  ],
});
assert.equal(missingTeamPlan.status, "ready");
assert.equal(missingTeamPlan.pendingCount, 4);
assert.equal(missingTeamPlan.selectedCount, 4);
assert.equal(
  new Set(missingTeamPlan.selectedOperatorIds).size,
  missingTeamPlan.selectedOperatorIds.length,
);

const estimateCandidate = {
  candidateScope: {
    slotCount: 3,
  },
  fallback: {
    count: 3,
    percent: 30,
    candidateOperators: [
      { charId: "rank-6", name: "Rank 6", percent: 15 },
      { charId: "rank-2", name: "Rank 2", percent: 35 },
      { charId: "rank-4", name: "Rank 4", percent: 25 },
      { charId: "rank-1", name: "Rank 1", percent: 40 },
      { charId: "rank-5", name: "Rank 5", percent: 20 },
      { charId: "rank-3", name: "Rank 3", percent: 30 },
    ],
  },
};
assert.deepEqual(
  getRiicFallbackPreviewOperators(estimateCandidate, 1).map(
    (operator) => operator.charId,
  ),
  ["rank-1"],
);
assert.deepEqual(
  getRiicFallbackPreviewOperators(estimateCandidate, 2).map(
    (operator) => operator.charId,
  ),
  ["rank-1", "rank-2"],
);
assert.deepEqual(
  getRiicFallbackPreviewOperators(estimateCandidate, 3).map(
    (operator) => operator.charId,
  ),
  ["rank-1", "rank-2", "rank-3"],
);
assert.equal(getRiicFallbackPreviewTotalPercent(estimateCandidate), 105);

const missingRankEstimate = createRiicFallbackEstimate({
  rankedOperators: [
    { charId: "rank-1", percent: 40 },
    { charId: "rank-2", percent: 35 },
    { charId: "rank-3", percent: 30 },
    { charId: "rank-4", percent: 25 },
  ],
  slotCount: 3,
  fallbackCount: 2,
  defaultPercent: 30,
});
assert.deepEqual(
  missingRankEstimate.selectedOperators.map((operator) => operator.charId),
  ["rank-1", "rank-2"],
);
assert.equal(missingRankEstimate.missingCount, 0);
assert.equal(missingRankEstimate.totalPercent, 75);

const tiedEstimateCandidate = {
  candidateScope: {
    slotCount: 2,
  },
  fallback: {
    count: 1,
    percent: 30,
    candidateOperators: [
      { charId: "tie-bravo", name: "Bravo", percent: 30 },
      { charId: "rank-1", name: "Rank 1", percent: 40 },
      { charId: "tie-alpha", name: "Alpha", percent: 30 },
    ],
  },
};
assert.deepEqual(
  getRiicFallbackPreviewOperators(tiedEstimateCandidate, 1).map(
    (operator) => operator.charId,
  ),
  ["rank-1"],
);

const automaticFallbackOperators = Array.from({ length: 8 }, (_, index) => ({
  charId: `automatic-${index + 1}`,
  name: `Automatic ${index + 1}`,
  percent: 30,
}));
const automaticFallbackSlots = Array.from({ length: 4 }, (_, index) => {
  const selectionKey = `automatic:${index + 1}`;
  const automaticCandidate = {
    key: `automatic-candidate-${index + 1}`,
    fallback: {
      count: 2,
      candidateOperators: automaticFallbackOperators,
    },
  };
  const options = createRiicRoomGroupFallbackPlanAlternatives({
    selectedEntries: [{ selectionKey, candidate: automaticCandidate }],
  }).map((fallbackPlan) => ({
    candidateKey: automaticCandidate.key,
    claimedOperatorIds: fallbackPlan.selectedOperatorIds,
    rankingValue: fallbackPlan.score,
  }));

  return {
    key: `automatic-slot-${index + 1}`,
    groupId: "automatic-group",
    cohortKey: `automatic-cohort-${index + 1}`,
    options,
  };
});
const automaticFallbackPlan = planRiicAutomaticRoomSelections({
  selectionSlots: automaticFallbackSlots,
  beamLimit: 32,
});
assert.equal(automaticFallbackPlan.bestPlan.selections.length, 4);

const completeRoutePreferredPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "complete-preferred-first",
      groupId: "complete-preferred-group",
      cohortId: "complete-preferred-first",
      cohortKey: "complete-preferred-first",
      teamCount: 1,
    },
    {
      key: "complete-preferred-second",
      groupId: "complete-preferred-group",
      cohortId: "complete-preferred-second",
      cohortKey: "complete-preferred-second",
      teamCount: 1,
    },
    {
      key: "complete-preferred-last",
      groupId: "complete-preferred-last",
      cohortId: "complete-preferred-last",
      cohortKey: "complete-preferred-last",
      teamCount: 1,
    },
  ],
  resolveTeamOptions: ({ cohort, plan }) => {
    if (cohort.cohortId === "complete-preferred-first") {
      return [
        {
          key: "dead-end-high",
          candidateKey: "dead-end-high",
          claimedOperatorIds: ["dead-end-high"],
          baseRankingValue: 100,
        },
        {
          key: "complete-low",
          candidateKey: "complete-low",
          claimedOperatorIds: ["complete-low"],
          baseRankingValue: 50,
        },
      ];
    }

    if (cohort.cohortId === "complete-preferred-second") {
      return plan.selections[0]?.option?.candidateKey === "complete-low"
        ? [
            {
              key: "complete-middle",
              candidateKey: "complete-middle",
              claimedOperatorIds: ["complete-middle"],
              baseRankingValue: 10,
            },
          ]
        : [];
    }

    return [
      {
        key: "complete-last",
        candidateKey: "complete-last",
        claimedOperatorIds: ["complete-last"],
        baseRankingValue: 10,
      },
    ];
  },
});
assert.equal(completeRoutePreferredPlan.complete, true);
assert.deepEqual(
  completeRoutePreferredPlan.bestPlan.selections.map(
    (selection) => selection.option.candidateKey,
  ),
  ["complete-low", "complete-middle", "complete-last"],
);

const partialRouteFallbackPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "partial-route-only",
      groupId: "partial-route-only",
      cohortId: "partial-route-only",
      cohortKey: "partial-route-only",
      teamCount: 2,
    },
  ],
  resolveTeamOptions: ({ selectedCandidateKeys }) =>
    selectedCandidateKeys.length === 0
      ? [
          {
            key: "partial-first",
            candidateKey: "partial-first",
            claimedOperatorIds: ["partial-first"],
            baseRankingValue: 20,
          },
        ]
      : [],
});
assert.equal(partialRouteFallbackPlan.complete, false);
assert.deepEqual(
  partialRouteFallbackPlan.incompleteCohorts,
  [
    {
      groupId: "partial-route-only",
      cohortId: "partial-route-only",
      cohortKey: "partial-route-only",
      selectedCount: 1,
      teamCount: 2,
    },
  ],
);

const protectedOptionPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "protected-option",
      groupId: "protected-option",
      cohortId: "protected-option",
      cohortKey: "protected-option",
      teamCount: 1,
    },
  ],
  beamLimit: 1,
  optionLimit: 1,
  representativeLimit: 1,
  getOptionProtectionKeys: ({ option }) =>
    option.candidateKey === "greyy-support"
      ? ["automation-power-support"]
      : [],
  resolveTeamOptions: () => [
    {
      key: "ordinary-power",
      candidateKey: "ordinary-power",
      claimedOperatorIds: ["ordinary-power"],
      baseRankingValue: 100,
    },
    {
      key: "greyy-support",
      candidateKey: "greyy-support",
      claimedOperatorIds: ["greyy-support"],
      baseRankingValue: 1,
    },
  ],
});
assert.equal(
  protectedOptionPlan.bestPlan.selections[0].option.candidateKey,
  "greyy-support",
);

const protectedBranchPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "protected-power",
      groupId: "protected-power",
      cohortId: "protected-power",
      cohortKey: "protected-power",
      teamCount: 1,
    },
    {
      key: "protected-manufacture",
      groupId: "protected-manufacture",
      cohortId: "protected-manufacture",
      cohortKey: "protected-manufacture",
      teamCount: 1,
    },
  ],
  beamLimit: 2,
  optionLimit: 2,
  representativeLimit: 2,
  selectionBatchSize: 1,
  getPlanProtectionKeys: (plan) => [
    plan.selections.some(
      (selection) => selection.option.candidateKey === "greyy-support",
    )
      ? "automation-with-power-support"
      : "automation-without-power-support",
  ],
  resolveTeamOptions: ({ cohort, plan }) =>
    cohort.groupId === "protected-power"
      ? [
          {
            key: "ordinary-power",
            candidateKey: "ordinary-power",
            claimedOperatorIds: ["ordinary-power"],
            baseRankingValue: 100,
          },
          {
            key: "greyy-support",
            candidateKey: "greyy-support",
            claimedOperatorIds: ["greyy-support"],
            baseRankingValue: 1,
          },
        ]
      : [
          {
            key: "manufacture",
            candidateKey: "manufacture",
            claimedOperatorIds: ["manufacture"],
            baseRankingValue:
              plan.selections[0]?.option.candidateKey === "greyy-support"
                ? 200
                : 0,
          },
        ],
});
assert.deepEqual(
  protectedBranchPlan.bestPlan.selections.map(
    (selection) => selection.option.candidateKey,
  ),
  ["greyy-support", "manufacture"],
);

const automationMaterializeCandidate = {
  key: "automation-materialize-test",
  candidateScope: {
    roomType: "manufacture",
    product: "experience",
    stationLevel: 3,
    slotCount: 3,
  },
  coreLayer3BonusPercent: 0,
  layer3CandidateLocalBonusPercent: 0,
  fallback: {
    count: 1,
    candidateOperators: [],
  },
};
const automationMaterializeOperator = {
  charId: "char_400_weedy",
  name: "温蒂",
  percent: 0,
  basePercent: 0,
  layer3Bonus: 30,
  tags: ["automation"],
};
const automationRoster = [
  { charId: "char_400_weedy", name: "温蒂", elite: 2, level: 1 },
];
const automationBaselineMaterialized = materializeRiicRoomTeamCandidate(
  automationMaterializeCandidate,
  [automationMaterializeOperator],
);
const automationSupportedMaterialized = materializeRiicRoomTeamCandidate(
  automationMaterializeCandidate,
  [automationMaterializeOperator],
  {
    automationRuntimeContext: {
      layoutData: {
        powerPlantCount: 2,
        facilities: [],
      },
      ownedOperators: automationRoster,
      powerPlantCount: 2,
      effectivePowerPlantCount: 3,
      supportOperatorId: "char_1027_greyy2",
    },
  },
);
assert.equal(automationBaselineMaterialized.totalPercent, 130);
assert.equal(automationSupportedMaterialized.totalPercent, 145);

const automationFullLayout = {
  powerPlantCount: 3,
  tradingStationCount: 3,
  facilities: [
    ...Array.from({ length: 3 }, () => ({ facilityType: "power", stationLevel: 3 })),
    ...Array.from({ length: 3 }, () => ({ facilityType: "trading", stationLevel: 3 })),
  ],
};
const automationFullRoster = [
  { charId: "char_400_weedy", name: "温蒂", elite: 2, level: 1 },
  { charId: "char_416_zumama", name: "森蚺", elite: 2, level: 1 },
];
for (const [effectivePowerPlantCount, weedy, eunectes] of [
  [2, 30, 20],
  [3, 45, 30],
  [4, 60, 40],
]) {
  for (const [operator, expected] of [
    [automationFullRoster[0], weedy],
    [automationFullRoster[1], eunectes],
  ]) {
    assert.equal(getRiicAutomationOperatorLayer3Bonus({
      operatorId: operator.charId,
      ownedOperators: automationFullRoster,
      scope: { roomType: "manufacture", product: "gold", stationLevel: 3, slotCount: 3 },
      layoutData: automationFullLayout,
      effectivePowerPlantCount,
      getLayer3OperatorLocalBonus: getRiicLayer3OperatorLocalBonus,
    }), expected);
  }
}
assert.equal(automationFullLayout.facilities.length, 6);
assert.equal(automationFullLayout.powerPlantCount, 3);

const qingliuAutomation = materializeRiicRoomTeamCandidate({
  key: "qingliu-full-automation",
  candidateScope: { roomType: "manufacture", product: "gold", stationLevel: 3, slotCount: 3 },
  sourceRoomType: "manufacture",
  operatorIds: ["char_385_finlpp"],
  coreBaseBonusPercent: 0,
  coreLayer3BonusPercent: 60,
  localBonusPercent: 60,
  fallback: { count: 0, candidateOperators: [] },
}, [
  { ...automationFullRoster[0], taggedMember: true, tags: ["automation"], basePercent: 0, layer3Bonus: 45 },
  { ...automationFullRoster[1], taggedMember: true, tags: ["automation"], basePercent: 0, layer3Bonus: 30 },
], {
  automationRuntimeContext: {
    layoutData: automationFullLayout,
    ownedOperators: [
      ...automationFullRoster,
      { charId: "char_385_finlpp", name: "清流", elite: 1, level: 1 },
    ],
    powerPlantCount: 3,
    effectivePowerPlantCount: 4,
    supportOperatorId: "char_1027_greyy2",
  },
});
assert.equal(qingliuAutomation.totalPercent, 260);
assert.equal(getRiicRuntimeCandidateRankingValue(qingliuAutomation), 160);

const automationReservationGroups = [
  {
    id: "automation-manufacture",
    label: "Automation manufacture",
    facility: "manufacture",
  },
  {
    id: "automation-power",
    label: "Automation power",
    facility: "power",
  },
];
const automationReservationCandidateStates = {
  "automation-manufacture": {
    status: "ready",
    cohorts: [
      {
        id: "manufacture:0",
        teamCount: 1,
        candidates: [
          {
            key: "qingliu-automation",
            name: "清流 + 自动化",
            variantGroupId: "family-qingliu-automation",
            candidateScope: {
              roomType: "manufacture",
              product: "gold",
              stationLevel: 3,
              slotCount: 3,
            },
            sourceRoomType: "manufacture",
            operatorIds: ["qingliu"],
            corePercent: 215,
            localBonusPercent: 115,
            fallback: { count: 0, candidateOperators: [] },
          },
        ],
      },
    ],
  },
  "automation-power": {
    status: "ready",
    cohorts: [
      {
        id: "power:0",
        groupId: "automation-power",
        teamCount: 2,
        candidates: [
          {
            key: "power-fallback-a",
            candidateScope: {
              roomType: "power",
              product: "all",
              stationLevel: 1,
              slotCount: 1,
            },
            sourceRoomType: "power",
            corePercent: 100,
            localBonusPercent: 0,
            fallback: {
              count: 1,
              candidateOperators: [
                {
                  charId: "char_1027_greyy2",
                  name: "承曦格雷伊",
                  percent: 23,
                },
                { charId: "qingliu", name: "清流", percent: 15 },
                { charId: "power-backup", name: "Power Backup", percent: 15 },
                { charId: "power-backup-2", name: "Power Backup 2", percent: 14 },
                { charId: "power-backup-3", name: "Power Backup 3", percent: 13 },
                { charId: "power-backup-4", name: "Power Backup 4", percent: 12 },
              ],
            },
          },
          {
            key: "power-fallback-b",
            candidateScope: {
              roomType: "power",
              product: "all",
              stationLevel: 1,
              slotCount: 1,
            },
            sourceRoomType: "power",
            corePercent: 100,
            localBonusPercent: 0,
            fallback: {
              count: 1,
              candidateOperators: [
                {
                  charId: "char_1027_greyy2",
                  name: "承曦格雷伊",
                  percent: 23,
                },
                { charId: "qingliu", name: "清流", percent: 15 },
                { charId: "power-backup", name: "Power Backup", percent: 15 },
                { charId: "power-backup-2", name: "Power Backup 2", percent: 14 },
                { charId: "power-backup-3", name: "Power Backup 3", percent: 13 },
                { charId: "power-backup-4", name: "Power Backup 4", percent: 12 },
              ],
            },
          },
        ],
      },
      {
        id: "power:1",
        groupId: "automation-power",
        teamCount: 2,
        candidates: [
          {
            key: "power-fallback-c",
            candidateScope: {
              roomType: "power",
              product: "all",
              stationLevel: 1,
              slotCount: 1,
            },
            sourceRoomType: "power",
            corePercent: 100,
            localBonusPercent: 0,
            fallback: {
              count: 1,
              candidateOperators: [
                {
                  charId: "char_1027_greyy2",
                  name: "承曦格雷伊",
                  percent: 23,
                },
                { charId: "qingliu", name: "清流", percent: 15 },
                { charId: "power-backup", name: "Power Backup", percent: 15 },
                { charId: "power-backup-2", name: "Power Backup 2", percent: 14 },
                { charId: "power-backup-3", name: "Power Backup 3", percent: 13 },
                { charId: "power-backup-4", name: "Power Backup 4", percent: 12 },
              ],
            },
          },
          {
            key: "power-fallback-d",
            candidateScope: {
              roomType: "power",
              product: "all",
              stationLevel: 1,
              slotCount: 1,
            },
            sourceRoomType: "power",
            corePercent: 100,
            localBonusPercent: 0,
            fallback: {
              count: 1,
              candidateOperators: [
                {
                  charId: "char_1027_greyy2",
                  name: "承曦格雷伊",
                  percent: 23,
                },
                { charId: "qingliu", name: "清流", percent: 15 },
                { charId: "power-backup", name: "Power Backup", percent: 15 },
                { charId: "power-backup-2", name: "Power Backup 2", percent: 14 },
                { charId: "power-backup-3", name: "Power Backup 3", percent: 13 },
                { charId: "power-backup-4", name: "Power Backup 4", percent: 12 },
              ],
            },
          },
        ],
      },
    ],
  },
};
const automationReservationSelection = buildRiicAutomaticRoomGroupSelections({
  groups: automationReservationGroups,
  candidateStatesByGroupId: automationReservationCandidateStates,
  ownedOperators: [
    { charId: "char_1027_greyy2", name: "承曦格雷伊", elite: 2 },
    { charId: "qingliu", name: "清流", elite: 1 },
  ],
  layoutData: { powerPlantCount: 3 },
  selectionBeamLimit: 8,
  selectionOptionLimit: 8,
  selectionRepresentativeLimit: 8,
  fallbackPlanLimit: 8,
});
assert.deepEqual(
  automationReservationSelection.debug.planningOrder.map(
    (group) => group.id,
  ),
  ["automation-manufacture", "automation-power"],
);
assert.deepEqual(
  automationReservationSelection.selections["automation-manufacture"][
    "manufacture:0"
  ],
  ["qingliu-automation"],
);
const automationReservationPowerOperatorIds =
  automationReservationSelection.debug.bestPlan.selections
    .filter((selection) => selection.groupId === "automation-power")
    .flatMap((selection) => selection.operatorIds);
assert.ok(
  automationReservationPowerOperatorIds.includes("char_1027_greyy2"),
);
assert.equal(
  automationReservationPowerOperatorIds.filter(
    (operatorId) => operatorId === "char_1027_greyy2",
  ).length,
  1,
);
assert.equal(
  automationReservationSelection.debug.bestPlan.selections.filter(
    (selection) => selection.groupId === "automation-power",
  ).length,
  4,
);
assert.equal(automationReservationSelection.debug.bestPlan.complete, true);

const twoStepLookaheadPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "two-step-lookahead",
      cohortId: "two-step-lookahead",
      cohortKey: "two-step-lookahead",
      teamCount: 2,
    },
  ],
  beamLimit: 1,
  optionLimit: 2,
  selectionBatchSize: 2,
  collectDebug: true,
  resolveTeamOptions: ({ selectedCandidateKeys }) => {
    if (selectedCandidateKeys.length === 0) {
      return [
        {
          key: "first-high",
          candidateKey: "first-high",
          claimedOperatorIds: ["first-high"],
          baseRankingValue: 100,
        },
        {
          key: "first-low",
          candidateKey: "first-low",
          claimedOperatorIds: ["first-low"],
          baseRankingValue: 90,
        },
      ];
    }

    return selectedCandidateKeys.includes("first-low")
      ? [
          {
            key: "second-bonus",
            candidateKey: "second-bonus",
            claimedOperatorIds: ["second-bonus"],
            baseRankingValue: 50,
          },
        ]
      : [
          {
            key: "second-flat",
            candidateKey: "second-flat",
            claimedOperatorIds: ["second-flat"],
            baseRankingValue: 0,
          },
        ];
  },
});
assert.deepEqual(
  twoStepLookaheadPlan.bestPlan.selections.map(
    (selection) => selection.option.candidateKey,
  ),
  ["first-low", "second-bonus"],
);
assert.deepEqual(
  twoStepLookaheadPlan.debug?.planningBatches?.[0]?.stages.map(
    (stage) => [stage.generatedPlanCount, stage.retainedPlanCount],
  ),
  [
    [2, 2],
    [2, 1],
  ],
);
assert.deepEqual(
  twoStepLookaheadPlan.debug?.planningBatches?.[0]?.retainedPlans?.[0]
    ?.selections.map((selection) => selection.candidateKey),
  ["first-low", "second-bonus"],
);

const rosterDiversityPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "trade", groupId: "trade", cohortId: "trade",
      cohortKey: "trade", teamCount: 1,
    },
    {
      key: "gold", groupId: "gold", cohortId: "gold",
      cohortKey: "gold", teamCount: 3,
    },
  ],
  beamLimit: 6,
  optionLimit: 6,
  representativeLimit: 6,
  selectionBatchSize: 2,
  getPlanDiversityKey: getRiicAutomaticPlanDiversityKey,
  getPlanPriorOperatorIds: getRiicAutomaticPlanPriorOperatorIds,
  resolveTeamOptions: ({ cohort, selectedCandidateKeys, claimedOperatorIds }) => {
    if (cohort.groupId === "trade") {
      return Array.from({ length: 6 }, (_, index) => ({
        key: `trade-${index}`,
        candidateKey: `trade-${index}`,
        claimedOperatorIds: [`trade-${index}`],
        rankingValue: 100,
      }));
    }
    if (selectedCandidateKeys.length === 0) {
      return [
        {
          key: "qingliu-ordinary", candidateKey: "qingliu-ordinary",
          claimedOperatorIds: ["qingliu", "waaifu", "minimalist"],
          rankingValue: 140,
        },
        {
          key: "qingliu-automation", candidateKey: "qingliu-automation",
          claimedOperatorIds: ["qingliu", "weedy", "winter"],
          rankingValue: 135,
        },
      ];
    }
    if (selectedCandidateKeys.length === 1) {
      return [{
        key: "gold-middle", candidateKey: "gold-middle",
        claimedOperatorIds: ["gold-middle"], rankingValue: 100,
      }];
    }
    return [{
      key: "gold-last", candidateKey: "gold-last", claimedOperatorIds: [],
      rankingValue: claimedOperatorIds.has("waaifu") ? 50 : 80,
    }];
  },
});
assert.equal(rosterDiversityPlan.complete, true);
assert.equal(rosterDiversityPlan.bestPlan.rankingValue, 415);
assert.ok(
  rosterDiversityPlan.bestPlan.selections.some(
    (selection) => selection.option.candidateKey === "qingliu-automation",
  ),
);

const priorRosterDiversityPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: ["trade", "gold", "power", "office"].map((id) => ({
    key: id,
    groupId: id,
    cohortId: id,
    cohortKey: id,
    teamCount: 1,
  })),
  beamLimit: 6,
  optionLimit: 6,
  representativeLimit: 6,
  selectionBatchSize: 2,
  getPlanDiversityKey: getRiicAutomaticPlanDiversityKey,
  getPlanPriorOperatorIds: getRiicAutomaticPlanPriorOperatorIds,
  resolveTeamOptions: ({ cohort }) => {
    if (cohort.groupId === "trade") {
      return Array.from({ length: 6 }, (_, index) => ({
        key: `trade-${index}`,
        candidateKey: `trade-${index}`,
        claimedOperatorIds: [index === 5 ? "backup" : "important", `trade-${index}`],
        rankingValue: 105 - index,
      }));
    }
    if (cohort.groupId === "gold") {
      return ["high", "low"].map((id, index) => ({
        key: id,
        candidateKey: id,
        claimedOperatorIds: [],
        rankingValue: 100 - index * 10,
      }));
    }
    if (cohort.groupId === "power") {
      return [
        {
          key: "power-important",
          candidateKey: "power-important",
          claimedOperatorIds: ["important"],
          rankingValue: 100,
        },
        {
          key: "power-backup",
          candidateKey: "power-backup",
          claimedOperatorIds: ["power-backup"],
          rankingValue: 0,
        },
      ];
    }
    return [{
      key: "office",
      candidateKey: "office",
      claimedOperatorIds: ["office"],
      rankingValue: 0,
    }];
  },
});
assert.equal(priorRosterDiversityPlan.complete, true);
assert.equal(priorRosterDiversityPlan.bestPlan.rankingValue, 300);
assert.equal(priorRosterDiversityPlan.bestPlan.selections[0].option.candidateKey, "trade-5");
assert.equal(priorRosterDiversityPlan.bestPlan.selections[2].option.candidateKey, "power-important");

const diverseRoutePlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "diverse-route",
      cohortId: "diverse-route",
      cohortKey: "diverse-route",
      teamCount: 1,
    },
  ],
  beamLimit: 3,
  optionLimit: 3,
  representativeLimit: 2,
  collectDebug: true,
  getOptionDiversityKey: ({ option }) => option.candidateKey,
  resolveTeamOptions: () => [
    {
      key: "card-a:fallback-1",
      candidateKey: "card-a",
      claimedOperatorIds: ["a-1"],
      baseRankingValue: 100,
    },
    {
      key: "card-a:fallback-2",
      candidateKey: "card-a",
      claimedOperatorIds: ["a-2"],
      baseRankingValue: 99,
    },
    {
      key: "card-a:fallback-3",
      candidateKey: "card-a",
      claimedOperatorIds: ["a-3"],
      baseRankingValue: 98,
    },
    {
      key: "card-b:fallback-1",
      candidateKey: "card-b",
      claimedOperatorIds: ["b-1"],
      baseRankingValue: 70,
    },
  ],
});
assert.deepEqual(
  diverseRoutePlan.debug?.planningBatches?.[0]?.retainedPlans.map((plan) =>
    plan.selections[0]?.candidateKey,
  ),
  ["card-a", "card-a", "card-b"],
);

const twoLayerRepresentativePlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "two-layer-representative",
      cohortId: "two-layer-representative",
      cohortKey: "two-layer-representative",
      teamCount: 2,
    },
  ],
  beamLimit: 9,
  optionLimit: 3,
  representativeLimit: 3,
  selectionBatchSize: 2,
  collectDebug: true,
  getOptionDiversityKey: ({ option }) => option.candidateKey,
  resolveTeamOptions: ({ selectedCandidateKeys }) => {
    const availableCandidates = ["card-a", "card-b", "card-c", "card-d"]
      .filter((candidateKey) => !selectedCandidateKeys.includes(candidateKey));
    return availableCandidates.flatMap((candidateKey, index) => {
      const baseRankingValue = 100 - index * 10;
      return candidateKey === "card-a"
        ? [
            {
              key: "card-a:fallback-1",
              candidateKey,
              claimedOperatorIds: ["a-1"],
              baseRankingValue,
            },
            {
              key: "card-a:fallback-2",
              candidateKey,
              claimedOperatorIds: ["a-2"],
              baseRankingValue: baseRankingValue - 1,
            },
          ]
        : [
            {
              key: `${candidateKey}:fallback-1`,
              candidateKey,
              claimedOperatorIds: [`${candidateKey}-1`],
              baseRankingValue,
            },
          ];
    });
  },
});
assert.deepEqual(
  twoLayerRepresentativePlan.debug?.planningBatches?.[0]?.stages.map(
    (stage) => [stage.generatedPlanCount, stage.retainedPlanCount],
  ),
  [
    [3, 3],
    [9, 9],
  ],
);

const orderEquivalentPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "left",
      groupId: "same-group",
      cohortId: "left",
      cohortKey: "left",
      teamCount: 1,
    },
    {
      key: "right",
      groupId: "same-group",
      cohortId: "right",
      cohortKey: "right",
      teamCount: 1,
    },
  ],
  beamLimit: 2,
  optionLimit: 2,
  representativeLimit: 2,
  selectionBatchSize: 2,
  collectDebug: true,
  resolveTeamOptions: ({ cohort }) => [
    {
      key: `${cohort.key}:option`,
      candidateKey: `${cohort.key}:card`,
      claimedOperatorIds: [`${cohort.key}:operator`],
      baseRankingValue: 10,
    },
  ],
});
assert.deepEqual(
  orderEquivalentPlan.debug?.planningBatches?.[0]?.stages.map((stage) => [
    stage.generatedPlanCount,
    stage.uniquePlanCount,
    stage.retainedPlanCount,
  ]),
  [
    [2, 2, 2],
    [2, 1, 1],
  ],
);

const roomGroupOrderedPlan = planRiicAutomaticRoomSelections({
  selectionCohorts: [
    {
      key: "first-room-group",
      groupId: "first-room-group",
      cohortId: "first-room-group",
      cohortKey: "first-room-group",
      teamCount: 2,
    },
    {
      key: "second-room-group",
      groupId: "second-room-group",
      cohortId: "second-room-group",
      cohortKey: "second-room-group",
      teamCount: 1,
    },
  ],
  beamLimit: 1,
  optionLimit: 2,
  representativeLimit: 2,
  selectionBatchSize: 2,
  resolveTeamOptions: ({ cohort, selectedCandidateKeys }) => {
    const candidatePrefix =
      cohort.groupId === "first-room-group" ? "first" : "second";
    return ["a", "b", "c"]
      .filter((suffix) => !selectedCandidateKeys.includes(`${candidatePrefix}-${suffix}`))
      .map((suffix, index) => ({
        key: `${candidatePrefix}-${suffix}`,
        candidateKey: `${candidatePrefix}-${suffix}`,
        claimedOperatorIds: [`${candidatePrefix}-${suffix}`],
        baseRankingValue:
          cohort.groupId === "second-room-group" ? 100 - index : 10 - index,
      }));
  },
});
assert.deepEqual(
  roomGroupOrderedPlan.bestPlan.selections.map(
    (selection) => selection.slot.groupId,
  ),
  ["first-room-group", "first-room-group", "second-room-group"],
);

const nightSmokeFallbackCandidate = {
  key: "night-smoke-fallback",
  fallback: {
    count: 1,
    candidateOperators: [
      ...Array.from({ length: 5 }, (_, index) => ({
        charId: `higher-${index + 1}`,
        name: `Higher ${index + 1}`,
        percent: 35,
      })),
      {
        charId: "night-smoke",
        name: "Night Smoke",
        percent: 30,
        fillPriority: -1,
      },
      ...Array.from({ length: 18 }, (_, index) => ({
        charId: `lower-${index + 1}`,
        name: `Lower ${index + 1}`,
        percent: 20,
      })),
    ],
  },
};
const nightSmokeFallbackPlans = createRiicRoomGroupFallbackPlanAlternatives({
  selectedEntries: [
    { selectionKey: "night-smoke:main", candidate: nightSmokeFallbackCandidate },
    {
      selectionKey: "night-smoke:backup-a",
      candidate: {
        key: "night-smoke-backup-a",
        fallback: {
          count: 1,
          candidateOperators: [
            { charId: "backup-25-a", name: "Backup 25 A", percent: 25 },
          ],
        },
      },
    },
    {
      selectionKey: "night-smoke:backup-b",
      candidate: {
        key: "night-smoke-backup-b",
        fallback: {
          count: 1,
          candidateOperators: [
            { charId: "backup-25-b", name: "Backup 25 B", percent: 25 },
          ],
        },
      },
    },
  ],
  maxPlanCount: 12,
});
const nightSmokeFallbackPlan = nightSmokeFallbackPlans.find((plan) =>
  plan.selectedOperatorIds.includes("night-smoke"),
);
assert.ok(nightSmokeFallbackPlan);
assert.deepEqual(
  [...nightSmokeFallbackPlan.selectedOperatorIds].sort(),
  ["backup-25-a", "backup-25-b", "night-smoke"],
);
assert.equal(
  new Set(nightSmokeFallbackPlan.selectedOperatorIds).size,
  nightSmokeFallbackPlan.selectedOperatorIds.length,
);

const pureFallbackSelectionGroup = {
  id: "pure-fallback-selection",
  label: "Pure fallback selection",
  facility: "trading",
};
const regularTeamCandidate = {
  key: "regular-team",
  name: "Regular team",
  operatorIds: ["regular-core"],
  sourceRoomType: "trading",
  corePercent: 140,
  localBonusPercent: 40,
  fallback: { count: 0, candidateOperators: [] },
};
const pureFallbackTeamCandidate = {
  key: "pure-fallback-team",
  name: "Pure fallback team",
  isManualFallbackTeam: true,
  operatorIds: ["pure-fallback-core"],
  sourceRoomType: "trading",
  corePercent: 125,
  localBonusPercent: 25,
  fallback: { count: 0, candidateOperators: [] },
};
const pureFallbackCandidateStates = {
  [pureFallbackSelectionGroup.id]: {
    status: "ready",
    cohorts: [
      {
        id: "trading:0",
        teamCount: 2,
        candidates: [regularTeamCandidate, pureFallbackTeamCandidate],
        manualFallbackCandidates: [pureFallbackTeamCandidate],
      },
    ],
  },
};
const pureFallbackAutomaticSelection =
  buildRiicAutomaticRoomGroupSelections({
    groups: [pureFallbackSelectionGroup],
    candidateStatesByGroupId: pureFallbackCandidateStates,
  });
assert.deepEqual(
  [
    ...pureFallbackAutomaticSelection.selections[
      pureFallbackSelectionGroup.id
    ]["trading:0"],
  ].sort(),
  ["pure-fallback-team", "regular-team"],
);
const pureFallbackTailFill = buildRiicTailFillResult({
  groups: [pureFallbackSelectionGroup],
  candidateStatesByGroupId: pureFallbackCandidateStates,
  selections: {
    [pureFallbackSelectionGroup.id]: {
      "trading:0": ["regular-team"],
    },
  },
});
assert.deepEqual(
  pureFallbackTailFill.selections[pureFallbackSelectionGroup.id]["trading:0"],
  ["regular-team"],
);

const idleFallbackGroups = [
  {
    id: "idle-power",
    label: "Idle power",
    facility: "power",
  },
  {
    id: "idle-manufacture",
    label: "Idle manufacture",
    facility: "manufacture",
  },
];
const idleFallbackCandidateStates = {
  "idle-power": {
    status: "ready",
    cohorts: [
      {
        id: "power:0",
        teamCount: 1,
        candidates: [
          {
            key: "power-team",
            name: "Power team",
            operatorIds: ["power-core"],
            sourceRoomType: "power",
            corePercent: 100,
            fallback: {
              count: 1,
              candidateOperators: [
                {
                  charId: "power-native",
                  name: "Power native",
                  percent: 10,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  "idle-manufacture": {
    status: "ready",
    cohorts: [
      {
        id: "manufacture:0",
        teamCount: 1,
        candidates: [
          {
            key: "manufacture-team",
            name: "Manufacture team",
            operatorIds: ["manufacture-core"],
            sourceRoomType: "manufacture",
            corePercent: 100,
            fallback: {
              count: 1,
              candidateOperators: [],
            },
          },
        ],
      },
    ],
  },
};
const idleFallbackOperators = [
  {
    charId: "manufacture-idle",
    name: "Manufacture idle",
    idleFill: true,
    idleFillPriority: 0,
  },
  {
    charId: "power-idle",
    name: "Power idle",
    idleFill: true,
    idleFillPriority: 0,
  },
];
const idleFallbackAutomaticSelection =
  buildRiicAutomaticRoomGroupSelections({
    groups: idleFallbackGroups,
    candidateStatesByGroupId: idleFallbackCandidateStates,
    idleFillOperators: idleFallbackOperators,
    selectionBeamLimit: 8,
    selectionOptionLimit: 8,
    selectionRepresentativeLimit: 8,
    fallbackPlanLimit: 8,
  });
assert.deepEqual(idleFallbackAutomaticSelection.unavailableGroups, []);
assert.deepEqual(
  idleFallbackAutomaticSelection.selections["idle-power"]["power:0"],
  ["power-team"],
);
assert.deepEqual(
  idleFallbackAutomaticSelection.selections["idle-manufacture"][
    "manufacture:0"
  ],
  ["manufacture-team"],
);
assert.deepEqual(
  Object.values(
    idleFallbackAutomaticSelection.fallbackOperatorIdBySlotKeyByGroup[
      "idle-power"
    ],
  ),
  ["power-native"],
);
assert.deepEqual(
  Object.values(
    idleFallbackAutomaticSelection.fallbackOperatorIdBySlotKeyByGroup[
      "idle-manufacture"
    ],
  ),
  ["manufacture-idle"],
);

const officeRotationOperators = [
  { charId: "char_4065_judge", name: "斥罪", percent: 50 },
  { charId: "char_180_amgoat", name: "艾雅法拉", percent: 45 },
];
for (const [shiftMode, twoShiftRotationMode, firstOperatorId] of [
  ["twice", "manual", "char_4065_judge"],
  ["threeTimes", "manual", "char_4065_judge"],
  ["twice", "maa", "char_180_amgoat"],
]) {
  const cohort = getRiicRoomGroupStaffingRequirement({
    roomType: "hire",
    stations: [{ stationLevel: 1, slotCount: 1 }],
    shiftMode,
    twoShiftRotationMode,
  }).cohorts[0];
  const candidates = [0, 1].map((index) => ({
    key: `office-fill-${index}`,
    sourceRoomType: "hire",
    candidateScope: { roomType: "hire", product: "all", stationLevel: 1, slotCount: 1 },
    operatorIds: [],
    fallback: { count: 1, candidateOperators: officeRotationOperators },
  }));
  const groups = [{ id: "office", facility: "hire", candidateProduct: "all" }];
  const candidateStatesByGroupId = {
    office: { status: "ready", cohorts: [{ ...cohort, candidates }] },
  };
  const selection = buildRiicAutomaticRoomGroupSelections({
    groups, candidateStatesByGroupId, ownedOperators: officeRotationOperators,
  });
  const fill = buildRiicTailFillResult({
    groups, candidateStatesByGroupId, selections: selection.selections,
    fallbackOperatorIdBySlotKeyByGroup: selection.fallbackOperatorIdBySlotKeyByGroup,
    ownedOperators: officeRotationOperators,
  });
  const assignments = fill.fallbackOperatorsBySelectionKeyByGroup.office;
  assert.equal(assignments[`${cohort.id}:0`][0].charId, firstOperatorId);
  assert.deepEqual(
    new Set(Object.values(assignments).flat().map((operator) => operator.charId)),
    new Set(officeRotationOperators.map((operator) => operator.charId)),
  );
}

const rankingPrecedesDurationPlan = planRiicAutomaticRoomSelections({
  selectionSlots: [{ key: "preserve-ranking", options: [
    { key: "higher", candidateKey: "higher", claimedOperatorIds: ["higher"], rankingValue: 51, durationWeightedValue: 0 },
    { key: "lower", candidateKey: "lower", claimedOperatorIds: ["lower"], rankingValue: 50, durationWeightedValue: 1000 },
  ] }],
});
assert.equal(rankingPrecedesDurationPlan.bestPlan.selections[0].option.key, "higher");
const fiammettaPrecedesDurationPlan = planRiicAutomaticRoomSelections({
  selectionSlots: [{ key: "preserve-fiammetta", options: [
    { key: "target", candidateKey: "target", claimedOperatorIds: ["target"], rankingValue: 50, fiammettaTargetStateIndexes: [0], durationWeightedValue: 0 },
    { key: "longer", candidateKey: "longer", claimedOperatorIds: ["longer"], rankingValue: 50, durationWeightedValue: 1000 },
  ] }],
});
assert.equal(fiammettaPrecedesDurationPlan.bestPlan.selections[0].option.key, "target");
const trainingPrecedesDurationPlan = planRiicAutomaticRoomSelections({
  selectionSlots: [{ key: "preserve-training", options: [
    { key: "ready", candidateKey: "ready", claimedOperatorIds: ["ready"], rankingValue: 50, unmetUpgradeRequirementCount: 0, durationWeightedValue: 0 },
    { key: "upgrade", candidateKey: "upgrade", claimedOperatorIds: ["upgrade"], rankingValue: 50, unmetUpgradeRequirementCount: 1, durationWeightedValue: 1000 },
  ] }],
});
assert.equal(trainingPrecedesDurationPlan.bestPlan.selections[0].option.key, "ready");

  console.log("RIIC dynamic fallback checks passed.");
} finally {
  await vite.close();
}
