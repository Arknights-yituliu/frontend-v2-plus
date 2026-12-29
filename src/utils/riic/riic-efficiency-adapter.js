import {
  BATTLE_RECORD_EXPERIENCE,
  buildDailySanityAmounts,
  buildResultDisplay as buildPackageResultDisplay,
  calculateDroneAcceleration,
  calculateEfficiency,
  completeInferredRooms,
  createEfficiencyCatalog,
  DEFAULT_LMD_DRONE_STRATEGIES,
  facilityId,
  formatBasePointSource as formatPackageBasePointSource,
  RECYCLE_OUTPUT_PRODUCT,
  resizeImportedRooms,
} from "/src/vendor/riic-efficiency/dist/index.js";
import ITEM_INFO from "/src/static/json/material/item_info.json";
import RECYCLE_RULES_DATA from "/src/static/json/tools/riic-recycle-rules.json";
import {
  normalizeRiicOperatorId,
  normalizeRiicOperatorName,
} from "/src/utils/riicOperatorIdentity.js";

export {
  buildDailyOutputDisplay,
  buildEfficiencyNotices,
  buildFacilityStepCards,
  buildFacilityStepPanes,
  calculateSanityValues,
  completeInferredRooms,
  DEFAULT_SANITY_SETTINGS,
  flattenResultDisplay,
  formatDisplayValue,
  formatEfficiencyNumber,
  formatNumber,
  formatProduction,
  resourceLabel,
  signedNumber,
} from "/src/vendor/riic-efficiency/dist/index.js";

// 干员目录数据聚合为单一模块后按需加载（见 ./riic-operator-data.js）：
// 首次打开基建计算页面时拉取一次，不再让 438 个干员 JSON 各自成为独立 chunk。
// 原先的非 eager import.meta.glob 虽标注「按需」，但调用方本就是全量并发加载，
// 只换来 438 个产物文件与 438 次并发请求，并在构建写盘阶段触发 EMFILE。
const rulesetModules = import.meta.glob(
  "/src/vendor/riic-efficiency/data/ruleset.json",
  { eager: true, import: "default" },
);
const termsModules = import.meta.glob(
  "/src/vendor/riic-efficiency/data/terms.json",
  { eager: true, import: "default" },
);

const ruleset = Object.values(rulesetModules)[0];
const termsData = Object.values(termsModules)[0];
if (!ruleset || !termsData) {
  throw new Error("riic-efficiency 规则或术语数据未加载");
}

const itemIdByName = new Map(
  ITEM_INFO.map((item) => [String(item.itemName || "").trim(), String(item.itemId || "")]),
);

function resolveRecycleItem(item) {
  const name = String(item?.name || "").trim();
  const itemId = itemIdByName.get(name);
  if (!name || !itemId) {
    throw new Error(`回收站物品不在本地物品表中：${name || "未知物品"}`);
  }
  return { ...item, itemId, name };
}

function createRecycleRules() {
  const poolStart = Date.parse(RECYCLE_RULES_DATA.poolValidFrom);
  const poolEnd = Date.parse(RECYCLE_RULES_DATA.poolValidUntil);
  const now = Date.now();
  const outputPool =
    Number.isFinite(poolStart) && Number.isFinite(poolEnd) &&
    poolStart <= now && now <= poolEnd
      ? {
          id: RECYCLE_RULES_DATA.outputPool.id,
          extraPoolId: RECYCLE_RULES_DATA.outputPool.extraPoolId,
          extraPoolRequirement:
            RECYCLE_RULES_DATA.outputPool.extraPoolRequirement,
          normalItems: RECYCLE_RULES_DATA.outputPool.normalItems.map(resolveRecycleItem),
          extraItems: RECYCLE_RULES_DATA.outputPool.extraItems.map(resolveRecycleItem),
        }
      : undefined;

  return {
    basicSpeedBuff: RECYCLE_RULES_DATA.basicSpeedBuff,
    phases: RECYCLE_RULES_DATA.phases,
    timeRequirement: RECYCLE_RULES_DATA.timeRequirementSeconds,
    baseCapacity: RECYCLE_RULES_DATA.baseCapacity,
    boostSpeed: RECYCLE_RULES_DATA.boostSpeed,
    boostLimit: RECYCLE_RULES_DATA.boostLimitHours * 3600,
    boostLimitProtect: RECYCLE_RULES_DATA.boostLimitProtectHours * 3600,
    speedUpUnlockLevel: RECYCLE_RULES_DATA.speedUpUnlockLevel,
    twoPersonUnlockLevel: RECYCLE_RULES_DATA.twoPersonUnlockLevel,
    inputItems: RECYCLE_RULES_DATA.inputItems.map((item) => ({
      ...resolveRecycleItem(item),
      addedTime: item.addedHours * 3600,
    })),
    ...(outputPool ? { outputPool } : {}),
  };
}

const recycleRules = createRecycleRules();
const rulesetWithRecycle = { ...ruleset, recycle: recycleRules };

export const RIIC_RECYCLE_BOOST_OPTIONS = Object.freeze(
  recycleRules.inputItems.map(({ itemId, name, addedTime }) => ({
    itemId,
    name,
    addedTime,
  })),
);

let catalogPromise = null;

// 惰性构建干员目录：首次调用时加载聚合后的干员数据并缓存结果。
export function loadRiicEfficiencyCatalog() {
  if (!catalogPromise) {
    catalogPromise = import("./riic-operator-data.js")
      .then(({ RIIC_OPERATOR_PROFILES }) => {
        const loadedCatalog = {
          ...createEfficiencyCatalog(RIIC_OPERATOR_PROFILES, termsData.terms),
          ruleset: rulesetWithRecycle,
        };
        return loadedCatalog;
      })
      .catch((error) => {
        // 加载失败时清空缓存，允许下次重试
        catalogPromise = null;
        throw error;
      });
  }
  return catalogPromise;
}

export function buildResultDisplay(result, options = {}) {
  return buildPackageResultDisplay(result, {
    basePointLabel: (term) => termsData.terms[term]?.name ?? term,
    basePointSource: (source) =>
      formatPackageBasePointSource(source, termsData.terms),
    ...options,
  });
}

export async function calculateRiicDroneAcceleration(result, strategyText = "") {
  const document = result?.document;
  if (!document) {
    return null;
  }

  const catalog = await loadRiicEfficiencyCatalog()
  const override = String(strategyText ?? "").trim();
  const droneDocument = {
    ...document,
    settings: {
      ...(document.settings || {}),
      lmdDroneStrategy: override || undefined,
    },
  };
  const tradingLevels = (document.layout || [])
    .filter((entry) => entry.type === "trading")
    .map((entry) => Number(entry.level));
  const lowestTradingLevel = tradingLevels.length
    ? Math.min(...tradingLevels)
    : undefined;
  const defaultStrategy = [1, 2, 3].includes(lowestTradingLevel)
    ? DEFAULT_LMD_DRONE_STRATEGIES[lowestTradingLevel]
    : "";

  return {
    acceleration: calculateDroneAcceleration(
      droneDocument,
      catalog,
      buildDailySanityAmounts(result),
      { efficiencyResult: result },
    ),
    strategyLabel: override
      ? `自定义策略：${override}`
      : defaultStrategy
        ? `默认策略：${defaultStrategy}`
        : "当前布局没有可用的贸易站策略",
  };
}

const ROOM_TYPE_ALIASES = Object.freeze({ office: "hire" });
const PRODUCT_ALIASES = Object.freeze({
  LMD: "龙门币",
  Orundum: "合成玉",
  "Pure Gold": "赤金",
  "Battle Record": "中级作战记录",
  "Originium Shard": "源石碎片",
});
const PRODUCT_RESOURCE_KEYS = Object.freeze({
  龙门币: "lmd",
  中级作战记录: "exp",
  赤金: "gold",
  合成玉: "orundum",
  源石碎片: "originiumShard",
});
const RESOURCE_LABELS = Object.freeze({
  lmd: ["龙门币", "龙门币/天"],
  exp: ["作战记录", "本/天"],
  gold: ["赤金", "根/天"],
  orundum: ["合成玉", "合成玉/天"],
  originiumShard: ["源石碎片", "片/天"],
  recruitmentRefresh: ["公开招募刷新", "次/天"],
});

export const DEFAULT_RIIC_EFFICIENCY_SETTINGS = Object.freeze({
  clueExchanging: true,
  dormFullTreat: true,
  preferMaxJieEfficiency: true,
  overflowMode: "continue",
  droneOverflowMode: "zero",
  firstItemProgress: 0,
});

export function normalizeRiicEfficiencySettings(value) {
  const source = value && typeof value === "object" ? value : {};
  const firstItemProgress = Number(source.firstItemProgress);
  const recycleBoostItemId = String(source.recycleBoostItemId || "").trim();

  return {
    clueExchanging: source.clueExchanging !== false,
    dormFullTreat: source.dormFullTreat !== false,
    preferMaxJieEfficiency: source.preferMaxJieEfficiency !== false,
    overflowMode: source.overflowMode === "zero" ? "zero" : "continue",
    droneOverflowMode:
      source.droneOverflowMode === "continue" ? "continue" : "zero",
    firstItemProgress: Number.isFinite(firstItemProgress)
      ? Math.max(0, Math.min(1, firstItemProgress))
      : DEFAULT_RIIC_EFFICIENCY_SETTINGS.firstItemProgress,
    ...(RIIC_RECYCLE_BOOST_OPTIONS.some(
      (item) => item.itemId === recycleBoostItemId,
    )
      ? { recycleBoostItemId }
      : {}),
  };
}

function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeRoomType(value) {
  const type = String(value || "").trim();
  return ROOM_TYPE_ALIASES[type] || type;
}

function normalizeProduct(product) {
  const value = String(product || "").trim();
  return PRODUCT_ALIASES[value] || value;
}

function createOperatorStatesById(operatorProfiles) {
  const states = new Map();
  for (const profile of operatorProfiles || []) {
    if (profile?.own === false || profile?.owned === false) continue;
    const charId = normalizeRiicOperatorId(profile?.charId);
    if (!charId) continue;
    const elite = Number(profile.elite ?? -1);
    const level = Number(profile.level);
    const state = {
      ...(Number.isInteger(elite) && elite >= 0 ? { elite } : {}),
      ...(Number.isInteger(level) && level >= 1 ? { level } : {}),
    };
    // 练度来源可能分列阿米娅各形态，基建只使用已持有形态中的最高练度。
    const current = states.get(charId);
    if (
      !current ||
      (state.elite ?? -1) > (current.elite ?? -1) ||
      (state.elite === current.elite && (state.level ?? 0) > (current.level ?? 0))
    ) {
      states.set(charId, state);
    }
  }
  return states;
}

function createOperatorStateByName(statesById, operatorTable) {
  const states = new Map();
  for (const [charId, state] of statesById) {
    const name = String(operatorTable?.[charId]?.name || "").trim();
    if (name) states.set(name, state);
  }
  return states;
}

function createProgressionProfile(statesById) {
  const entries = Object.fromEntries(
    Array.from(statesById, ([id, state]) => [id, { ...state, owned: true }]),
  );
  return { entries };
}

function cloneRoomAssignment(
  room,
  roomType,
  operatorStates,
  craftMaterial,
) {
  if (!room || typeof room !== "object") {
    return room;
  }
  const type = normalizeRoomType(roomType);
  const sourceOperators =
    type === "training" &&
    (Object.hasOwn(room, "operatorsA") || Object.hasOwn(room, "operatorsB"))
      ? [
          ...(Array.isArray(room.operatorsA)
            ? room.operatorsA.slice(0, 1)
            : []),
          ...(Array.isArray(room.operatorsB)
            ? room.operatorsB.slice(0, 1)
            : []),
        ].filter(Boolean)
      : Array.isArray(room.operators)
        ? room.operators.filter(Boolean)
        : [];
  const importedStates = room.operatorStates || {};
  const operators = sourceOperators.map(normalizeRiicOperatorName);
  const states = Object.fromEntries(
    operators.map((name, index) => [
      name,
      {
        ...(importedStates[sourceOperators[index]] || importedStates[name] || {}),
        ...(operatorStates.get(name) || {}),
      },
    ]),
  );
  const product = normalizeProduct(room.product);
  const sourceMaterial = product === "源石碎片"
    ? String(room.sourceMaterial ?? "").trim()
    : "";
  return {
    ...room,
    ...(product ? { product } : {}),
    ...(type === "manufacture" && product === "源石碎片"
      ? {
          sourceMaterial: ["装置", "固源岩"].includes(sourceMaterial)
            ? sourceMaterial
            : craftMaterial,
        }
      : {}),
    ...(operators.length ? { operators } : {}),
    operatorStates: states,
  };
}

function createLayout(rooms) {
  return Object.entries(rooms || {}).flatMap(([rawType, assignments]) => {
    const type = normalizeRoomType(rawType);
    if (!Array.isArray(assignments)) {
      return [];
    }
    return assignments.map((room) => ({
      type,
      level: Math.max(1, Math.floor(toFiniteNumber(room?.level) ?? 1)),
    }));
  });
}

export function buildRiicEfficiencySchedule(
  sourceSchedule,
  {
    maaLayout,
    operatorProfiles = [],
    operatorTable = {},
    orundumCraftMaterial = "orirock",
    efficiencySettings = DEFAULT_RIIC_EFFICIENCY_SETTINGS,
    treatSkillsAsUnlocked = false,
  } = {},
) {
  const sourcePlans = Array.isArray(sourceSchedule?.plans)
    ? sourceSchedule.plans
    : [];
  // MAA 可把多座发电站写在同一间房内，先拆分再按当前布局裁剪计算副本。
  const calculationPlans = maaLayout
    ? resizeImportedRooms(completeInferredRooms(sourcePlans, maaLayout), maaLayout)
    : sourcePlans;
  const statesById = createOperatorStatesById(operatorProfiles);
  const operatorStates = treatSkillsAsUnlocked
    ? new Map()
    : createOperatorStateByName(statesById, operatorTable);
  const craftMaterial = orundumCraftMaterial === "device" ? "装置" : "固源岩";
  const plans = calculationPlans.map((sourcePlan) => {
    const rooms = Object.fromEntries(
      Object.entries(sourcePlan?.rooms || {}).map(([roomType, assignments]) => [
        normalizeRoomType(roomType),
        Array.isArray(assignments)
          ? assignments.map((room) =>
              cloneRoomAssignment(
                room,
                roomType,
                operatorStates,
                craftMaterial,
              ),
            )
          : assignments,
      ]),
    );
    const drones = sourcePlan?.drones
      ? {
          ...sourcePlan.drones,
          index: Math.max(0, Number(sourcePlan.drones.index || 1) - 1),
        }
      : undefined;
    const fiammettaTarget = sourcePlan?.Fiammetta?.enable
      ? normalizeRiicOperatorName(sourcePlan.Fiammetta.target)
      : "";
    return {
      ...sourcePlan,
      rooms,
      ...(drones ? { drones } : {}),
      ...(fiammettaTarget ? { fiammettaTarget } : {}),
      Fiammetta: undefined,
    };
  });
  const layout = maaLayout ?? createLayout(plans[0]?.rooms);
  if (plans.length === 0 || layout.length === 0) {
    throw new Error("排班缺少可供 riic-efficiency 计算的班次或基建布局");
  }

  const roomIndexes = new Map();
  const tradeOrderCount = Object.fromEntries(
    layout.flatMap((entry) => {
      const index = roomIndexes.get(entry.type) || 0;
      roomIndexes.set(entry.type, index + 1);
      return entry.type === "trading"
        ? [[facilityId(entry.type, index), 0]]
        : [];
    }),
  );
  const fiammettaQueue = plans.map((plan) =>
    plan.fiammettaTarget ? { operators: [plan.fiammettaTarget] } : {},
  );
  const normalizedPlans = plans.map(({ fiammettaTarget, ...plan }) => plan);
  const normalizedEfficiencySettings = normalizeRiicEfficiencySettings(
    efficiencySettings,
  );

  return {
    ...sourceSchedule,
    layout,
    plans: normalizedPlans,
    fiammetta: { queue: fiammettaQueue },
    settings: {
      ...normalizedEfficiencySettings,
      ...(treatSkillsAsUnlocked
        ? {
            progressionProfile: createProgressionProfile(statesById),
            treatSkillsAsUnlocked: true,
          }
        : {}),
      fiammettaMode: "queue",
      tradeOrderCount,
    },
  };
}

export async function calculateRiicEfficiency(schedule) {
  const catalog = await loadRiicEfficiencyCatalog()
  return calculateEfficiency(schedule, {
    catalog,
    ruleset: rulesetWithRecycle,
  });
}

function facilityById(plan, key) {
  return (plan?.facilities || []).find(
    (facility) => facility?.facility?.id === key,
  );
}

function resourceAmount(result, product, kind = "production") {
  const output = (result?.dailyOutputs || []).find(
    (item) => item.product === product && item.kind === kind,
  );
  if (output) {
    return toFiniteNumber(output.amountPerDay);
  }
  const production = (result?.dailyProductions || []).find(
    (item) => item.product === product,
  );
  const amountPerDay = toFiniteNumber(
    production?.effectiveAmountPerDay ?? production?.amountPerDay,
  );
  if (amountPerDay === null) {
    return null;
  }
  if (kind !== "net") {
    return amountPerDay;
  }

  const materialPerHour =
    production?.effectiveMaterialPerHour || production?.materialPerHour || {};
  return amountPerDay + (toFiniteNumber(materialPerHour[product]) || 0) * 24;
}

function roomProductKey(room) {
  const product = normalizeProduct(room?.product);
  if (room?.facility === "trading" && product === "合成玉") {
    return "orundum";
  }
  return PRODUCT_RESOURCE_KEYS[product] || "";
}

function createResourceRows(result, { dailyOverview = false } = {}) {
  const outputProducts = {
    lmd: ["龙门币", dailyOverview ? "net" : "production"],
    exp: ["中级作战记录", "production"],
    gold: ["赤金", "net"],
    orundum: ["合成玉", "production"],
    originiumShard: ["源石碎片", "net"],
    recruitmentRefresh: ["公开招募标签刷新次数", "production"],
  };
  const roomCounts = new Map();
  // 效率包按物理设施和产物汇总，同一设施每种产物各有一条记录。
  for (const { facility, production } of result.dailyFacilities || []) {
    if (!production) continue;
    const resource =
      facility.type === "hire"
        ? "recruitmentRefresh"
        : roomProductKey({ facility: facility.type, product: production.product });
    if (resource) {
      roomCounts.set(resource, (roomCounts.get(resource) || 0) + 1);
    }
  }

  return Object.entries(outputProducts).flatMap(
    ([resource, [product, kind]]) => {
      const roomCount = roomCounts.get(resource) || 0;
      const calculatedOutputPerDay = resourceAmount(result, product, kind);
      const grossOutputPerDay = ["lmd", "gold", "originiumShard"].includes(
        resource,
      )
        ? resourceAmount(result, product, "production")
        : null;
      const outputPerDay =
        calculatedOutputPerDay === null
          ? null
          : dailyOverview && resource === "exp"
            ? calculatedOutputPerDay * BATTLE_RECORD_EXPERIENCE
            : calculatedOutputPerDay;
      const canShowWithoutRoom =
        resource === "gold" || (dailyOverview && resource === "lmd");
      if (roomCount === 0 && !(canShowWithoutRoom && outputPerDay !== null)) {
        return [];
      }
      return [
        {
          resource,
          label: RESOURCE_LABELS[resource][0],
          unit: RESOURCE_LABELS[resource][1],
          outputPerDay,
          isCalculated: outputPerDay !== null,
          ...(grossOutputPerDay !== null
            ? {
                grossOutputPerDay,
                grossIsCalculated: true,
              }
            : resource === "lmd" ||
                resource === "gold" ||
                resource === "originiumShard"
              ? {
                  grossOutputPerDay: null,
                  grossIsCalculated: false,
                }
              : {}),
          roomCount,
          calculatedRoomCount: roomCount,
        },
      ];
    },
  );
}

function createRoomRows(result, preview, roomIndexAssignments) {
  const firstStateRooms = preview?.states?.[0]?.rooms || [];
  return firstStateRooms
    .filter((room) => ["trading", "manufacture"].includes(room?.facility))
    .map((room) => {
      const assignedIndex = Number(roomIndexAssignments?.[room.key]);
      const sourceIndex = Number(room.stationIndex);
      const stationIndex =
        Number.isInteger(assignedIndex) && assignedIndex >= 1
          ? assignedIndex - 1
          : sourceIndex;
      const key = `${room.facility}:${stationIndex}`;
      const packageFacilityId = facilityId(room.facility, stationIndex);
      return {
        key,
        facility: room.facility,
        product: String(room.product || ""),
        label: String(room.label || room.key || ""),
        stationIndex,
        segments: result.plans.map((plan, stateIndex) => {
          const facility = facilityById(plan, packageFacilityId);
          return {
            stateIndex,
            calculated: Boolean(facility?.production),
            rate:
              facility?.production?.effectiveAmountPerHour ??
              facility?.production?.amountPerHour ??
              null,
          };
        }),
      };
    })
    .sort((left, right) => {
      const facilityOrder = { trading: 0, manufacture: 1 };
      return (
        facilityOrder[left.facility] - facilityOrder[right.facility] ||
        left.stationIndex - right.stationIndex
      );
    });
}

function createResourceEffect(droneDetail) {
  if (!droneDetail) {
    return { isCalculated: false };
  }
  const material = droneDetail.extraMaterial || {};
  const experienceScale =
    droneDetail.product === "中级作战记录" ? BATTLE_RECORD_EXPERIENCE : 1;
  return {
    isCalculated: true,
    primaryOutput: droneDetail.extraAmount * experienceScale,
    netGold: material["赤金"] ?? null,
    shardConsumption: material["源石碎片"]
      ? Math.max(0, -material["源石碎片"])
      : null,
    lmdConsumption: material["龙门币"]
      ? Math.max(0, -material["龙门币"])
      : null,
    droneAmount: droneDetail?.droneAmount ?? 0,
    sourcePlanIndex: droneDetail?.sourcePlanIndex ?? null,
  };
}

export function createRiicEfficiencyYield(
  result,
  preview,
  roomIndexAssignments = {},
  goldResourceFlow = null,
) {
  const rooms = createRoomRows(result, preview, roomIndexAssignments);
  const droneCandidates = result.maaDroneAcceleration?.candidates || [];
  const droneTargetSettlements = rooms.map((room) => {
    const packageFacilityId = facilityId(room.facility, room.stationIndex);
    const effects = room.segments.map((_, stateIndex) => {
      const candidate = droneCandidates.find(
        (item) =>
          item.planIndex === stateIndex &&
          item.facilityId === packageFacilityId,
      );
      return createResourceEffect(candidate);
    });
    return {
      key: room.key,
      segments: effects.map(({ isCalculated, droneAmount }) => ({
        calculated: isCalculated,
        droneAmount,
      })),
      resourceEffectsBySegment: effects,
    };
  });
  const droneDetailsByState = new Map();
  for (const detail of result.maaDroneAcceleration?.details || []) {
    droneDetailsByState.set(detail.planIndex, detail);
  }
  const droneUsageSegments = result.plans.map((_, stateIndex) => {
    const detail = droneDetailsByState.get(stateIndex);
    return {
      stateIndex,
      availableDroneAmount: detail?.droneAmount ?? null,
      capacityReached: detail?.overflowed === true,
    };
  });
  const dailyProduction = (product) =>
    (result.dailyProductions || []).find((item) => item.product === product);
  const recycleProduction = dailyProduction(RECYCLE_OUTPUT_PRODUCT);
  const recycleMaterialPerHour =
    recycleProduction?.effectiveMaterialPerHour ||
    recycleProduction?.materialPerHour ||
    {};
  const recycleBoostConsumption = Object.entries(recycleMaterialPerHour)
    .filter(([, amount]) => Number(amount) < 0)
    .map(([name, amount]) => ({
      ...resolveRecycleItem({ name }),
      amountPerDay: -Number(amount) * 24,
    }));
  const orundumProduction = dailyProduction("合成玉");
  const shardProduction = dailyProduction("源石碎片");
  const shardMaterials =
    shardProduction?.effectiveMaterialPerHour ||
    shardProduction?.materialPerHour ||
    {};
  const craftMaterial =
    Object.keys(shardMaterials).find((name) => name !== "龙门币") || "";
  const craftMaterialConsumptionPerDay = craftMaterial
    ? Math.max(0, -Number(shardMaterials[craftMaterial]) * 24)
    : 0;
  const lmdConsumptionPerDay = Math.max(
    0,
    -(
      Number(
        (orundumProduction?.effectiveMaterialPerHour ||
          orundumProduction?.materialPerHour)?.["龙门币"] || 0,
      ) +
      Number(shardMaterials["龙门币"] || 0)
    ) * 24,
  );
  const shardConsumptionPerDay = Math.max(
    0,
    -Number(
      (orundumProduction?.effectiveMaterialPerHour ||
        orundumProduction?.materialPerHour)?.["源石碎片"] || 0,
    ) * 24,
  );
  return {
    cycleHours: result.dailyHours,
    resources: createResourceRows(result),
    overviewResources: createResourceRows(result, { dailyOverview: true }),
    recycleOutputs: result.recycleOutputs || [],
    recycleBoostConsumption,
    roomCount: rooms.length,
    calculatedRoomCount: rooms.filter((room) =>
      room.segments.some((segment) => segment.calculated),
    ).length,
    rooms,
    droneTargetSettlements,
    droneUsage: { segments: droneUsageSegments },
    tradingSettlements: rooms
      .filter((room) => room.facility === "trading")
      .map((room) => ({
        key: room.key,
        segments: room.segments.map((segment, stateIndex) => ({
          stateIndex,
          calculated: segment.calculated,
          rate: segment.rate,
        })),
      })),
    resourceFlows: {
      ...(goldResourceFlow
        ? {
            gold: {
              isCalculated: true,
              grossOutputPerDay:
                resourceAmount(result, "赤金", "production") ?? 0,
              tradeConsumptionPerDay:
                goldResourceFlow.tradeConsumptionPerDay ?? 0,
              virtualGoldOutputPerDay:
                goldResourceFlow.virtualGoldOutputPerDay ?? 0,
            },
          }
        : {}),
      orundum: {
        isCalculated: Boolean(orundumProduction || shardProduction),
        craftMaterial,
        craftMaterialLabel: craftMaterial,
        craftMaterialConsumptionPerDay,
        lmdConsumptionPerDay,
        shardConsumptionPerDay,
      },
    },
    assumptions: [],
  };
}

export function maaDroneWarningText(warning) {
  if (typeof warning === "string") {
    return warning;
  }

  return String(warning?.message || "");
}

export function createRiicEfficiencySettlement(result) {
  return {
    cycleHours: result.dailyHours,
    calculationStatus: "calculated",
    warnings: [
      ...(result.warnings || []),
      ...(result.fiammettaWarnings || []),
      ...(result.maaDroneAcceleration?.warnings || []).map(maaDroneWarningText),
    ],
    states: (result.plans || []).map((plan) => ({
      rooms: (plan.facilities || []).map((facility) => ({
        key: `${facility.facility.type}:${facility.facility.index}`,
        efficiency: facility.efficiency,
        efficiencyMetrics: {
          actual: {
            status: "calculated",
            breakdown: {
              baseEfficiency: facility.baseEfficiency,
              moodEfficiency: facility.moodEfficiency,
              operatorEfficiency: facility.operatorEfficiency,
              skillEfficiency: facility.skillEfficiency,
              details: facility.details,
            },
          },
        },
        l79Settlement: facility,
        issues: [],
      })),
    })),
  };
}

function mixedRoomEfficiency(plans, id) {
  let hours = 0;
  let weightedEfficiency = 0;
  for (const plan of plans) {
    const efficiency = facilityById(plan, id)?.efficiency;
    const duration = Number(plan.durationHours);
    if (!Number.isFinite(efficiency) || !Number.isFinite(duration) || duration <= 0) {
      continue;
    }
    hours += duration;
    weightedEfficiency += efficiency * duration;
  }
  return hours ? weightedEfficiency / hours : null;
}

export function createRiicEfficiencyMetrics(result, yieldSummary) {
  const roomsById = new Map();
  for (const { facility, efficiency } of result.dailyFacilities || []) {
    roomsById.set(facility.id, {
      key: facility.id,
      facility: facility.type,
      index: facility.index,
      averageEfficiency: roomsById.has(facility.id)
        ? mixedRoomEfficiency(result.plans, facility.id)
        : efficiency,
    });
  }
  const rooms = [...roomsById.values()];
  const facilitiesByType = new Map();
  for (const { facility: type, averageEfficiency } of rooms) {
    const current = facilitiesByType.get(type) || {
      facility: type,
      averageEfficiency: 0,
      calculatedRoomCount: 0,
      roomCount: 0,
      total: 0,
    };
    current.roomCount += 1;
    if (Number.isFinite(averageEfficiency)) {
      current.total += averageEfficiency;
      current.calculatedRoomCount += 1;
    }
    facilitiesByType.set(type, current);
  }
  const facilities = [...facilitiesByType.values()].map((item) => ({
    ...item,
    averageEfficiency: item.calculatedRoomCount
      ? item.total / item.calculatedRoomCount
      : null,
  }));
  return {
    cycleHours: result.dailyHours,
    roomCount: rooms.length,
    calculatedRoomCount: rooms.filter((room) =>
      Number.isFinite(room.averageEfficiency),
    ).length,
    facilities,
    rooms,
    yield: yieldSummary,
    packageResult: result,
  };
}
