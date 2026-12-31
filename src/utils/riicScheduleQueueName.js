export function getScheduleQueueName(index, name) {
  return typeof name === "string" && name.trim() ? name : `队列${Number(index) + 1}`;
}

// “队列N”是模板默认名，编号只取决于执行位置。其他名称由用户维护。
function getMaaQueueName(index, name) {
  const value = typeof name === "string" ? name.trim() : "";
  return value && !/^队列[1-9]\d*$/.test(value) ? name : getScheduleQueueName(index);
}

export function formatMaaQueueLabel(index, name) {
  const number = getScheduleQueueName(index);
  const title = getMaaQueueName(index, name).trim();
  return title === number ? number : `${number}（${title}）`;
}

// 只在计算副本上区分同名队列，保留转回编辑器的原始名称。
export function getMaaCalculationQueueNames(plans) {
  const names = plans.map((plan, index) => getMaaQueueName(index, plan.name).trim());
  const counts = new Map();
  for (const name of names) {
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const labels = names.map((name, index) => counts.get(name) > 1 ? formatMaaQueueLabel(index, name) : name);
  // 自定义名也可能恰好等于另一队列补上编号后的标题。
  return new Set(labels).size === labels.length ? labels : names.map((name, index) => formatMaaQueueLabel(index, name));
}

// 复制、导入或恢复模板时只替换自动生成的字段，保留手写说明。
export function normalizeMaaQueueFields(plan, index, previousDefaultName) {
  const defaultName = getScheduleQueueName(index);
  const name = typeof plan.name === "string" ? plan.name.trim() : "";
  plan.name = name === previousDefaultName ? defaultName : getMaaQueueName(index, plan.name);
  const oldName = previousDefaultName || (plan.name === defaultName ? name : "");
  if (!oldName || oldName === defaultName) return;
  if (plan.description === `${oldName}的描述`) plan.description = `${defaultName}的描述`;
  if (plan.description_post === `${oldName}完成后的描述`) plan.description_post = `${defaultName}完成后的描述`;
}

export function createMaaEditorPlans(template) {
  const plans = JSON.parse(JSON.stringify(template));
  plans.forEach((plan, index) => normalizeMaaQueueFields(plan, index, plan.name));
  return plans;
}
