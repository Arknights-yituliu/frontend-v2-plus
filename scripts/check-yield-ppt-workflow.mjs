import assert from 'node:assert/strict'
import { describeTask, summarizeTasks, runCaptures, verifyImage, releaseDay, yieldEvents, matchIssue } from '../src/utils/logicalByte/yieldPptWorkflow.js'

const target = () => ({})
const file = { name: '原图.png' }
const task = (name, asset, options = {}) => describeTask({ name, asset, target, inputs: ['30013'], ...options })
const generated = { file, origin: 'generated', signature: JSON.stringify(['30013']) }
const outdated = { ...generated, signature: JSON.stringify(['31013']) }
const tasks = [
  task('自动', generated),
  task('待重做', outdated),
  task('手工', { ...outdated, origin: 'upload' }),
  task('旧素材', { file }),
  task('缺图', {}),
  task('可选', {}, { optional: true, blocked: '无复刻' }),
  task('商店', { saved: true }, { blocked: '商店下架' }),
  task('无效', { file, invalid: '图片无法读取' }),
]
const summary = summarizeTasks([{ label: '检查', tasks, notes: ['请核对'] }])
assert.equal(summary.total, 7)
assert.equal(summary.ready, 2)
assert.deepEqual(summary.missing.map(t => t.name), ['待重做', '缺图'])
assert.deepEqual(summary.rebuild.map(t => t.name), ['自动', '待重做', '缺图'])
assert.equal(tasks[2].status, '配置已变')
assert.equal(tasks[2].protectedFile, true)
await assert.rejects(verifyImage(new Blob()), /文件为空/)

const order = []
const result = await runCaptures(summary.rebuild, async t => {
  if (t.name === '待重做') throw new Error('无法加载')
  order.push(t.name)
}, () => {}, () => false)
assert.deepEqual(order, ['自动', '缺图'])
assert.deepEqual(result, { done: 2, errors: ['待重做 · 无法加载'] })
let stopped = false
const partial = await runCaptures(tasks, async () => { stopped = true }, () => {}, () => stopped)
assert.equal(partial.done, 1)
console.log('收益速览素材状态、原图保护、失败续跑和停止检查通过')

const start = Date.parse('2026-12-02T12:00:00+08:00')
assert.equal(releaseDay('2026-12-01T17:00:00Z'), '2026-12-02')
assert.equal(releaseDay('2026/12/02 12:00:00'), '2026-12-02')
assert.equal(releaseDay(start / 1000), '2026-12-02')
const stage = { stageId: 'act1_01', zoneId: 'act1', stageType: 'ACT', zoneName: '测试', start }
const rerun = { ...stage, stageId: 'act1_01_rep', zoneId: 'act1re', stageType: 'ACT_REP', zoneName: '新活动关卡', start: start + 86400000 }
const events = yieldEvents([{ actStageList: [
  { stageId: 'act1_02', itemSeriesId: 'b', stageCode: 'T-10' },
  { stageId: 'act1_01', itemSeriesId: 'a', stageCode: 'T-9' },
] }], [stage, { ...stage, stageId: 'act1_02' }, rerun], { a: {}, b: {} })
assert.equal(events[0].name, '测试·复刻')
assert.deepEqual(events[0].ids, [])
assert.deepEqual(events[1].ids, ['a', 'b'])
const operators = [{ charId: 'a', rarity: 5 }, { charId: 'b', rarity: 6 }, { charId: 'c', rarity: 6 }]
const releases = { a: { updateTime: '2026/12/02 12:00:00' }, b: { updateTime: start } }
const packs = Array.from({ length: 6 }, (_, id) => ({ id, start: id === 5 ? start - 86400000 : start - 7200000 }))
const stores = [{ actName: '其他活动' }, { actName: '「测试」活动商店' }]
const issue = matchIssue(events[1], operators, releases, packs, stores)
assert.deepEqual(issue.operatorIds, ['b', 'a'])
assert.deepEqual(issue.pages, [['0', '1', '2', '3'], ['4']])
assert.equal(issue.store, stores[1])
assert.deepEqual(matchIssue(events[0], operators, releases, packs, stores), { operatorIds: [], pages: [], store: null })
assert.equal(matchIssue(events[1], [], {}, [], [{ actName: '测试', start: start - 86400000 }]).store, null)
console.log('活动日期、材料顺序、复刻隔离、干员、礼包分页和商店匹配检查通过')
