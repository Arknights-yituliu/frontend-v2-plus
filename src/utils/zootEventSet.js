// 国服公告（上海时间）。复刻可能同时开放多区，不能按活动编号或固定周差推算。
// https://ak.hypergryph.com/news/4912 、4913、0787
const calendar = {
  act47side: { name: '未许之地·复刻', starts: ['2026-12-16T04:00', '2026-12-16T04:00'], end: '2026-12-26T04:00' },
  act56side: { name: '星星不愿入睡', starts: ['2026-12-02T12:00', '2026-12-09T16:00'], end: '2026-12-16T04:00' },
  act55side: { starts: ['2026-11-01T16:00', '2026-11-08T16:00', '2026-11-15T16:00'], end: '2026-11-22T04:00' },
}
const timestamp = date => date ? Date.parse(`${date}:00+08:00`) : 0
const labels = ['普通关', 'EX 关', 'S 关', '特别关']

// 一图流关卡数据提供最新活动窗口；公告补充未收录的复刻及分区开放时间。
export function eventSchedule(stages = []) {
  const windows = new Map()
  for (const [key, info] of Object.entries(calendar)) {
    windows.set(key, { key, name: info.name, start: timestamp(info.starts[0]), end: timestamp(info.end) })
  }
  for (const { stageId, stageType, zoneName, start, end } of stages) {
    if (!['ACT', 'ACT_REP'].includes(stageType) || !zoneName || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue
    const key = /^(act\d+(?:side|mini))_/.exec(stageId)?.[1]
    if (!key) continue
    const known = windows.get(key)
    if (known && start < known.end) {
      if (!known.name && start === known.start) known.name = zoneName
      continue
    }
    windows.set(key, { key, name: zoneName, start, end })
  }
  return windows
}

export function eventCountdown(windows, now) {
  let current
  for (const item of windows.values()) {
    if (item.name && item.start <= now && now < item.end && (!current || item.start > current.start)) current = item
  }
  if (!current) return null
  const seconds = Math.ceil((current.end - now) / 1000)
  const days = Math.floor(seconds / 86400)
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
  return { ...current, urgent: seconds <= 86400, text: days ? `${days} 天 ${clock}` : clock }
}

export function eventCatalog(levels, now = Date.now(), windows = eventSchedule()) {
  const events = new Map()
  for (const level of levels) {
    const id = level.stage_id ?? level.stageId ?? ''
    const match = /^(act(\d+)(?:side|mini))_/.exec(id)
    const code = level.cat_three ?? level.catThree
    if (!match || !code) continue
    const [, key, number] = match
    const period = windows.get(key)
    const schedule = calendar[key]
    if (!events.has(key)) events.set(key, {
      key, number: Number(number), name: period?.name ?? level.cat_two ?? level.catTwo,
      start: period?.start ?? 0, end: period?.end ?? 0, stages: new Map(),
    })
    const hard = id.endsWith('#f#')
    const phase = /-EX-?\d/i.test(code) ? 1 : /-S-?\d/i.test(code) ? 2 : /-(MO|P|SP)-?\d/i.test(code) ? 3 : 0
    const start = schedule && period?.start === timestamp(schedule.starts[0]) ? schedule.starts[phase]
      : period && !phase ? new Date(period.start + 8 * 3600000).toISOString().slice(0, 16) : undefined
    const stage = { id, base: id.replace(/#f#$/, ''), code, name: level.name, hard, phase, activity: true,
      levelId: level.level_id ?? level.levelId, start }
    events.get(key).stages.set(id, stage)
  }
  const catalog = [...events.values()]
  for (const event of catalog) {
    event.groups = []
    labels.forEach((label, phase) => {
      const stages = [...event.stages.values()].filter(s => s.phase === phase)
      if (!stages.length) return
      stages.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }) || Number(a.hard) - Number(b.hard))
      event.groups.push({ label, stages, start: timestamp(stages[0].start) })
    })
  }
  // 已知活动结束后优先展示新收录的 SideStory。
  const newestKnown = Math.max(...Object.keys(calendar).map(key => Number(key.match(/\d+/)[0])))
  const priority = e => e.start && e.start <= now && now < e.end ? 3
    : e.start > now ? 2 : e.number > newestKnown && e.key.endsWith('side') ? 1 : 0
  return catalog.sort((a, b) => priority(b) - priority(a) || b.number - a.number)
}

const stageTypes = { MAIN: '主线关卡' }
const mainCodePattern = /^[A-Z]*\d+-\d+$/i

function stageType(level) {
  return String(level.stageType ?? level.stage_type ?? level.cat_one ?? '').trim()
}

function stageCode(level) {
  return String(level.stage_code ?? level.stageCode ?? level.cat_three ?? level.code ?? '').trim()
    .replace(/[（(].*?[）)]/g, '').trim()
}

function mainChapterNumber(level) {
  const codes = [stageCode(level), level.stageId, level.stage_id]
    .map(value => String(value ?? '').trim())
  for (const code of codes) {
    const match = /^[A-Z]*(\d+)-\d+/i.exec(code)
      || /^(?:easy|tough|hard|main)_(?:sub_)?(\d+)-/i.exec(code)
      || /^sub_(\d+)-/i.exec(code)
    if (match) return Number(match[1])
  }
  const zone = String(level.zoneName ?? level.zone_name ?? level.cat_two ?? level.catTwo ?? '')
    .replace(/[（(].*?[）)]/g, '')
  const chinese = ['序', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七']
    .indexOf(zone.replace(/第|章/g, ''))
  return chinese >= 0 ? chinese : null
}

function mainStageCode(level) {
  const code = stageCode(level)
  if (mainCodePattern.test(code)) return code
  for (const value of [level.stage_id, level.stageId].map(value => String(value ?? '').trim())) {
    const match = /(?:^|_)([A-Z]*\d+-\d+)(?:#f#)?$/i.exec(value)
    if (match) return match[1]
  }
  return ''
}

export function stageCatalog(levels, now = Date.now(), windows = eventSchedule()) {
  const categories = new Map()
  const events = eventCatalog(levels, now, windows)
  for (const event of events) {
    categories.set(event.key, { ...event, type: '活动', stages: [...event.stages.values()] })
  }
  const chapters = new Map()
  for (const level of levels) {
    const id = level.stage_id ?? level.stageId ?? ''
    const type = stageType(level).toUpperCase()
    const code = mainStageCode(level)
    const isMain = type === 'MAIN' || type === '主题曲'
      || /^(?:easy|tough|hard|main|sub)_(?:sub_)?[A-Z]*\d+-/i.test(id)
    if (!id || /^(act\d+(?:side|mini))_/.test(id) || !isMain || !code) continue
    const chapterNumber = mainChapterNumber(level)
    const chapter = chapterNumber == null ? '其他主线关卡' : chapterNumber === 0 ? '序章' : `第 ${chapterNumber} 章`
    const categoryKey = `main-${chapter}`
    if (!chapters.has(categoryKey)) chapters.set(categoryKey, { key: categoryKey, name: chapter, type: stageTypes.MAIN, stages: new Map() })
    const category = chapters.get(categoryKey)
    category.stages.set(id, {
      id, base: id.replace(/#f#$/, ''), code,
      name: level.name ?? level.zoneName ?? id,
      hard: id.endsWith('#f#') || /^H\d+-/i.test(code), phase: 0,
      levelId: level.level_id ?? level.levelId, start: undefined,
    })
  }
  const chapterCatalog = [...chapters.values()]
    .map(category => ({ ...category, stages: [...category.stages.values()].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })) }))
    .sort((a, b) => {
      const number = name => name === '序章' ? 0 : Number(/\d+/.exec(name)?.[0] ?? Infinity)
      return number(a.name) - number(b.name)
    })
  return [...categories.values(), ...chapterCatalog]
}

// 干员组之间不能复用同一人；为每个位置寻找不同的达标干员。
function hasDistinctTeam(job) {
  const slots = [
    ...job.requiredOperatorEvaluations.map(op => [op]),
    ...job.groupEvaluations.map(group => group.candidateEvaluations),
  ]
  const assigned = new Map()
  function place(slot, visited) {
    for (const op of slot) {
      const name = op.normalizedName
      if (op.progress.readiness !== 'ready' || visited.has(name)) continue
      visited.add(name)
      if (!assigned.has(name) || place(assigned.get(name), visited)) {
        assigned.set(name, slot)
        return true
      }
    }
    return false
  }
  return slots.every(slot => place(slot, new Set()))
}

function issue(job) {
  if (!job.totalRequiredSlots) return '未标注干员'
  if (job.totalRequiredSlots > 13) return '超过上阵上限'
  const gaps = [
    [job.missingOperators, job.missingGroups, '缺少'],
    [job.trainingGapOperators, job.trainingGapGroups, '练度不足'],
    [job.readinessUnknownOperators, job.readinessUnknownGroups, '练度未知'],
  ].flatMap(([ops, groups, label]) => {
    const names = [...ops.map(op => op.name), ...groups.map(group => group.label)]
    return names.length ? [`${label}：${names.join('、')}`] : []
  })
  return gaps.join('；') || (hasDistinctTeam(job) ? '' : '干员组人选冲突')
}

export function isActivityTrainingStage(stage) {
  return stage?.activity === true
    && /(?:^|[-_])TR(?:[-_]|$)/i.test(String(stage.code ?? ''))
}

export function matchesStage(stage, stageName, difficulty) {
  if (typeof stageName !== 'string' || !stageName) return false
  const id = stageName.replace(/#f#$/, '')
  if (![stage.base, stage.levelId, stage.code, stage.name].includes(id)) return false
  // ZOOT 的 difficulty 是位掩码：1 标准、2 突袭、3 两者通用。
  const mask = Number(difficulty) || (stageName.endsWith('#f#') ? 2 : 1)
  return Boolean(mask & (stage.hard ? 2 : 1))
}

export function stageCandidates(stage, jobs) {
  return jobs.filter(job => {
    if (job.available === false || job.type === 'VIDEO' || !Number.isSafeInteger(job.id)) return false
    return matchesStage(stage, job.stageName, job.parsed.difficulty)
  }).map(job => ({
    id: job.id, title: job.displayTitle, author: job.uploader, issue: issue(job),
    details: job.details, uploaded: job.uploadTime, operators: job.requiredOperatorEvaluations,
    groups: job.groupEvaluations, unrated: job.not_enough_rating || job.rating_ratio == null,
    gaps: job.totalMissing + job.trainingGapCount + job.readinessUnknownCount,
    hot: job.hotScore, rating: job.ratingRatio,
  })).sort((a, b) => Number(!!a.issue) - Number(!!b.issue) || a.gaps - b.gaps || b.hot - a.hot || b.rating - a.rating || b.id - a.id)
}

export function stageLabel(stage) {
  return stage.code + (stage.hard ? ' · 突袭' : '')
}

export function setRequest(name, rows) {
  const selected = rows.filter(row => row.job)
  return { name: name.trim(), description: selected.map(row => stageLabel(row.stage)).join('、'),
    copilot_ids: [...new Set(selected.map(row => row.job.id))], status: 'PRIVATE' }
}
