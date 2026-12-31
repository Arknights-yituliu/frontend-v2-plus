import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "vite";
import {
  createMaaEditorPlans,
  formatMaaQueueLabel,
  getMaaCalculationQueueNames,
  normalizeMaaQueueFields,
} from "../src/utils/riicScheduleQueueName.js";

const projectRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const vendorRoot = path.join(projectRoot, "src", "vendor", "riic-efficiency");

const INFERENCE_EXPORTS = [
  "inferScheduleLayout",
  "completeInferredRooms",
  "dormitoryLevels",
  "importPowerSummary",
  "resizeImportedRooms",
];

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

// 直接导入和从横、竖版编辑器转入应得到相同的队列编号。
const queuePlans = [
  { name: "队列2", description: "队列2的描述", description_post: "自定义说明" },
  { name: " " },
  { name: "队列3" },
];
const queueNames = ["队列1", "队列2", "队列3"];
assert.deepEqual(getMaaCalculationQueueNames(queuePlans), queueNames);
assert.equal(queuePlans[0].name, "队列2", "计算副本不能改写源排班");
assert.equal(formatMaaQueueLabel(0, queuePlans[0].name), "队列1");
assert.equal(formatMaaQueueLabel(1, ""), "队列2");
queuePlans.forEach((plan, index) => normalizeMaaQueueFields(plan, index));
assert.deepEqual(queuePlans.map((plan) => plan.name), queueNames);
assert.equal(queuePlans[0].description, "队列1的描述");
assert.equal(queuePlans[0].description_post, "自定义说明");
assert.deepEqual(getMaaCalculationQueueNames([{ name: "早班" }, { name: "早班" }, { name: "夜班" }]), [
  "队列1（早班）", "队列2（早班）", "夜班",
]);
const template = await readJson(path.join(projectRoot, "src/static/json/build/plans_template.json"));
const editorPlans = createMaaEditorPlans(template);
assert.deepEqual(editorPlans.slice(0, 3).map((plan) => plan.name), queueNames);
assert.notEqual(editorPlans[0].rooms, template[0].rooms, "横、竖版不能修改共享模板");

async function loadRuntime() {
  const engine = await import(
    pathToFileURL(path.join(vendorRoot, "dist", "index.js")).href
  );
  const operatorFiles = await readdir(path.join(vendorRoot, "data", "operators"));
  const skillFiles = await Promise.all(
    operatorFiles
      .filter((fileName) => fileName.endsWith(".json"))
      .map((fileName) =>
        readJson(path.join(vendorRoot, "data", "operators", fileName)),
      ),
  );
  const termsData = await readJson(path.join(vendorRoot, "data", "terms.json"));
  const ruleset = await readJson(path.join(vendorRoot, "data", "ruleset.json"));
  const catalog = {
    ...engine.createEfficiencyCatalog(skillFiles, termsData.terms),
    ruleset,
  };

  return { engine, catalog, ruleset };
}

function assignment(operators, product) {
  return {
    operators,
    ...(product ? { product } : {}),
    operatorStates: Object.fromEntries(
      operators.map((name) => [name, { elite: 2, level: 1, mood: 24 }]),
    ),
  };
}

// 243 布局的 MAA 排班：2 贸易 / 4 制造 / 3 发电，宿舍故意留空由推测补齐。
function createPlans() {
  return [
    {
      name: "A班",
      duration: 1440,
      rooms: {
        control: [assignment(["阿米娅", "巫恋"])],
        trading: [
          assignment(["巫恋", "但书", "温蒂"], "龙门币"),
          assignment(["帕拉斯", "霜叶"], "龙门币"),
        ],
        manufacture: [
          assignment(["巫恋", "但书", "温蒂"], "中级作战记录"),
          assignment(["帕拉斯", "霜叶", "Lancet-2"], "中级作战记录"),
          assignment(["巫恋", "帕拉斯", "霜叶"], "中级作战记录"),
          assignment(["但书", "温蒂"], "中级作战记录"),
        ],
        power: [
          assignment(["Lancet-2"]),
          assignment(["Lancet-2"]),
          assignment(["Lancet-2"]),
        ],
        meeting: [assignment(["但书"])],
        processing: [assignment(["温蒂"])],
        hire: [assignment(["帕拉斯"])],
      },
    },
  ];
}

function levelsOf(layout, type) {
  return layout
    .filter((entry) => entry.type === type)
    .map((entry) => entry.level);
}

const { engine, catalog, ruleset } = await loadRuntime();

for (const name of INFERENCE_EXPORTS) {
  assert.equal(
    typeof engine[name],
    "function",
    `运行时包未导出设施等级推测所需的 ${name}`,
  );
}

const plans = createPlans();
const layout = engine.inferScheduleLayout(plans);

assert.deepEqual(levelsOf(layout, "trading"), [3, 2], "贸易站等级应等于房间在岗人数");
assert.deepEqual(
  levelsOf(layout, "manufacture"),
  [3, 3, 3, 2],
  "制造站等级应等于房间在岗人数",
);
assert.deepEqual(levelsOf(layout, "power"), [3, 3, 3], "发电站等级恒为 3");
assert.deepEqual(levelsOf(layout, "control"), [5], "控制中枢恒为 5 级");
assert.deepEqual(
  levelsOf(layout, "dormitory"),
  [5, 5, 5, 5],
  "3 电 243 的剩余电量应把 4 间宿舍升满",
);

const completedPlans = engine.completeInferredRooms(plans, layout);
assert.equal(
  completedPlans[0].rooms.dormitory?.length,
  levelsOf(layout, "dormitory").length,
  "completeInferredRooms 应按布局补齐缺失的宿舍房间",
);

const settings = {
  clueExchanging: true,
  dormFullTreat: true,
  preferMaxJieEfficiency: true,
  overflowMode: "continue",
  droneOverflowMode: "zero",
  fiammettaMode: "queue",
  tradeOrderCount: {},
};

const withLayout = engine.calculateEfficiency(
  { layout, settings, plans: completedPlans },
  { catalog, ruleset },
);
assert.equal(withLayout.layoutSource, "document", "显式 layout 应直接使用");
assert.equal(withLayout.dailyHours, 24, "1440 分钟班次应结算为 24 小时周期");
assert.ok(withLayout.dailyFacilities.length > 0, "结算结果应包含设施效率");

for (const period of [
  [["00:00", "23:59"]],
  [["08:00", "07:59"]],
  [["08:00", "23:59"], ["00:00", "07:59"]],
]) {
  const timed = engine.calculateEfficiency(
    { layout, settings, plans: [{ ...completedPlans[0], period }] },
    { catalog, ruleset },
  );
  assert.equal(timed.dailyHours, 24, "单班覆盖全天应按 24 小时结算");
  assert.deepEqual(timed.dailyOutputs, withLayout.dailyOutputs);
}

const withoutLayout = engine.calculateEfficiency(
  { settings, plans },
  { catalog, ruleset },
);
assert.equal(
  withoutLayout.layoutSource,
  "inferred",
  "缺少 layout 时运行时包应回退到推测布局",
);
assert.equal(withoutLayout.dailyHours, 24, "推测布局不应改变班次周期");

// 无人机开启时仍要走通展示模型：MAA 无人机结果不能直接当作 droneAcceleration 传入。
const dronePlans = completedPlans.map((plan, planIndex) => ({
  ...plan,
  ...(planIndex === 0
    ? { drones: { enable: true, room: "trading", index: 0, rule: "all", order: "pre" } }
    : {}),
}));
const droneResult = engine.calculateEfficiency(
  { layout, settings, plans: dronePlans },
  { catalog, ruleset },
);
assert.equal(droneResult.maaDroneAcceleration?.enabled, true, "无人机排班应产出加速结果");

const droneDisplay = engine.buildResultDisplay(droneResult, {
  sanityValues: engine.calculateSanityValues(engine.DEFAULT_SANITY_SETTINGS),
});
assert.ok(
  droneDisplay.calculationSteps.maaDrone,
  "无人机开启时应能构建 MAA 无人机展示分区",
);

const scheduleDocument = { layout, settings, plans: completedPlans };
const droneAcceleration = engine.calculateDroneAcceleration(
  scheduleDocument,
  catalog,
  engine.buildDailySanityAmounts(withLayout),
  { efficiencyResult: withLayout },
);
assert.ok(
  droneAcceleration.scenarios.some((scenario) => scenario.key === "龙门币策略"),
  "没有启用 MAA 无人机时应能生成龙门币策略场景",
);
const strategyDisplay = engine.buildResultDisplay(withLayout, {
  sanityValues: engine.calculateSanityValues(engine.DEFAULT_SANITY_SETTINGS),
  resourceAmountDisplayMode: "both",
  droneAcceleration,
});
assert.ok(
  strategyDisplay.droneScenarios.length > 0,
  "通用无人机策略应能生成场景展示数据",
);
assert.ok(
  strategyDisplay.calculationSteps.dailyOutput,
  "展示模型应包含队列计算明细",
);
assert.ok(
  strategyDisplay.droneScenarios.some(
    (scenario) => scenario.baseRateLines?.length || scenario.baseRate,
  ),
  "二者都显示时赤金或作战记录加速项应包含数量和点数基础产出",
);

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const {
    inferRiicScheduleLayout,
    reconcileRiicScheduleLayout,
    resolveRiicScheduleLayout,
  } = await vite.ssrLoadModule("/src/utils/riicScheduleLayout.js");
  const runOrderOperators = ["但书", "龙舌兰", "佩佩"];
  const runnerPlans = [{
    duration: 1440,
    rooms: {
      control: [{}],
      trading: [{ operators: ["德克萨斯"], runOrderOperators, product: "LMD" }],
      power: [{ operators: ["翎羽"] }],
    },
  }];
  const beforeInference = structuredClone(runnerPlans);
  const inferred = inferRiicScheduleLayout(runnerPlans);
  assert.deepEqual(levelsOf(inferred, "trading"), [1], "推测设施等级时只统计常驻干员");
  assert.deepEqual(levelsOf(inferred, "dormitory"), [3, 2, 1, 1], "跑单槽位不能改变宿舍电力预算");
  const acrossShifts = inferRiicScheduleLayout([
    ...runnerPlans,
    { rooms: { trading: [{ operators: ["能天使", "拉普兰德"] }, { runOrderOperators: ["但书"] }] } },
  ]);
  assert.deepEqual(levelsOf(acrossShifts, "trading"), [2, 3], "跨班取常驻人数峰值，只有跑单干员时按空房默认三级");
  const resolved = resolveRiicScheduleLayout({ plans: runnerPlans });
  assert.deepEqual(resolved.find((room) => room.type === "trading"), {
    type: "trading", level: 1, position: "B101",
  });
  assert.deepEqual(reconcileRiicScheduleLayout(resolved, inferred), resolved, "编辑器保存时保留推测布局");
  const explicit = [{ type: "trading", level: 2, position: "B101" }];
  assert.deepEqual(resolveRiicScheduleLayout({ plans: runnerPlans, layout: explicit }), explicit);
  const legacy = resolveRiicScheduleLayout({ plans: runnerPlans, scheduleType: { trading: 2, dormitory: 0 } });
  assert.deepEqual(levelsOf(legacy, "trading"), [1, 3]);
  assert.deepEqual(levelsOf(legacy, "dormitory"), []);
  assert.deepEqual(runnerPlans, beforeInference, "推测布局不能修改原始排班或跑单干员");

  // 除跑单槽位外，与效率包对照跨班人数、合并发电站和功能房电力临界值。
  const roomsByStaff = (...counts) => counts.map((count) => ({ operators: Array(count).fill("干员") }));
  for (const sample of [
    plans,
    [{ rooms: { trading: roomsByStaff(3, 1, 1), power: roomsByStaff(1) } }],
    [{ rooms: { trading: roomsByStaff(3, 2), power: roomsByStaff(1) } }],
    [{ rooms: { trading: roomsByStaff(3, 3), manufacture: roomsByStaff(3, 3, 3, 3, 3), power: roomsByStaff(2) } }],
    [
      { rooms: { manufacture: roomsByStaff(1, 0), power: roomsByStaff(3) } },
      { rooms: { manufacture: roomsByStaff(2, 0, 1), power: roomsByStaff(1, 1) } },
    ],
  ]) {
    assert.deepEqual(inferRiicScheduleLayout(sample), engine.inferScheduleLayout(sample));
  }

  const {
    buildRiicEfficiencySchedule,
    calculateRiicEfficiency,
    createRiicEfficiencyMetrics,
    createRiicEfficiencyYield,
  } = await vite.ssrLoadModule("/src/utils/riic/riic-efficiency-adapter.js");
  const runnerDocument = buildRiicEfficiencySchedule({ plans: runnerPlans }, { maaLayout: resolved });
  const runnerResult = await calculateRiicEfficiency(runnerDocument);
  assert.equal(runnerResult.layoutSource, "document", "计算时应沿用一图流推测结果");
  assert.deepEqual(levelsOf(runnerDocument.layout, "trading"), [1]);
  assert.deepEqual(runnerPlans, beforeInference, "计算副本不能改变原始跑单名单");

  const imported = {
    plans: [{
      duration: 1440,
      rooms: {
        trading: [assignment(["能天使", "德克萨斯", "拉普兰德"], "LMD")],
        power: [assignment(["翎羽", "Lancet-2", "清道夫"])],
      },
    }],
  };
  const original = structuredClone(imported);
  const forLevel = (level) => buildRiicEfficiencySchedule(imported, {
    maaLayout: [
      { type: "trading", level },
      ...Array.from({ length: 3 }, () => ({ type: "power", level: 3 })),
    ],
  });
  const reduced = forLevel(1);
  const reducedRooms = reduced.plans[0].rooms;
  assert.deepEqual(reducedRooms.trading[0].operators, ["能天使"]);
  assert.deepEqual(Object.keys(reducedRooms.trading[0].operatorStates), ["能天使"]);
  assert.deepEqual(reducedRooms.power.map((room) => room.operators), [["翎羽"], ["Lancet-2"], ["清道夫"]]);
  const reducedResult = await calculateRiicEfficiency(reduced);
  assert.equal(reducedResult.plans[0].facilities.find((room) => room.facility.type === "trading").efficiency, 136);
  assert.deepEqual(forLevel(3).plans[0].rooms.trading[0].operators, ["能天使", "德克萨斯", "拉普兰德"]);
  assert.deepEqual(imported, original, "布局裁剪不能改变原始排班");

  const shards = {
    plans: [{
      duration: 1440,
      rooms: {
        manufacture: [
          { ...assignment(["砾"], "Originium Shard"), sourceMaterial: "装置" },
          assignment(["霜叶"], "Originium Shard"),
        ],
      },
    }],
  };
  const shardDocument = buildRiicEfficiencySchedule(shards, {
    maaLayout: [{ type: "manufacture", level: 3 }, { type: "manufacture", level: 3 }],
  });
  const factories = (await calculateRiicEfficiency(shardDocument)).plans[0].facilities;
  assert.deepEqual(factories[0].production.materialPerHour, { 装置: -1.01, 龙门币: -1010 });
  assert.equal(factories[1].production.materialPerHour.固源岩, -2.02, "未指定原料时沿用固源岩");
  const generated = buildRiicEfficiencySchedule(shards, { orundumCraftMaterial: "device" });
  assert.equal(generated.plans[0].rooms.manufacture[1].sourceMaterial, "装置");

  const operatorTable = await readJson(path.join(projectRoot, "public/json/operator/character_table_simple.v2.json"));
  const amiya = [
    { charId: "char_002_amiya", elite: 0, level: 40 },
    { charId: "char_1001_amiya2", elite: 1, level: 35 },
    { charId: "char_1037_amiya3", elite: 2, level: 30 },
  ];
  const dormitory = (operatorProfiles) => buildRiicEfficiencySchedule({
    plans: [{
      duration: 720,
      rooms: { dormitory: [{ operators: ["阿米娅", "砾"], operatorStates: { 阿米娅: { mood: 12 } } }] },
    }],
  }, { maaLayout: [{ type: "dormitory", level: 5 }], operatorProfiles, operatorTable });
  for (const profiles of [amiya, [...amiya].reverse(), amiya.slice(1)]) {
    const document = dormitory(profiles);
    assert.deepEqual(document.plans[0].rooms.dormitory[0].operatorStates.阿米娅, {
      mood: 12, elite: 2, level: 30,
    });
    const result = await calculateRiicEfficiency(document);
    assert.equal(result.plans[0].dormitoryRecoveries[0].operators[1].rate, 4.15);
  }
  const lower = dormitory([amiya[0], { ...amiya[1], elite: 0 }, { ...amiya[2], own: false }]);
  assert.deepEqual(lower.plans[0].rooms.dormitory[0].operatorStates.阿米娅, {
    mood: 12, elite: 0, level: 40,
  });
  const unlocked = buildRiicEfficiencySchedule(imported, {
    operatorProfiles: amiya,
    treatSkillsAsUnlocked: true,
  });
  assert.deepEqual(unlocked.settings.progressionProfile.entries, {
    char_002_amiya: { elite: 2, level: 30, owned: true },
  });

  for (const name of ["阿米娅（近卫）", "阿米娅（医疗）", "阿米娅(近卫)", "阿米娅(医疗)"]) {
    const document = buildRiicEfficiencySchedule({
      plans: [{
        duration: 480,
        rooms: {
          control: [{ operators: [name], operatorStates: { [name]: { mood: 4 } } }],
          dormitory: [{ operators: ["菲亚梅塔"] }],
        },
        Fiammetta: { enable: true, target: name },
      }],
    }, {
      maaLayout: [{ type: "control", level: 5 }, { type: "dormitory", level: 5 }],
      operatorProfiles: amiya,
      operatorTable,
    });
    const result = await calculateRiicEfficiency(document);
    const mood = result.plans[0].moods.find((entry) => entry.operator === "阿米娅");
    assert.equal(mood.start, 24, `菲亚梅塔应在上班前恢复${name}的心情`);
    assert.ok(Math.abs(mood.end - 16.4) < 1e-6, `${name}上班 8 小时后应剩余 16.4 心情`);
  }

  // 同一座制造站先产 8 小时赤金，后 16 小时换产，生成器仍应统计为一间。
  const factoryPlan = (duration, name, product) => ({
    duration,
    rooms: { manufacture: [{ level: 3, ...assignment([name], product) }] },
  });
  const mixedProduction = (product) => calculateRiicEfficiency(buildRiicEfficiencySchedule({
    plans: [factoryPlan(480, "砾", "Pure Gold"), factoryPlan(960, "霜叶", product)],
  }));
  const mixed = await mixedProduction("Battle Record");
  const summary = createRiicEfficiencyYield(mixed);
  const metrics = createRiicEfficiencyMetrics(mixed, summary);
  assert.equal(metrics.roomCount, 1);
  assert.equal(metrics.facilities[0].calculatedRoomCount, 1);
  assert.equal(metrics.rooms[0].averageEfficiency, (136 * 8 + 131 * 16) / 24);
  for (const rows of [summary.resources, summary.overviewResources]) {
    assert.equal(rows.find((row) => row.resource === "exp")?.roomCount, 1);
    assert.equal(rows.find((row) => row.resource === "gold")?.roomCount, 1);
  }
  const mixedShards = createRiicEfficiencyYield(await mixedProduction("Originium Shard"));
  assert.equal(mixedShards.resourceFlows.orundum.craftMaterial, "固源岩");
  assert.equal(mixedShards.resourceFlows.orundum.craftMaterialConsumptionPerDay, 32.32);
} finally {
  await vite.close();
}

console.log("check-riic-maa-calculator: 排班导入、布局推测与裁剪、练度、混产及无人机检查通过");
