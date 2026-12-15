import assert from 'node:assert/strict'
import { createZootSession } from '../src/utils/zootSession.js'
import { createPrivateZootSet } from '../src/api/maa/operatorZootMatcher.js'

// No real credentials or network requests.
globalThis.window = globalThis
const draft = { name: '测试', description: 'EX', copilot_ids: [9, 1], status: 'PUBLIC', extra: 'not sent' }
let calls = 0
let status = 200
globalThis.fetch = async (url, options) => {
  calls++
  assert.equal(url, 'https://prts.maa.plus/set/create')
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.headers.Authorization, 'Bearer mock.test.value')
  assert.deepEqual(JSON.parse(options.body), { name: '测试', description: 'EX', copilot_ids: [9, 1], status: 'PRIVATE' })
  return Response.json({ status_code: status, data: 123 }, { status })
}
for (const invalid of ['', 'Bearer ', '{"token":"example"}', 'a\nb']) {
  await assert.rejects(createPrivateZootSet(draft, invalid), { status: 'invalid-token' })
}
assert.equal(calls, 0)
assert.equal(await createPrivateZootSet(draft, ' Bearer mock.test.value '), 123)
status = 401
await assert.rejects(createPrivateZootSet(draft, 'mock.test.value'), { status: 401 })
assert.equal(calls, 2)
console.log('ZOOT 私有集授权、字段限制和错误处理检查通过')

const upload = globalThis.fetch
let pages = [[]]
const queried = []
function lookup(options) {
  const { page, creator_id, copilot_ids } = JSON.parse(options.body)
  queried.push(page)
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.Authorization, 'Bearer mock.test.value')
  assert.equal(creator_id, '77')
  assert.deepEqual(copilot_ids, [9, 1])
  if (!pages) return Response.json({ status_code: 500 })
  return Response.json({ status_code: 200, data: {
    data: pages[page - 1], total: pages.flat().length, has_next: page < pages.length,
  } })
}
const records = new Map()
const table = {
  get: async id => structuredClone(records.get(id)),
  put: async record => records.set(record.id, structuredClone(record)),
  delete: async id => records.delete(id),
}
const session = createZootSession(table)
const submit = async (keep = false) => (await session.upload(draft, { email: ' test@example.invalid ', password: ' dummy password ' }, keep)).id
let result = { status_code: 401 }
globalThis.fetch = async (url, options) => {
  if (url === 'https://prts.maa.plus/set/query') return lookup(options)
  if (url === 'https://prts.maa.plus/set/create') return upload(url, options)
  assert.equal(url, 'https://prts.maa.plus/user/login')
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.equal(options.cache, 'no-store')
  assert.equal(options.headers.Authorization, undefined)
  assert.deepEqual(JSON.parse(options.body), { email: 'test@example.invalid', password: ' dummy password ' })
  return Response.json(result)
}
await assert.rejects(submit(), { phase: 'login', status: 401 })
result = { status_code: 200, data: {} }
await assert.rejects(submit(), { phase: 'login' })
assert.equal(calls, 2)
result.data = { token: 'mock.test.value', refresh_token: 'not used', user_info: { id: '77' } }
status = 200
assert.equal(await submit(), 123)
assert.equal(calls, 3)
console.log('线上登录与上传模拟检查通过，登录失败或返回异常时不创建作业集')

assert.equal(records.size, 0)
const future = new Date(Date.now() + 3600000).toISOString()
result.data = { token: 'mock.test.value', valid_before: future, refresh_token: 'mock-refresh',
  refresh_token_valid_before: future, user_info: { id: '77', user_name: 'Test' } }
assert.equal(await submit(true), 123)
assert.equal(session.account(), 'Test')
assert.equal(records.get('current').key.extractable, false)
assert.deepEqual(Object.keys(records.get('current')).sort(), ['data', 'id', 'iv', 'key'])
const restored = createZootSession(table)
assert.equal(await restored.restore(), 'Test')
let refreshes = 0
globalThis.fetch = async (url, options) => {
  if (url === 'https://prts.maa.plus/set/query') return lookup(options)
  if (url === 'https://prts.maa.plus/set/create') return upload(url, options)
  assert.equal(url, 'https://prts.maa.plus/user/refresh')
  assert.deepEqual(JSON.parse(options.body), { refresh_token: 'mock-refresh' })
  refreshes++
  return Response.json(result)
}
assert.equal((await restored.upload(draft)).id, 123)
assert.equal((await restored.upload(draft)).id, 123)
assert.equal(refreshes, 1)
const previous = { id: 456, name: '旧名称', creator_id: '77', copilot_ids: [9, 1] }
const different = [
  { ...previous, creator_id: '78' },
  { ...previous, copilot_ids: [1, 9] },
  { ...previous, copilot_ids: [9, 1, 4] },
]
pages = [different]
assert.deepEqual(await restored.upload(draft), { id: 123, persisted: true, reused: false })
const creations = calls
pages = [[...different, ...Array(47).fill(different[1])], [previous]]
assert.deepEqual(await restored.upload(draft), { id: 456, persisted: true, reused: true })
assert.deepEqual(queried.slice(-2), [1, 2])
pages = null
await assert.rejects(restored.upload(draft), { phase: 'lookup' })
assert.equal(calls, creations)
console.log('作业集跨页复用、账号隔离、顺序与数量核对、查询失败阻止创建检查通过')
const expired = createZootSession(table)
assert.equal(await expired.restore(), 'Test')
const savedRecord = records.get('current')
result.status_code = 401
const before = calls
await assert.rejects(expired.upload(draft), { phase: 'expired' })
assert.equal(calls, before)
assert.equal(expired.account(), '')
assert.equal(records.size, 0)
await table.put(savedRecord)
await restored.logout()
assert.equal(records.size, 0)
assert.equal(await restored.restore(), '')
console.log('会话加密、恢复、自动续期和退出检查通过')
