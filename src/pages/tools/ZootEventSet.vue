<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import ZootJobCard from './ZootJobCard.vue'
import { createZootSession } from '/src/utils/zootSession.js'
import { searchOperatorZootMatcherJobs } from '/src/api/maa/operatorZootMatcher.js'
import { resolveOperatorZootMatcherJobs } from '/src/utils/operatorZootMatcher.js'
import itemCache from '/src/plugins/indexedDB/itemCache.js'
import { eventCountdown, eventSchedule, isActivityTrainingStage, stageCatalog, setRequest, stageCandidates, stageLabel } from '/src/utils/zootEventSet.js'

const props = defineProps({
  lookup: { type: Map, required: true },
  describeOperator: { type: Function, required: true },
  loadLevels: { type: Function, required: true },
})
const emit = defineEmits(['manage'])
const open = ref(false)
const loading = ref(false)
const error = ref('')
const now = ref(Date.now())
const levels = shallowRef([])
const schedule = shallowRef(eventSchedule())
const countdown = computed(() => eventCountdown(schedule.value, now.value))
const categories = computed(() => stageCatalog(levels.value, Date.now(), schedule.value))
const events = computed(() => categories.value)
async function updateSchedule() {
  try {
    schedule.value = eventSchedule(await itemCache.getStageInfoCache())
  } catch { /* 保留上次排期或公告时间 */ }
}
const eventKey = ref('')
const event = computed(() => events.value.find(item => item.key === eventKey.value))
const index = ref(0)
const customGroup = computed(() => event.value && !event.value.groups)
const group = computed(() => customGroup.value
  ? { label: event.value.type, stages: event.value.stages, start: 0 }
  : event.value?.groups[index.value])
const locked = computed(() => !customGroup.value && group.value?.start > now.value)
const cart = ref([])
const showCart = ref(false)
const groupName = ref('')
const combinedName = ref('联用作业集')
const name = computed(() => showCart.value ? combinedName.value : groupName.value)
const pages = reactive({})
const choices = reactive({})
const notice = ref('')
const saving = ref(false)
const created = ref(null)
const reused = ref(false)
const secureUpload = window.isSecureContext
const session = createZootSession()
const account = ref('')
const restoring = ref(false)
const rememberLogin = ref(false)

async function restoreLogin() {
  if (restoring.value) return
  restoring.value = true
  try { account.value = await session.restore() }
  catch { account.value = session.account() }
  finally { restoring.value = false }
}

async function logout() {
  notice.value = ''
  saving.value = true
  try { await session.logout() }
  catch { notice.value = '未能清除本地会话，请清除站点数据。' }
  finally {
    account.value = ''
    rememberLogin.value = false
    saving.value = false
  }
}
let generation = 0
let timer
let scheduleTimer
onMounted(() => {
  updateSchedule()
  scheduleTimer = setInterval(updateSchedule, 3600000)
  timer = setInterval(() => { now.value = Date.now() }, 1000)
})
onUnmounted(() => { generation++; clearInterval(timer); clearInterval(scheduleTimer) })

function selectCurrentEvent() {
  const key = countdown.value?.key
  if (key && key !== eventKey.value && events.value.some(item => item.key === key)) {
    index.value = 0
    eventKey.value = key
  }
}

watch(open, value => {
  if (!value) {
    showCart.value = false
    return
  }
  if (secureUpload) restoreLogin()
  now.value = Date.now()
  if (!event.value) loadCatalog()
  else selectCurrentEvent()
})

async function loadCatalog() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    levels.value = await props.loadLevels()
    if (!events.value.length) throw new Error()
    eventKey.value = events.value[0].key
    selectCurrentEvent()
  } catch {
    error.value = '关卡加载失败'
  } finally {
    loading.value = false
  }
}

// 同关标准、突袭共享原始查询；练度变更只重新计算，不重新发请求。
async function fetchPage(stage) {
  const key = stage.base
  pages[key] ??= { jobs: [], next: 1, more: true, busy: false, failed: false }
  const page = pages[key]
  if (page.busy || !page.more) return
  page.busy = true
  page.failed = false
  try {
    const result = await searchOperatorZootMatcherJobs(key, { startPage: page.next, pageCount: 1 })
    const jobs = new Map(page.jobs.map(job => [job.id, job]))
    result.jobs.forEach(job => jobs.set(job.id, job))
    page.jobs = [...jobs.values()]
    page.next = result.nextPage
    page.more = result.truncated
  } catch {
    page.failed = true
  } finally {
    page.busy = false
  }
}

watch([eventKey, index], () => {
  if (event.value && group.value) groupName.value = `${event.value.name} · ${group.value.label}`
  notice.value = ''
  created.value = null
})
// 优先填充当前分组，再预取本活动其他已开放分组；不重复请求通用作业。
const availableGroups = computed(() => event.value?.groups?.filter(item => item.start <= now.value) || [])
const openPhases = computed(() => `${availableGroups.value.map(item => item.label).join(',')}|${customGroup.value ? 'custom' : ''}`)
watch([open, eventKey, index, openPhases], async () => {
  const run = ++generation
  if (!open.value || !group.value) return
  const unique = new Map()
  for (const item of [group.value, ...availableGroups.value]) {
    if (!customGroup.value && item.start > now.value) continue
    for (const stage of item.stages) {
      if (!pages[stage.base]) unique.set(stage.base, stage)
    }
  }
  const queue = [...unique.values()]
  async function worker() {
    while (run === generation && queue.length) await fetchPage(queue.shift())
  }
  await Promise.all([worker(), worker(), worker()])
})

// 标准和突袭共享解析结果；联用清单引用同一份关卡选择，换作业后同步更新。
const resolved = new Map()
const stageRows = new Map()
function stageRow(stage) {
  const key = stage.base
  if (!resolved.has(key)) {
    resolved.set(key, computed(() => resolveOperatorZootMatcherJobs(pages[key]?.jobs || [], props.lookup).resolvedJobs))
  }
  if (!stageRows.has(stage.id)) {
    const candidates = computed(() => stageCandidates(stage, resolved.get(key).value))
    stageRows.set(stage.id, computed(() => {
      const options = candidates.value
      const choice = choices[stage.id]
      // 活动教学关卡（TR）通常没有干员标注，自动采用热度、好评排序后的第一份作业。
      const recommended = isActivityTrainingStage(stage) ? options[0] : options.find(item => !item.issue)
      const job = choice === undefined ? recommended : options.find(item => item.id === choice)
      return { stage, page: pages[key], options, job, manual: choice !== undefined }
    }))
  }
  return stageRows.get(stage.id).value
}
const rows = computed(() => group.value?.stages.map(stageRow) || [])
const cartItems = computed(() => cart.value.map(item => {
  const entries = item.group.stages.map(stageRow)
  const chosen = entries.filter(row => row.job)
  return { ...item, entries, count: chosen.length, issues: chosen.filter(row => row.job.issue).length }
}))
const inCart = computed(() => cart.value.some(item => item.eventKey === eventKey.value && item.index === index.value))
function addGroup() {
  if (inCart.value || locked.value || disabled.value || !group.value) return
  cart.value.push({ eventKey: eventKey.value, index: index.value, group: group.value, title: `${event.value.name} · ${group.value.label}` })
}
function editGroup(item) {
  eventKey.value = item.eventKey
  index.value = item.index
  showCart.value = false
}
function removeGroup(position) {
  cart.value.splice(position, 1)
  if (!cart.value.length) showCart.value = false
}
function moveUp(position) {
  const [item] = cart.value.splice(position, 1)
  cart.value.splice(position - 1, 0, item)
}
watch(showCart, () => {
  notice.value = ''
  created.value = null
})
const stageId = ref('')
const active = computed(() => rows.value.find(row => row.stage.id === stageId.value) || rows.value[0])
const list = ref(null)
watch(() => active.value?.stage.id, () => {
  if (!list.value) return
  const selectedCard = list.value.querySelector('.selected')
  list.value.scrollTop = selectedCard ? selectedCard.offsetTop - 12 : 0
}, { flush: 'post' })
const outputRows = computed(() => showCart.value ? cartItems.value.flatMap(item => item.entries) : rows.value)
const selected = computed(() => outputRows.value.filter(row => row.job))
const ready = computed(() => selected.value.filter(row => !row.job.issue).length)
const busy = computed(() => outputRows.value.some(row => !row.page || row.page.busy))
const request = computed(() => setRequest(name.value, outputRows.value))
const disabled = computed(() => busy.value || !selected.value.length || saving.value)
watch(() => JSON.stringify(request.value), () => { notice.value = ''; created.value = null })

async function copySetCode() {
  try {
    await navigator.clipboard.writeText(`prts://s${created.value}`)
    notice.value = '短码已复制'
  } catch {
    notice.value = '请手动复制短码'
  }
}

async function createSet(event) {
  if (!secureUpload || created.value || disabled.value || request.value.copilot_ids.length > 1000 || !name.value.trim()) return
  if (restoring.value) return
  const { password, email } = event.currentTarget.elements
  if (!account.value && (!password?.value || !email?.value.trim())) return
  saving.value = true
  notice.value = ''
  try {
    const credentials = account.value ? null : { email: email.value, password: password.value }
    const pending = session.upload(request.value, credentials, rememberLogin.value)
    if (password) password.value = ''
    const { id, persisted, reused: matched } = await pending
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error()
    reused.value = matched
    created.value = id
    if (!persisted) notice.value = '登录仅本次有效。'
  } catch (error) {
    if (error.status === 429) notice.value = '请求频繁，请稍后重试。'
    else if (error.phase === 'expired') notice.value = '登录已过期，请重新登录。'
    else if (error.phase === 'refresh') notice.value = '登录续期失败，请重试。'
    else if (error.phase === 'login') notice.value = error.status === 401 ? '邮箱或密码错误。' : '作业站登录失败。'
    else if (error.phase === 'lookup') notice.value = '作业集查询失败，未上传。'
    else if (error.status === 403) notice.value = '账号无权创建作业集。'
    else notice.value = '上传结果未知，请先到作业站核对。'
  } finally {
    account.value = session.account()
    saving.value = false
  }
}
</script>

<template>
  <section class="builder line">
    <div v-if="countdown" class="event-clock" :class="{ urgent: countdown.urgent }">
      <strong>{{ countdown.name }}</strong>
      <span class="remaining" role="timer">
        <v-icon icon="mdi-clock-outline" size="16" aria-hidden="true" />
        距关卡结束 <b>{{ countdown.text }}</b>
      </span>
    </div>
    <strong v-else>活动作业集</strong>
    <v-btn v-if="!lookup.size" color="primary" variant="tonal" @click="emit('manage')">先导入干员</v-btn>
    <v-btn v-else color="primary" variant="flat" aria-haspopup="dialog" @click="open = true">一键生成作业集</v-btn>
  </section>
  <v-dialog v-model="open" max-width="1140" :persistent="saving" aria-labelledby="event-set-title" scrollable>
    <v-card class="editor" rounded="xl">
      <header class="line">
        <h2 id="event-set-title">{{ showCart ? '作业集联用' : '编辑作业集' }}</h2>
        <div class="actions">
          <v-btn v-if="showCart" color="primary" variant="tonal" size="small" :disabled="saving" @click="showCart = false">继续选作业</v-btn>
          <v-btn variant="text" size="small" :disabled="saving" @click="open = false">关闭 ✕</v-btn>
        </div>
      </header>
      <v-progress-linear v-if="loading" indeterminate color="primary" />
      <p v-else-if="error" role="alert">{{ error }} <button @click="loadCatalog">重试</button></p>
      <template v-else-if="event">
        <section v-if="showCart" class="cart">
          <p v-if="!cart.length">联用清单为空</p>
          <div v-for="(item, i) in cartItems" :key="`${item.eventKey}-${item.index}`" class="line cart-item">
            <div>
              <strong>{{ i + 1 }}. {{ item.title }}</strong>
              <p>已选 {{ item.count }} / {{ item.entries.length }} 关 · 需核对 {{ item.issues }} 关</p>
            </div>
            <div class="actions">
              <v-btn v-if="i" variant="text" size="small" :disabled="saving" @click="moveUp(i)">上移</v-btn>
              <v-btn variant="tonal" color="primary" size="small" :disabled="saving" @click="editGroup(item)">编辑</v-btn>
              <v-btn variant="text" color="error" size="small" :disabled="saving" @click="removeGroup(i)">移除</v-btn>
            </div>
          </div>
        </section>
        <template v-else>
          <div class="controls">
            <div class="actions">
              <select aria-label="切换活动或主线章节" :value="eventKey" :disabled="saving" @change="index = 0; eventKey = $event.target.value">
                <option v-for="item in events" :key="item.key" :value="item.key">{{ item.name }}</option>
              </select>
              <div v-if="event?.type === '活动' && event.groups" class="phases actions">
                <v-btn v-for="(item, i) in event.groups" :key="item.label" size="small" color="primary" :disabled="saving"
                  :variant="index === i ? 'flat' : 'tonal'" :aria-pressed="index === i" @click="index = i">
                  {{ item.label }} · {{ item.stages.length }}
                </v-btn>
              </div>
            </div>
            <div class="line">
              <p v-if="customGroup">关卡类型 · {{ group.label }}</p>
              <p v-else-if="group?.start">{{ group.stages[0].start.replace('T', ' ') }} UTC+8 开放 · {{ event.end <= now ? '已结束' : locked ? '未开放' : '已开放' }}</p>
              <p v-else>开放时间未知</p>
              <template v-if="!locked">
                <strong aria-live="polite">{{ ready }} / {{ rows.length }} 达标 · 已选 {{ selected.length }} 关</strong>
              </template>
            </div>
          </div>
          <p v-if="locked" class="empty">{{ group.stages.map(stageLabel).join('、') }}</p>
          <template v-else>
            <v-progress-linear :model-value="100 * ready / rows.length" color="primary" height="4" />
            <div v-if="active" class="workspace">
              <nav aria-label="选择关卡">
                <button v-for="row in rows" :key="row.stage.id" :aria-pressed="row === active" :disabled="saving"
                  @click="stageId = row.stage.id">
                  <strong>{{ stageLabel(row.stage) }}</strong>
                  <span :class="row.job && !row.job.issue ? 'success-text' : 'warning-text'">{{ row.job ? row.job.issue ? '需核对' : '达标' : row.page?.failed ? '失败' : !row.page || row.page.busy ? '匹配中' : row.manual ? '跳过' : '待选' }}</span>
                  <small>{{ row.stage.name }}</small>
                </button>
              </nav>
              <main>
                <div class="line stage-heading">
                  <strong>{{ stageLabel(active.stage) }} · {{ active.stage.name }} · <small>{{ active.options.length }} 份作业</small></strong>
                  <div class="actions">
                    <button v-if="active.manual" :disabled="saving" @click="delete choices[active.stage.id]">恢复推荐</button>
                    <button v-if="active.job" :disabled="saving" @click="choices[active.stage.id] = 0">跳过本关</button>
                  </div>
                </div>
                <div ref="list" class="jobs">
                  <p v-if="!active.page || (active.page.busy && !active.options.length)">正在匹配作业…</p>
                  <p v-else-if="!active.options.length && !active.page.failed">本关暂无适用作业。</p>
                  <p v-else-if="!active.job && active.options.length">{{ active.manual ? '已跳过' : '无全员达标作业' }}</p>
                  <ZootJobCard v-for="job in active.options" :key="`${active.stage.id}-${job.id}`" :job="job"
                    :describe-operator="describeOperator" :selected="active.job?.id === job.id" :disabled="saving"
                    @choose="choices[active.stage.id] = job.id" />
                  <p v-if="active.page?.failed" role="alert">作业加载失败</p>
                  <v-btn v-if="active.page?.more" block variant="text" color="primary" :loading="active.page.busy" :disabled="saving" @click="fetchPage(active.stage)">{{ active.page.failed ? '重试' : '加载更多作业' }}</v-btn>
                </div>
              </main>
            </div>
          </template>
        </template>
        <footer v-if="!showCart || cart.length">
          <div class="line">
            <strong v-if="showCart">合并 {{ cart.length }} 组 · {{ request.copilot_ids.length }} 份作业</strong>
            <template v-else>
              <button type="button" class="cart-toggle" :disabled="saving" @click="showCart = true">
                <strong>当前组</strong>
                <span aria-live="polite">已加入 {{ cart.length }} 个作业集</span>
                <span aria-hidden="true">›</span>
              </button>
              <v-btn v-if="!locked" size="small" variant="tonal" color="primary" :disabled="inCart || disabled"
                @click="addGroup">{{ inCart ? '✓ 本组已加入' : '＋ 加入联用清单' }}</v-btn>
            </template>
          </div>
          <div v-if="!showCart && cartItems.length" class="cart-preview" role="group" aria-label="已加入的作业集">
            <button v-for="item in cartItems" :key="`${item.eventKey}-${item.index}`" type="button"
              :aria-current="item.eventKey === eventKey && item.index === index ? 'true' : undefined"
              :disabled="saving" :title="`编辑 ${item.title}`" @click="editGroup(item)">
              {{ item.title }} <span>{{ item.count }}/{{ item.entries.length }} 关</span>
            </button>
          </div>
          <template v-if="showCart || !locked">
            <div v-if="account" class="actions account">
              <span>作业站 · {{ account }}</span>
              <button type="button" :disabled="saving || restoring" @click="logout">退出登录</button>
            </div>
            <div v-if="created" class="actions publish">
              <span v-if="reused">已复用已有作业集</span>
              <code>prts://s{{ created }}</code>
              <v-btn size="small" color="primary" @click="copySetCode">复制短码</v-btn>
              <a :href="`https://prts.plus/?opset=${created}`" target="_blank" rel="noopener noreferrer">查看作业集 ↗</a>
            </div>
            <p v-else-if="!secureUpload" class="warning-text">请使用 HTTPS 上传</p>
            <p v-else-if="request.copilot_ids.length > 1000" class="warning-text">单集最多 1000 份作业</p>
            <form v-else method="post" autocomplete="on" @submit.prevent="createSet">
              <input v-if="showCart" v-model="combinedName" aria-label="联用作业集名称" placeholder="联用作业集名称" autocomplete="off" maxlength="80" :disabled="saving" required>
              <input v-else v-model="groupName" aria-label="作业集名称" placeholder="作业集名称" autocomplete="off" maxlength="80" :disabled="saving" required>
              <template v-if="!account && !restoring">
                <input name="email" type="email" placeholder="作业站邮箱" aria-label="作业站邮箱" autocomplete="section-zoot username" :readonly="saving" required>
                <input name="password" type="password" placeholder="作业站密码" aria-label="作业站密码" autocomplete="section-zoot current-password" :readonly="saving" required>
                <label class="remember"><input v-model="rememberLogin" type="checkbox" :disabled="saving">保持登录</label>
                <a class="station-link" href="https://prts.plus" target="_blank" rel="noopener noreferrer">打开作业站 ↗</a>
              </template>
              <v-btn type="submit" color="primary" variant="flat" :loading="saving || restoring" :disabled="disabled || restoring || !name.trim()">{{ account ? '上传到作业站' : '登录并上传' }}</v-btn>
            </form>
            <p v-if="notice" role="status">{{ notice }}</p>
          </template>
        </footer>
      </template>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.builder { padding: 14px 16px; border-radius: 14px; background: var(--ozm-control-bg); border: 1px solid var(--ozm-control-border); color: var(--ozm-text-main); font-size: 14px; }
.event-clock { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 14px; --clock: var(--v-theme-primary); }
.event-clock strong { color: var(--ozm-text-title); font-size: 16px; }
.event-clock.urgent { --clock: var(--v-theme-error); }
.remaining { display: inline-flex; align-items: center; gap: 5px; border-radius: 8px; padding: 5px 9px; background: rgba(var(--clock), .09); color: var(--ozm-text-muted); font-size: 12px; white-space: nowrap; }
.remaining .v-icon, .remaining b { color: rgb(var(--clock)); }
.remaining b { font-size: 15px; font-variant-numeric: tabular-nums; letter-spacing: .03em; }
.line, .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.line { justify-content: space-between; }
p, small { font-size: 13px; color: var(--muted, var(--ozm-text-muted)); margin: 0; overflow-wrap: anywhere; }
p:empty { display: none; }
.editor {
  --border: rgba(var(--v-theme-on-surface), .14);
  --muted: rgba(var(--v-theme-on-surface), .7);
  --soft: rgba(var(--v-theme-on-surface), .045);
  --primary: rgb(var(--v-theme-primary));
  font-size: 14px; max-height: 90dvh; overflow: auto;
}
.editor > header, .controls, footer, .editor > p { padding: 14px 22px; flex: none; }
h2 { font-size: 20px; }
.controls { padding-top: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
select, form > input { min-width: 0; max-width: 100%; border-radius: 8px; border: 1px solid var(--border); padding: 7px 10px; background: var(--soft); color: inherit; }
select { width: min(240px, 100%); flex: 0 1 240px; appearance: auto; text-overflow: ellipsis; cursor: pointer; }
option { color: CanvasText; background: Canvas; }
.workspace { display: grid; grid-template-columns: 192px minmax(0, 1fr); height: 58dvh; min-height: 240px; background: var(--soft); }
nav, .jobs { overflow: auto; overscroll-behavior: contain; padding: 12px; }
nav { border-right: 1px solid var(--border); }
nav button { display: grid; grid-template-columns: 1fr auto; width: 100%; padding: 10px; gap: 3px; text-align: left; border-radius: 10px; }
nav button:hover { background: var(--soft); }
nav button[aria-pressed=true] { background: rgba(var(--v-theme-primary), .12); color: var(--primary); }
nav span { font-size: 12px; }
nav small { grid-column: 1 / -1; }
main { display: flex; flex-direction: column; min-height: 0; }
.stage-heading { padding: 12px 16px; border-bottom: 1px solid var(--border); }
.jobs { position: relative; }
.jobs > p { margin: 0 0 10px; }
.stage-heading button, a { color: var(--primary); cursor: pointer; }
.editor :deep(.success-text) { color: rgb(var(--v-theme-success)); }
.editor :deep(.warning-text) { color: rgb(var(--v-theme-error)); }
.cart-toggle { display: inline-flex; align-items: center; gap: 6px; color: var(--primary); min-height: 32px; }
.cart-toggle span:first-of-type { background: rgba(var(--v-theme-primary), .09); font-size: 12px; border-radius: 12px; padding: 2px 8px; }
.cart-toggle span:last-child { font-size: 20px; }
.cart-toggle:hover strong { text-decoration: underline; }
.cart { padding: 0 22px 18px; overflow: auto; min-height: 190px; }
.cart-item { background: var(--soft); border-radius: 12px; padding: 12px; margin: 10px 0; }
.cart-preview { display: flex; gap: 6px; overflow-x: auto; padding: 6px 0; }
.cart-preview button { flex: none; white-space: nowrap; padding: 5px 10px; border-radius: 8px; background: var(--soft); font-size: 13px; }
.cart-preview button:hover, .cart-preview button[aria-current] { color: var(--primary); background: rgba(var(--v-theme-primary), .1); }
.cart-preview span { font-size: 12px; margin-left: 4px; color: var(--muted); }
.account { margin-top: 6px; font-size: 13px; }
.account button { color: var(--primary); }
.publish { margin-top: 10px; justify-content: flex-end; }
.publish code { user-select: all; }
footer { max-height: 42dvh; overflow: auto; border-top: 1px solid var(--border); }
form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; align-items: center; }
form > input { flex: 1 1 150px; }
form > input:first-child { flex: 1.5 1 210px; }
.station-link { font-size: 13px; white-space: nowrap; }
.remember { display: flex; align-items: center; gap: 5px; font-size: 13px; cursor: pointer; }
.remember input { appearance: auto; accent-color: var(--primary); }
@media (max-width: 700px) {
  .event-clock { flex-direction: column; align-items: flex-start; }
  form > input:first-child { flex-basis: 100%; }
  form > input { flex-basis: 40%; }
  form .v-btn { margin-left: auto; }
  .editor > header, .controls, footer { padding: 10px 12px; }
  .workspace { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); min-height: 320px; }
  nav, .phases { display: flex; flex-wrap: nowrap; overflow-x: auto; max-width: 100%; gap: 6px; }
  .controls > .actions > select { width: 100%; flex-basis: 100%; }
  nav { padding: 6px; border: 0; }
  nav button { flex: none; width: auto; gap: 8px; padding: 8px; }
  nav small { display: none; }
  .stage-heading, .jobs { padding: 8px; }
}
</style>
