import { normalizeMaaQueueFields } from "./riicScheduleQueueName.js";

const STORAGE_KEY = "riic_maa_schedule_editor_route_draft_v1";

export function readRiicScheduleEditorDraft() {
  if (typeof sessionStorage === "undefined") {
    return null;
  }

  try {
    const draft = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (draft?.version !== 1 || !Array.isArray(draft.plans)) return null;
    draft.plans.forEach((plan, index) => {
      normalizeMaaQueueFields(plan, index, draft.usesQueueNames ? undefined : `第${index}1班`);
    });
    return draft;
  } catch {
    return null;
  }
}

export function writeRiicScheduleEditorDraft(draft) {
  if (typeof sessionStorage === "undefined") {
    return;
  }

  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...draft, version: 1, usesQueueNames: true }),
    );
  } catch {
    // Route navigation should remain usable if session storage is unavailable.
  }
}
