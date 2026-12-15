import assert from 'node:assert/strict'
import { eventSchedule, eventCountdown, eventCatalog, stageCandidates, setRequest } from '../src/utils/zootEventSet.js'

const level = (stage_id, cat_three) => ({ stage_id, cat_three, cat_two: stage_id.split('_')[0] })
const levels = [
  level('act56side_02', 'DS-2'), level('act56side_01', 'DS-1'), level('act56side_01', 'DS-1'),
  level('act56side_ex01#f#', 'DS-EX-1'), level('act56side_ex01', 'DS-EX-1'),
  level('act47side_01', 'UR-1'), level('act47side_ex01', 'UR-EX-1'),
  level('act55side_s01', 'TL-S-1'), level('act55side_s01#f#', 'TL-S-1'),
]
const switchTime = Date.parse('2026-12-16T04:00:00+08:00')
const rerunEnd = Date.parse('2026-12-26T04:00:00+08:00')
const schedule = eventSchedule()
assert.equal(eventCountdown(schedule, switchTime - 1).text, '00:00:01')
assert.equal(eventCountdown(schedule, switchTime - 1).urgent, true)
assert.equal(eventCountdown(schedule, switchTime).name, '未许之地·复刻')
assert.equal(eventCountdown(schedule, switchTime).text, '10 天 00:00:00')
assert.equal(eventCountdown(schedule, rerunEnd), null)
const next = eventSchedule([{ stageId: 'act57side_01', stageType: 'ACT', zoneName: '新活动',
  start: rerunEnd - 3600000, end: rerunEnd + 86400000 }])
assert.equal(eventCountdown(next, rerunEnd - 1000).key, 'act57side')
assert.equal(eventCountdown(next, rerunEnd - 1000).urgent, false)
assert.equal(eventCatalog([level('act57side_01', 'A-1')], rerunEnd, next)[0].groups[0].start, rerunEnd - 3600000)

const [ds, ur, tl] = eventCatalog(levels, Date.parse('2026-12-15T19:59:59Z'))
assert.equal(ds.key, 'act56side')
assert.equal(eventCatalog(levels, Date.parse('2026-12-15T20:00:00Z'))[0].key, 'act47side')
assert.deepEqual(ds.groups.map(g => g.label), ['普通关', 'EX 关'])
assert.deepEqual(ds.groups[0].stages.map(s => s.code), ['DS-1', 'DS-2'])
assert.equal(ds.groups[1].start, Date.parse('2026-12-09T08:00:00Z'))
assert.equal(ur.groups[0].start, ur.groups[1].start)
assert.equal(tl.groups[0].start, Date.parse('2026-11-15T08:00:00Z'))
assert.equal(tl.groups.length, 1)
for (const group of [ds.groups[1], tl.groups[0]]) {
  assert.deepEqual(group.stages.map(s => s.hard), [false, true])
}

const op = normalizedName => ({ normalizedName, progress: { readiness: 'ready' } })
const group = (...names) => ({ candidateEvaluations: names.map(op) })
const job = (id, difficulty, overrides = {}) => ({
  id, parsed: { difficulty }, stageName: 'act56side_ex01', hotScore: id, ratingRatio: 1,
  totalRequiredSlots: 2, requiredOperatorEvaluations: [], groupEvaluations: [group('甲', '乙'), group('甲')],
  requiredOperators: [], groups: [], totalMissing: 0, trainingGapCount: 0, readinessUnknownCount: 0,
  missingOperators: [], missingGroups: [], trainingGapOperators: [], trainingGapGroups: [],
  readinessUnknownOperators: [], readinessUnknownGroups: [], ...overrides,
})
const jobs = [job(1, 1), job(2, 2), job(3, 3), job(4, 3, { stageName: 'act56side_ex02' }),
  job(5, 3, { groupEvaluations: [group('甲'), group('甲')] }), job(6, 3, { type: 'VIDEO' }),
  job(7, 3, { readinessUnknownOperators: [{ name: '甲' }], readinessUnknownCount: 1 }),
  job(8, 3, { available: false }), job(9, 0, { stageName: 'act56side_ex01#f#' })]
const stage = ds.groups[1].stages[0]
const matches = stageCandidates(stage, jobs)
assert.deepEqual(matches.map(item => item.id), [3, 1, 5, 7])
assert.equal(matches[0].issue, '')
assert.match(matches[2].issue, /冲突/)
assert.match(matches[3].issue, /练度未知/)
assert.deepEqual(stageCandidates(ds.groups[1].stages[1], jobs).map(item => item.id), [9, 3, 2, 5, 7])
assert.deepEqual(setRequest(' 测试 ', [{ stage, job: matches[0] }, { stage }]), {
  name: '测试', description: 'DS-EX-1', copilot_ids: [3], status: 'PRIVATE',
})
const combined = setRequest('联用', [
  { stage: ds.groups[0].stages[0], job: { id: 42 } },
  { stage, job: matches[0] }, { stage: ds.groups[1].stages[1], job: matches[0] },
  { stage: tl.groups[0].stages[1], job: { id: 10 } },
])
assert.deepEqual(combined.copilot_ids, [42, 3, 10])
assert.equal(combined.description, 'DS-1、DS-EX-1、DS-EX-1 · 突袭、TL-S-1 · 突袭')
console.log('活动排期、关卡分类、难度筛选、练度排序、干员组分配与作业集格式检查通过')
