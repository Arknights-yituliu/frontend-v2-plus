// 国服公告（上海时间）。复刻可能同时开放多区，不能按活动编号或固定周差推算。
// https://ak.hypergryph.com/news/4912 、4913、0787
const calendar = {
  act47side: { name: '未许之地·复刻', starts: ['2026-12-16T04:00', '2026-12-16T04:00'], end: '2026-12-30T04:00' },
  act56side: { starts: ['2026-12-02T16:00', '2026-12-09T16:00'], end: '2026-12-16T04:00' },
  act55side: { starts: ['2026-11-01T16:00', '2026-11-08T16:00', '2026-11-15T16:00'], end: '2026-11-22T04:00' },
}
const timestamp = date => date ? Date.parse(`${date}:00+08:00`) : 0
const labels = ['普通关', 'EX 关', 'S 关', '特别关']

export function eventCatalog(levels, now = Date.now()) {
  const events = new Map()
  for (const level of levels) {
    const id = level.stage_id ?? level.stageId ?? ''
    const match = /^(act(\d+)(?:side|mini))_/.exec(id)
    const code = level.cat_three ?? level.catThree
    if (!match || !code) continue
    const [, key, number] = match
    const schedule = calendar[key]
    if (!events.has(key)) events.set(key, {
      key, number: Number(number), name: schedule?.name ?? level.cat_two ?? level.catTwo,
      start: timestamp(schedule?.starts[0]), end: timestamp(schedule?.end), stages: new Map(),
    })
    const hard = id.endsWith('#f#')
    const phase = /-EX-?\d/i.test(code) ? 1 : /-S-?\d/i.test(code) ? 2 : /-(MO|P|SP)-?\d/i.test(code) ? 3 : 0
    const stage = { id, base: id.replace(/#f#$/, ''), code, name: level.name, hard, phase,
      levelId: level.level_id ?? level.levelId, start: schedule?.starts[phase] }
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
  })).sort((a, b) => Number(!!a.issue) - Number(!!b.issue) || a.gaps - b.gaps || b.hot - a.hot || b.rating - a.rating)
}

export function stageLabel(stage) {
  return stage.code + (stage.hard ? ' · 突袭' : '')
}

export function setRequest(name, rows) {
  const selected = rows.filter(row => row.job)
  return { name: name.trim(), description: selected.map(row => stageLabel(row.stage)).join('、'),
    copilot_ids: [...new Set(selected.map(row => row.job.id))], status: 'PRIVATE' }
}
