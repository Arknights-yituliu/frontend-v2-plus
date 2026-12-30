const MAA_ROOM_TYPE_BY_FACILITY = Object.freeze({
  control: "control",
  manufacture: "manufacture",
  trading: "trading",
  power: "power",
  meeting: "meeting",
  office: "hire",
  hire: "hire",
  dormitory: "dormitory",
  processing: "processing",
  training: "training",
  recycle: "recycle",
});

const MAA_PRODUCT_BY_PRODUCT = Object.freeze({
  lmd: "LMD",
  experience: "Battle Record",
  gold: "Pure Gold",
  orundum: "Originium Shard",
});

const ROOM_TYPES_WITH_PRODUCT = new Set(["manufacture", "trading"]);
export const RIIC_TRAINING_ROOM_OPERATOR_SLOT_COUNT = 2;

import {
  normalizeRiicOperatorId,
  normalizeRiicOperatorName,
} from "./riicOperatorIdentity.js";
import {
  createRiicScheduleLayoutFromRooms,
  getRiicMaaRoomSortValue,
} from "./riicScheduleLayout.js";
import { getScheduleQueueName } from "./riicScheduleQueueName.js";

function getOperatorName(operator) {
  const charId = normalizeRiicOperatorId(operator?.charId);
  if (charId === "char_002_amiya") {
    return "阿米娅";
  }

  return normalizeRiicOperatorName(operator?.name);
}

function getRoomOperators(room) {
  return (room?.operators || []).map(getOperatorName).filter(Boolean);
}

export function getRiicMaaRoomType(facility) {
  return MAA_ROOM_TYPE_BY_FACILITY[String(facility || "").trim()] || null;
}

export function prepareRiicMaaScheduleForExport(schedule, options = {}) {
  if (
    !schedule ||
    typeof schedule !== "object" ||
    !Array.isArray(schedule.plans)
  ) {
    return schedule;
  }

  const forceSkipFalse = options.forceSkipFalse === true;

  let hasChanges = false;
  const plans = schedule.plans.map((plan) => {
    const rooms = plan?.rooms;
    if (!rooms || typeof rooms !== "object" || Array.isArray(rooms)) {
      return plan;
    }

    const nextRooms = { ...rooms };
    let planChanged = false;
    if (forceSkipFalse) {
      for (const [roomType, facilityRooms] of Object.entries(nextRooms)) {
        if (!Array.isArray(facilityRooms)) {
          continue;
        }

        let roomListChanged = false;
        const normalizedRooms = facilityRooms.map((room) => {
          if (!room || typeof room !== "object" || room.skip === false) {
            return room;
          }

          roomListChanged = true;
          return { ...room, skip: false };
        });

        if (roomListChanged) {
          nextRooms[roomType] = normalizedRooms;
          planChanged = true;
        }
      }
    }

    if (!planChanged) {
      return plan;
    }
    hasChanges = true;
    return {
      ...plan,
      rooms: nextRooms,
    };
  });

  return hasChanges ? { ...schedule, plans } : schedule;
}

export function addRiicScheduleExportFields(
  schedule,
  { generator, moduleVersions, operators } = {},
) {
  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
    return schedule;
  }

  const nextSchedule = {
    ...schedule,
    metadata: {
      extensionVersion: "2.0",
      generator: { ...generator },
      ...(moduleVersions ? { moduleVersions: { ...moduleVersions } } : {}),
    },
  };

  if (operators === undefined) {
    delete nextSchedule.operators;
  } else {
    nextSchedule.operators = operators;
  }

  return nextSchedule;
}

export function getRiicTrainingRoomOperatorSlots(room) {
  if (
    Object.hasOwn(room || {}, "operatorsA") ||
    Object.hasOwn(room || {}, "operatorsB")
  ) {
    return [
      Array.isArray(room?.operatorsA) ? room.operatorsA[0] : undefined,
      Array.isArray(room?.operatorsB) ? room.operatorsB[0] : undefined,
    ];
  }
  const operators = Array.isArray(room?.operators) ? room.operators : [];
  return [operators[0], operators[1]];
}

export function getRiicTrainingRoomOperators(room) {
  return getRiicTrainingRoomOperatorSlots(room).filter(Boolean);
}

export function convertRiicTrainingRoomOperatorsForMaaExport(schedule) {
  if (
    !schedule ||
    typeof schedule !== "object" ||
    !Array.isArray(schedule.plans)
  ) {
    return schedule;
  }

  let hasChanges = false;
  const plans = schedule.plans.map((plan) => {
    const rooms = plan?.rooms;
    if (
      !rooms ||
      typeof rooms !== "object" ||
      Array.isArray(rooms) ||
      !Array.isArray(rooms.training)
    ) {
      return plan;
    }

    let trainingChanged = false;
    const training = rooms.training.map((room) => {
      if (
        !room ||
        typeof room !== "object" ||
        Array.isArray(room) ||
        !["operators", "operatorsA", "operatorsB"].some((property) =>
          Object.hasOwn(room, property),
        )
      ) {
        return room;
      }

      const slots = getRiicTrainingRoomOperatorSlots(room);
      const nextRoom = { ...room };
      delete nextRoom.operators;
      delete nextRoom.operatorsA;
      delete nextRoom.operatorsB;
      if (slots[0] !== undefined) {
        nextRoom.operatorsA = [slots[0]];
      }
      if (slots[1] !== undefined) {
        nextRoom.operatorsB = [slots[1]];
      }
      trainingChanged = true;
      return nextRoom;
    });

    if (!trainingChanged) {
      return plan;
    }

    hasChanges = true;
    return { ...plan, rooms: { ...rooms, training } };
  });

  return hasChanges ? { ...schedule, plans } : schedule;
}

function getTimeInMinutes(time) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(time || ""));
  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function getDurationMinutes(startTime, endTime) {
  const start = getTimeInMinutes(startTime);
  const end = getTimeInMinutes(endTime);
  if (start === null || end === null) {
    return 0;
  }

  const duration = (end - start + 24 * 60) % (24 * 60);
  return duration || 24 * 60;
}

function getPeriod(startTime, endTime) {
  if (getTimeInMinutes(startTime) === null || getTimeInMinutes(endTime) === null) {
    return [];
  }

  if (startTime < endTime) {
    return [[startTime, endTime]];
  }

  return [
    [startTime, "23:59"],
    ["00:00", endTime],
  ];
}

function getPeriodSegments(startTime, endTime) {
  const start = getTimeInMinutes(startTime);
  const end = getTimeInMinutes(endTime);
  if (start === null || end === null || start === end) {
    return [];
  }

  return start < end
    ? [[start, end]]
    : [[start, 24 * 60], [0, end]];
}

function periodsOverlap(left, right) {
  return left.some(([leftStart, leftEnd]) =>
    right.some(
      ([rightStart, rightEnd]) =>
        leftStart < rightEnd && rightStart < leftEnd,
    ),
  );
}

function getRoomSettingsOverride(room, stateIndex, roomSettingOverrides) {
  const key = `${stateIndex}:${String(room?.key || "").trim()}`;
  const value = roomSettingOverrides?.[key];
  if (!value || typeof value !== "object") {
    return {};
  }

  return Object.fromEntries(
    ["sort", "autofill", "skip"].flatMap((field) =>
      typeof value[field] === "boolean" ? [[field, value[field]]] : [],
    ),
  );
}

function createMaaRoom(
  room,
  stateIndex,
  roomSettingOverrides,
  includeRiicRoomLevels,
  forceSkipFalse,
) {
  const operators = getRoomOperators(room);
  const trainingOperators = operators.slice(
    0,
    RIIC_TRAINING_ROOM_OPERATOR_SLOT_COUNT,
  );
  const maaRoom =
    room?.facility === "training"
      ? {
          ...(trainingOperators[0]
            ? { operatorsA: [trainingOperators[0]] }
            : {}),
          ...(trainingOperators[1]
            ? { operatorsB: [trainingOperators[1]] }
            : {}),
        }
      : {
          operators,
          sort: ["control", "manufacture", "trading"].includes(
            room?.facility,
          ),
        };
  const stationLevel = Number(room?.stationLevel);

  if (includeRiicRoomLevels) {
    maaRoom.level =
      room?.stationLevel !== null &&
      room?.stationLevel !== undefined &&
      Number.isInteger(stationLevel) &&
      stationLevel >= 0
        ? stationLevel
        : null;
  }

  if (room?.facility === "dormitory") {
    maaRoom.sort = false;
    maaRoom.autofill = true;
  } else if (operators.length === 0) {
    maaRoom.skip = true;
  }

  if (ROOM_TYPES_WITH_PRODUCT.has(room?.facility)) {
    const product =
      room?.facility === "trading" && room?.product === "orundum"
        ? "Orundum"
        : MAA_PRODUCT_BY_PRODUCT[room?.product];
    if (product) {
      maaRoom.product = product;
    }
  }

  if (room?.facility === "meeting" && operators.length < 2) {
    maaRoom.autofill = true;
  }

  return {
    ...maaRoom,
    ...getRoomSettingsOverride(room, stateIndex, roomSettingOverrides),
    ...(forceSkipFalse ? { skip: false } : {}),
  };
}

function createPlanRooms(
  rooms,
  stateIndex,
  roomSettingOverrides,
  roomIndexAssignments,
  includeRiicRoomLevels,
  forceSkipFalse,
) {
  const byType = new Map();

  for (const room of rooms || []) {
    const roomType = getRiicMaaRoomType(room?.facility);
    if (!roomType) {
      continue;
    }

    const entries = byType.get(roomType) || [];
    entries.push(room);
    byType.set(roomType, entries);
  }

  const maaRooms = {};
  for (const [roomType, facilityRooms] of byType.entries()) {
    const sortedRooms = [...facilityRooms].sort(
      (left, right) =>
        getRiicMaaRoomSortValue(left, roomIndexAssignments) -
        getRiicMaaRoomSortValue(right, roomIndexAssignments),
    );

    if (
      !includeRiicRoomLevels &&
      roomType !== "dormitory" &&
      sortedRooms.every((room) => getRoomOperators(room).length === 0) &&
      !sortedRooms.some(
        (room) =>
          Object.keys(
            getRoomSettingsOverride(room, stateIndex, roomSettingOverrides),
          ).length > 0,
      )
    ) {
      continue;
    }

    maaRooms[roomType] = sortedRooms.map((room) =>
      createMaaRoom(
        room,
        stateIndex,
        roomSettingOverrides,
        includeRiicRoomLevels,
        forceSkipFalse,
      ),
    );
  }

  return maaRooms;
}

function getDroneSetting(state, drone, roomIndexAssignments = {}) {
  if (drone?.order === "retain") {
    return null;
  }

  const targetKey = String(drone?.target || "").trim();
  if (!targetKey) {
    return null;
  }

  const targetRoom = (state?.rooms || []).find(
    (room) => String(room?.key || "") === targetKey,
  );
  if (!targetRoom || !["trading", "manufacture"].includes(targetRoom.facility)) {
    return null;
  }

  const assignedRoomIndex = Number(
    roomIndexAssignments?.[String(targetRoom.key || "").trim()],
  );
  const stationIndex = Number(targetRoom.stationIndex);
  return {
    enable: true,
    room: targetRoom.facility,
    index:
      Number.isInteger(assignedRoomIndex) && assignedRoomIndex >= 1
        ? assignedRoomIndex
        : Number.isInteger(stationIndex) && stationIndex >= 0
          ? stationIndex + 1
          : 1,
    rule: "all",
    order: drone?.order === "post" ? "post" : "pre",
  };
}

function getFiammettaSetting(shift) {
  const source = shift?.fiammetta;
  return {
    enable: source?.enable === true,
    target: String(source?.target || "").trim(),
    order: source?.order === "post" ? "post" : "pre",
  };
}

/**
 * Serializes the assembled preview only. It deliberately does not inspect or
 * score candidate data: all schedule choices have already happened upstream.
 */
export function buildRiicMaaScheduleFromPreview({
  preview,
  shifts,
  shiftMode,
  title = "一图流基建排班表",
  author = "",
  description = "",
  roomSettingOverrides = {},
  roomIndexAssignments = {},
  recycleBoostItemId = "",
  hasFiammetta = false,
  includeRiicRoomLevels = false,
  forceSkipFalse = false,
  durationSource = "clock",
} = {}) {
  const states = Array.isArray(preview?.states) ? preview.states : [];
  if (states.length === 0) {
    throw new Error("No RIIC schedule preview is available");
  }

  const warnings = new Set();
  const periodEntries = [];
  const plans = states.map((state, index) => {
    const shift = shifts?.[index] || {};
    const nextShift = shifts?.[(index + 1) % states.length] || {};
    const name = getScheduleQueueName(index, shift.name).trim();
    const time = String(shift?.time || "").trim();
    const nextTime = String(nextShift?.time || "").trim();
    const duration = getDurationMinutes(time, nextTime);
    const previewDuration = Math.round(
      Number(state?.durationHours || 0) * 60,
    );
    const periodStart = String(shift?.periodStart || "").trim();
    const periodEnd = String(shift?.periodEnd || "").trim();
    const periodConfigured = Boolean(periodStart || periodEnd);
    const hasCustomPeriod =
      getTimeInMinutes(periodStart) !== null &&
      getTimeInMinutes(periodEnd) !== null &&
      periodStart !== periodEnd;
    const period = hasCustomPeriod
      ? getPeriod(periodStart, periodEnd)
      : getPeriod(time, nextTime);
    if (hasCustomPeriod) {
      periodEntries.push({
        name,
        segments: getPeriodSegments(periodStart, periodEnd),
      });
    } else if (periodConfigured) {
      warnings.add(`“${name}”的换班时间范围无效，已沿用开始时间生成时间段。`);
    }
    const drones = getDroneSetting(
      state,
      shift?.drone,
      roomIndexAssignments,
    );
    const fiammetta = getFiammettaSetting(shift);
    const usesAlternatingDailyPlans = shiftMode === "once" && states.length > 1;

    if (!duration || period.length === 0) {
      warnings.add(`“${name}”的开始时间无效，未写入时间段。`);
    }
    if (usesAlternatingDailyPlans) {
      warnings.add(
        "一天一换时两个队列隔日轮换，已保留两份计划，未写入会重叠的时间段。",
      );
    }
    if (!drones && String(shift?.drone?.target || "").trim()) {
      warnings.add("无人机目标未匹配到可导出的贸易站或制造站。");
    }

    const plan = {
      name,
      duration:
        durationSource === "preview"
          ? previewDuration || duration
          : duration || previewDuration,
      rooms: createPlanRooms(
        state?.rooms,
        index,
        roomSettingOverrides,
        roomIndexAssignments,
        includeRiicRoomLevels,
        forceSkipFalse,
      ),
    };

    const shiftDescription = String(shift?.description || "").trim();
    const shiftDescriptionPost = String(shift?.descriptionPost || "").trim();
    if (shiftDescription) {
      plan.description = shiftDescription;
    }
    if (shiftDescriptionPost) {
      plan.description_post = shiftDescriptionPost;
    }
    if (period.length && !usesAlternatingDailyPlans) {
      plan.period = period;
    }
    if (drones) {
      plan.drones = drones;
    }
    if (hasFiammetta) {
      plan.Fiammetta = fiammetta;
      if (fiammetta.enable && !fiammetta.target) {
        warnings.add(`“${name}”已启用菲亚梅塔，但未选择回复目标。`);
      }
    }

    return plan;
  });

  for (let leftIndex = 0; leftIndex < periodEntries.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < periodEntries.length;
      rightIndex += 1
    ) {
      const left = periodEntries[leftIndex];
      const right = periodEntries[rightIndex];
      if (periodsOverlap(left.segments, right.segments)) {
        warnings.add(
          `“${left.name}”与“${right.name}”的换班时间范围存在重叠，仍将继续导出。`,
        );
      }
    }
  }

  const planTimes = plans.length;
  const layout = createRiicScheduleLayoutFromRooms(
    states[0]?.rooms,
    roomIndexAssignments,
  );

  return {
    schedule: {
      planTimes: `${planTimes}班`,
      layout,
      title: String(title || "一图流基建排班表").trim(),
      author: String(author || "").trim(),
      description:
        String(description || "").trim() || "由一图流基建排班表生成器导出。",
      ...(String(recycleBoostItemId || "").trim()
        ? { settings: { recycleBoostItemId: String(recycleBoostItemId).trim() } }
        : {}),
      plans,
    },
    warnings: [...warnings],
  };
}
