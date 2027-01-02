// A restored file without provenance may be hand-made. Never replace it in a batch.
export function describeTask({ asset, inputs, target, blocked, optional, ...rest }) {
  const signature = JSON.stringify(inputs)
  const present = Boolean(asset.file)
  const changed = present && asset.signature && signature !== asset.signature
  const ready = present && !changed && !asset.invalid
  const protectedFile = present && asset.origin !== 'generated'
  const canGenerate = Boolean(target && !blocked && !protectedFile)
  const problem = asset.invalid || (changed ? '配置已变' : '')
  const status = ready ? ({ generated: '已生成', upload: '已上传' }[asset.origin] || '已导入')
    : problem || (canGenerate ? '待生成' : optional ? '未提供' : '待补充')
  return {
    ...rest, asset, signature, target, blocked, ready, protectedFile, canGenerate, status,
    optional: optional && !present,
    hint: ready ? asset.file.name : protectedFile ? '请核对原图，重新上传或单独生成' : blocked,
  }
}

export function summarizeTasks(rows) {
  const tasks = rows.flatMap(row => row.tasks)
  const required = tasks.filter(task => !task.optional)
  const pending = required.filter(task => !task.ready)
  const notes = rows.flatMap(row => row.notes.map(note => row.label + ' · ' + note))
  return {
    tasks, notes,
    total: required.length,
    ready: required.length - pending.length,
    pending,
    missing: pending.filter(task => task.canGenerate),
    rebuild: tasks.filter(task => task.canGenerate),
  }
}

export async function runCaptures(tasks, capture, onProgress, stopped) {
  const errors = []
  let done = 0
  for (const task of tasks) {
    if (stopped()) break
    onProgress(task, done + errors.length + 1, tasks.length)
    try {
      await capture(task)
      done++
    } catch (error) {
      errors.push(task.name + ' · ' + (error?.message || '生成失败'))
    }
  }
  return { done, errors }
}

export async function verifyImage(file) {
  if (!file?.size) throw new Error('文件为空')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error()
  } catch {
    throw new Error('图片无法读取')
  } finally {
    URL.revokeObjectURL(url)
  }
}

// The game publishes dates in China time. Never use the browser's time zone
// or the synthetic Date.now() fallback in operatorTableV2 for release dates.
export function releaseDay(value) {
  if (!value) return ''
  if (typeof value === 'string' && !/^\d+$/.test(value)) {
    const date = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
    if (date && !/(?:Z|[+-]\d\d:?\d\d)$/i.test(value)) {
      return [date[1], date[2].padStart(2, '0'), date[3].padStart(2, '0')].join('-')
    }
    value = Date.parse(value)
  }
  const time = Number(value)
  if (!Number.isFinite(time) || time <= 0) return ''
  const date = new Date((time < 1e11 ? time * 1000 : time) + 8 * 3600000)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

export function yieldEvents(history, stages, series) {
  const byId = new Map(stages.map(stage => [stage.stageId, stage]))
  const groups = new Map()
  function groupFor(info, event) {
    const rerun = info.stageType === 'ACT_REP'
    const original = rerun && byId.get(info.stageId?.replace(/_rep$/, ''))
    const name = info.zoneName === '新活动关卡' && original?.zoneName
      ? original.zoneName + '·复刻' : info.zoneName || event.zoneName
    const day = releaseDay(info.start || event.startTime)
    const key = [info.zoneId || name, day || info.end || event.endTime, info.stageType].join('/')
    if (!groups.has(key)) groups.set(key, { key, name, day, ids: [], codes: [], end: info.end || event.endTime })
    return groups.get(key)
  }

  // Include the newest event even before it has enough drop samples.
  const latest = stages.filter(s => ['ACT', 'ACT_REP'].includes(s.stageType) && s.start <= Date.now())
    .sort((a, b) => b.start - a.start)[0]
  const latestKey = latest && groupFor(latest, latest).key

  // Multiple events can share the placeholder name “新活动关卡”.
  for (const event of history) {
    const drops = [...(event.actStageList || [])].sort((a, b) =>
      String(a.stageCode).localeCompare(String(b.stageCode), 'en', { numeric: true }),
    )
    for (const drop of drops) {
      const group = groupFor(byId.get(drop.stageId) || drop, event)
      const id = String(drop.itemSeriesId)
      if (series[id] && !group.ids.includes(id)) {
        group.ids.push(id)
        group.codes.push(drop.stageCode)
      }
    }
  }
  return [...groups.values()].filter(event => event.key === latestKey || (event.ids.length >= 2 && event.ids.length <= 3))
    .sort((a, b) => b.day.localeCompare(a.day) || b.end - a.end)
}

function storeName(name) {
  return String(name || '').replace(/[\s「」『』“”·・:：!！,，。]/g, '').replace(/活动商店$/, '')
}

export function matchIssue(event, operators, releases, packs, stores) {
  const sameDay = time => Boolean(event.day) && releaseDay(time) === event.day
  const isGift = op => releases[op.charId]?.obtainApproaches?.includes('活动赠送') || false
  const operatorIds = operators
    .filter(op => sameDay(releases[op.charId]?.updateTime))
    .sort((a, b) => b.rarity - a.rarity || Number(isGift(a)) - Number(isGift(b)))
    .map(op => op.charId)
  const packIds = [...new Set(packs.filter(pack => sameDay(pack.start)).map(pack => String(pack.id)))]
  const pages = []
  for (let i = 0; i < packIds.length; i += 4) pages.push(packIds.slice(i, i + 4))

  const name = storeName(event.name)
  const start = store => store.start ?? store.startTime ?? store.actStartTime
  const dated = stores.filter(store => sameDay(start(store)))
  const exact = store => name && name !== '新活动关卡' && storeName(store.actName) === name
  const store = dated.find(exact) || stores.find(s => exact(s) && !releaseDay(start(s)))
    || (dated.length === 1 ? dated[0] : null)
  return { operatorIds, pages, store }
}
