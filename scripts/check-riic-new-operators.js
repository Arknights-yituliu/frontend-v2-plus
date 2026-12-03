import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "vite";
import * as efficiency from "../src/vendor/riic-efficiency/dist/index.js";

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
try {
  const { settleRiicMaaScheduleEfficiency } = await vite.ssrLoadModule("/src/utils/riic/l79-preview-efficiency-settlement.js");
  const { getRiicLayer3SupportRoomPlacements, getRiicLayer3RuleConditionChecks } = await vite.ssrLoadModule("/src/utils/riic/l30-rules.js");
  const { createRiicRoomGroupFallbackPlan } = await vite.ssrLoadModule("/src/utils/riic/l63-fallback.js");
  const { buildRiicAutomaticRoomGroupSelections } = await vite.ssrLoadModule("/src/utils/riic/l70-automatic-room-selection.js");
  const { loadRiicStaticRoomCandidateCatalog } = await vite.ssrLoadModule("/src/utils/riic/l10-catalog.js");
  const morphs = { charId: "char_4152_morphs", name: "莫菲丝", elite: 2, level: 1 };
  const iris = { charId: "char_338_iris", name: "爱丽丝", elite: 0, level: 1 };
  const renatu = { charId: "char_4241_renatu", name: "初旬", elite: 2, level: 1 };
  const settlement = (elite, level, present, hireElite = 2) => settleRiicMaaScheduleEfficiency({
    schedule: { plans: [{ duration: 1440, rooms: {
      trading: [{ level: 3, product: "LMD", operators: ["莫菲丝"] }],
      dormitory: [{ level, operators: present ? ["爱丽丝"] : [] }],
      hire: [{ level: 3, operators: ["初旬"] }],
    } }] },
    operatorProfiles: [{ ...morphs, elite }, iris, { ...renatu, elite: hireElite }],
  }).states[0].rooms;
  const trading = (rooms) => rooms.find((room) => room.facility === "trading").efficiency;
  assert.equal(trading(settlement(0, 5, true)), 121);
  assert.equal(trading(settlement(2, 5, true)), 141);
  assert.equal(trading(settlement(2, 5, false)), 126);
  assert.equal(trading(settlement(2, 4, true)), 138);
  assert.equal(trading(settlement(2, 1, true)), 129);
  assert.equal(trading(settlement(2, 2, true)), 132);
  assert.equal(trading(settlement(2, 3, true)), 135);
  assert.equal(trading(settlement(2, 4, false)), 126);
  assert.equal(settlement(2, 5, true).find((room) => room.facility === "hire").efficiency, 145);
  assert.equal(settlement(2, 5, true, 0).find((room) => room.facility === "hire").efficiency, 130);
  const placement = (level, claimedOperatorIds = []) => getRiicLayer3SupportRoomPlacements({
    roomAssignments: [{ roomType: "trading", operatorIds: [morphs.charId] }],
    ownedOperators: [morphs, iris], claimedOperatorIds,
    layoutData: { facilities: [{ facilityType: "dormitory", stationLevel: level }] },
  }).dormitory || [];
  assert.equal(placement(5)[0]?.stationLevel, 5);
  assert.equal(placement(4).length, 0);
  assert.equal(placement(5, [iris.charId]).length, 0);
  const ruleCheck = getRiicLayer3RuleConditionChecks({
    ownedOperators: [morphs, iris],
    layoutData: { facilities: [{ facilityType: "dormitory", stationLevel: 4 }] },
  }).find((rule) => rule.id.startsWith("莫菲丝E2+爱丽丝E0"));
  assert.equal(ruleCheck.matched, false);
  assert.ok(ruleCheck.facilityConditions.some((condition) => condition.facilityType === "dormitory" && condition.stationLevel === 5 && !condition.matched));
  const candidate = { fallback: { count: 1, candidateOperators: [
    { ...morphs, percent: 40, effectivePercent: 40, basePercent: 25, layer3Bonus: 15 },
    { charId: "other", name: "其他", percent: 30 },
  ] } };
  const choose = (activeOperatorIds) => createRiicRoomGroupFallbackPlan({
    selectedEntries: [{ selectionKey: "trading:0", candidate }], activeOperatorIds,
  }).selectedOperatorIds[0];
  assert.equal(choose([]), morphs.charId);
  assert.equal(choose([iris.charId]), "other");
  const tradeCandidate = {
    ...candidate, key: "trade", candidateScope: { roomType: "trading", product: "lmd" }, operatorIds: [],
  };
  const automaticOptions = {
    groups: [{ id: "trade", facility: "trading", candidateProduct: "lmd" }],
    candidateStatesByGroupId: { trade: { status: "ready", cohorts: [{ id: "trade", teamCount: 1, candidates: [tradeCandidate] }] } },
    ownedOperators: [morphs, iris, { charId: "other", name: "其他", elite: 0, level: 1 }],
    layoutData: { facilities: [{ facilityType: "dormitory", stationLevel: 5 }] },
  };
  const automatic = buildRiicAutomaticRoomGroupSelections(automaticOptions);
  assert.ok(Object.values(automatic.fallbackOperatorIdBySlotKeyByGroup.trade).includes(morphs.charId));
  const occupied = buildRiicAutomaticRoomGroupSelections({
    ...automaticOptions, controlCenterOperatorIds: [iris.charId],
  });
  assert.ok(Object.values(occupied.fallbackOperatorIdBySlotKeyByGroup.trade).includes("other"));
  const segments = (active) => [0, 1].map((index) => ({ index, durationHours: 12, activeTeamIndexes: index === active ? [0] : [] }));
  const crossShiftOptions = {
    groups: [{ id: "power", facility: "power", candidateProduct: "all" }, { id: "trade", facility: "trading", candidateProduct: "lmd" }],
    candidateStatesByGroupId: {
      power: { status: "ready", cohorts: [{ id: "power", teamCount: 1, rotationSegments: segments(0), candidates: [{ key: "power", candidateScope: { roomType: "power", product: "all" }, operatorIds: [], fallback: { count: 1, candidateOperators: [{ ...iris, percent: 30 }] } }] }] },
      trade: { status: "ready", cohorts: [{ id: "trade", teamCount: 1, rotationSegments: segments(1), candidates: [{ key: "trade", candidateScope: { roomType: "trading", product: "lmd" }, operatorIds: [], fallback: { count: 1, candidateOperators: [{ ...morphs, percent: 40, effectivePercent: 40, basePercent: 25, layer3Bonus: 15 }] } }] }] },
    },
    ownedOperators: [morphs, iris],
    layoutData: { facilities: [{ facilityType: "dormitory", stationLevel: 5 }] },
  };
  const crossShift = buildRiicAutomaticRoomGroupSelections(crossShiftOptions);
  assert.deepEqual(crossShift.unavailableGroups, []);
  assert.ok(Object.values(crossShift.fallbackOperatorIdBySlotKeyByGroup.power).includes(iris.charId));
  assert.ok(Object.values(crossShift.fallbackOperatorIdBySlotKeyByGroup.trade).includes(morphs.charId));
  for (const scope of [
    { roomType: "trading", product: "lmd", stationLevel: 3, slotCount: 3 },
    { roomType: "hire", product: "all", stationLevel: 3, slotCount: 1 },
  ]) {
    const catalog = await loadRiicStaticRoomCandidateCatalog(scope);
    assert.ok(JSON.stringify(catalog).includes(scope.roomType === "hire" ? "初旬" : "莫菲丝"));
    assert.ok(!JSON.stringify(catalog).includes("罗兰"));
  }
  const dataDir = new URL("../src/vendor/riic-efficiency/data/", import.meta.url);
  const readJson = async (path) => JSON.parse(await readFile(new URL(path, dataDir), "utf8"));
  const operatorFiles = await readdir(new URL("operators/", dataDir));
  const skills = await Promise.all(operatorFiles.filter((name) => name.endsWith(".json")).map((name) => readJson(`operators/${name}`)));
  const ruleset = await readJson("ruleset.json");
  const catalog = { ...efficiency.createEfficiencyCatalog(skills, (await readJson("terms.json")).terms), ruleset };
  const packageResult = efficiency.calculateEfficiency({
    layout: [{ type: "trading", level: 3 }, { type: "dormitory", level: 5 }],
    plans: [{ duration: 1440, rooms: {
      trading: [{ product: "龙门币", operators: [morphs.name], operatorStates: { [morphs.name]: { ...morphs, mood: 24 } } }],
      dormitory: [{ operators: [iris.name], operatorStates: { [iris.name]: { ...iris, mood: 24 } } }],
    } }],
    settings: { dormFullTreat: true, preferMaxJieEfficiency: true, overflowMode: "continue", droneOverflowMode: "zero", fiammettaMode: "queue", tradeOrderCount: {} },
  }, { catalog, ruleset });
  assert.equal(packageResult.dailyFacilities.find((item) => item.facility.type === "trading").skillEfficiency, 40);
  console.log("RIIC new operator checks passed.");
} finally {
  await vite.close();
}
