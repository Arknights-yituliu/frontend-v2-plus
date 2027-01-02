<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Dexie from 'dexie'
import { describeTask, summarizeTasks, verifyImage, runCaptures, yieldEvents, matchIssue } from '/src/utils/logicalByte/yieldPptWorkflow.js'
import operatorReleases from '/public/json/operator_update_time.json'
import { operatorTableV2 } from '/src/utils/gameData.js'
import { ElMessage } from 'element-plus'
import JSZip from 'jszip'
import { saveAs } from 'file-saver'
import YieldPptMaterialDetailTable from './YieldPptMaterialDetailTable.vue'
import YieldPptMaterialRerunBar from '/src/components/logicalByte/YieldPptMaterialRerunBar.vue'
import YieldOverviewChart from '/src/components/logicalByte/YieldOverviewChart.vue'
import YieldPptMaterialDemandChart from '/src/components/logicalByte/YieldPptMaterialDemandChart.vue'
import PackCardGroup from '/src/components/material/PackCardGroup.vue'
import ItemImage from '/src/components/sprite/ItemImage.vue'
import itemSeries from '/src/static/json/material/item_series.json'
import REPRODUCTION_ACTIVITY from '/src/static/json/material/reproduction_activity.json'
import TMP_STAGE_RESULT from '/src/static/json/material/tmp_stage_result.json'
import fallbackItemInfo from '/src/static/json/material/item_info.json'
import { getActivityAverageStage, getStageData } from '/src/utils/item/stageEfficiencyCal.js'
import { getStageConfig } from '/src/utils/user/userConfig.js'
import packInfoCache from '/src/plugins/indexedDB/packInfoCache.js'
import itemCache from '/src/plugins/indexedDB/itemCache.js'
import itemAPI from '/src/api/backend/materialV5.js'
import { calculatePackEfficiency } from '/src/utils/item/packEfficiency.js'
import {
  getRecentR3MaterialDemandByMonth,
  getTotalR3MaterialDemand,
} from '/src/utils/material/materialDemandStatistics.js'
import {
  createItemInfoMap,
  createYieldOverviewPptCalculator,
} from '/src/utils/logicalByte/yieldOverviewPptData.js'
import {
  subscribeLogicalByteCharacterData, normalizeLogicalByteCharacterData, saveLogicalByteCharacterData,
} from '/src/utils/logicalByte/characterData.js'
import {
  getYieldOverviewAutoPortraitUrl,
  getYieldOverviewStoredPortrait,
} from '/src/utils/logicalByte/yieldOverviewPortraits.js'
import '/src/assets/css/material/pack.scss'
import '/src/assets/css/material/store.scss'
import '/src/assets/css/sprite/sprite_plane_icon.css'

const MANIFEST_FILE_NAME = 'yield-overview-manifest.json'
const ASSET_FOLDER_NAME = 'yield-ppt-assets'
const MATERIAL_DEMAND_MONTHS = 12
const DRAFT_STORAGE_KEY = 'logicalByte_yieldPptConsole_draft_v1'
const DRAFT_DB_NAME = 'LogicalByteYieldPptConsole'
const DRAFT_ASSET_STORE = 'assets'
const MATERIAL_AVERAGE_FIELDS = [
  'knockRating',
  'apExpect',
  'stageEfficiency',
  'leT4Efficiency',
  'leT3Efficiency',
]
const MATERIAL_AVERAGE_PERCENT_FIELDS = new Set([
  'knockRating',
  'stageEfficiency',
  'leT4Efficiency',
  'leT3Efficiency',
])

const draftDatabase = new Dexie(DRAFT_DB_NAME)
draftDatabase.version(1).stores({
  [DRAFT_ASSET_STORE]: 'key',
})

const issueDirectoryHandle = ref(null)
const issueDirectoryName = ref('')
const isSaving = ref(false)
const isLoadingManifest = ref(false)
const materials = ref([
  createMaterial(1),
  createMaterial(2),
])
const activityStore = ref(createActivityStore())
const packPages = ref([createPackPage(1)])
const cultivationPages = ref([createCultivationPage(1)])
const materialStageGroups = ref(getInitialMaterialStageGroups())
const materialActivityAverageStageMap = ref(new Map())
const useActivityAverageStageForMaterialPricing = ref(false)
const materialHistoryActStage = ref(getInitialMaterialHistoryActStage())
const materialDataLoading = ref(true)
const materialDetailCaptureRefs = ref([])
const materialPreviewIndex = ref(-1)
const materialCurveCaptureRefs = ref([])
const materialCurvePreviewIndex = ref(-1)
const materialRerunPreviewIndex = ref(-1)
const materialIconCaptureRefs = ref([])
const materialRerunCaptureRefs = ref([])
const packs = ref([])
const packDataLoading = ref(false)
const packCaptureRefs = ref(new Map())
const packPreviewPageId = ref('')
const previewAsset = ref(null)
const imagePreviewTitle = ref('')
const imagePreviewUrl = ref('')
const isDraftReady = ref(false)
const isExportingArchive = ref(false)
const downloadingScript = ref(false)
const isImportingDraft = ref(false)
const draftFileInputRef = ref(null)
const cultivationItemInfoMap = ref(createItemInfoMap(fallbackItemInfo))
const cultivationDataLoading = ref(false)
const cultivationCalculator = ref(createYieldOverviewPptCalculator(cultivationItemInfoMap.value))
const cultivationCaptureRefs = ref(new Map())
const cultivationPortraitUrls = ref(new Map())
const cultivationPagePortraitUrls = ref(new Map())
const cultivationPortraitMissingPageIds = ref(new Set())
const hideCultivationSkillIconColumn = ref(false)
const cultivationPreviewPageId = ref('')
const activityStoreList = ref([])
const activityStoreLoading = ref(false)
const activityStoreCaptureRefs = ref(new Map())
const activityStorePreviewOpen = ref(false)
let imagePreviewObjectUrl = ''
let draftSaveTimer = null
const cultivationPortraitLoadPromises = new Map()
const cultivationPortraitObjectUrls = new Map()
const cultivationPagePortraitObjectUrls = new Map()
let stopCharacterDataSubscription = () => {}

const isDirectoryApiAvailable = computed(() => typeof window !== 'undefined' && 'showDirectoryPicker' in window)
const materialLimitReached = computed(() => materials.value.length >= 3)
const materialOptions = computed(() => {
  return Object.values(itemSeries).map(series => ({
    id: String(series.id),
    name: String(series.name),
  }))
})
const materialPreviewOpen = computed({
  get: () => materialPreviewIndex.value >= 0,
  set: value => {
    if (!value) {
      materialPreviewIndex.value = -1
    }
  },
})
const materialPreview = computed(() => materials.value[materialPreviewIndex.value] || null)
const materialCurvePreviewOpen = computed({
  get: () => materialCurvePreviewIndex.value >= 0,
  set: value => {
    if (!value) {
      materialCurvePreviewIndex.value = -1
    }
  },
})
const materialCurvePreview = computed(() => materials.value[materialCurvePreviewIndex.value] || null)
const materialRerunPreviewOpen = computed({
  get: () => materialRerunPreviewIndex.value >= 0,
  set: value => {
    if (!value) {
      materialRerunPreviewIndex.value = -1
    }
  },
})
const materialRerunPreview = computed(() => materials.value[materialRerunPreviewIndex.value] || null)
const materialDemandSummaries = computed(() => {
  const now = new Date()
  const demandEndDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)

  return materials.value.map(material => {
    const itemId = getMaterialDemandItemId(material)
    if (!itemId) {
      return null
    }

    const monthlyDemand = getRecentR3MaterialDemandByMonth(itemId, {
      months: MATERIAL_DEMAND_MONTHS,
      now: demandEndDate,
    })
    return {
      itemId,
      totalDemand: getTotalR3MaterialDemand(itemId),
      recentDemand: monthlyDemand.reduce((sum, item) => sum + item.count, 0),
      monthlyDemand,
    }
  })
})
const materialRerunOptions = computed(() => materials.value.map(material => getMaterialRerunOptions(material)))
const materialReruns = computed(() => materials.value.map(material => getMaterialRerun(material)))
const packPreviewPage = computed(() => {
  return packPages.value.find(page => page.id === packPreviewPageId.value) || null
})
const cultivationPreviewPage = computed(() => {
  return cultivationPages.value.find(page => page.id === cultivationPreviewPageId.value) || null
})
const packPreviewOpen = computed({
  get: () => Boolean(packPreviewPage.value),
  set: value => {
    if (!value) {
      packPreviewPageId.value = ''
    }
  },
})
const cultivationPreviewOpen = computed({
  get: () => Boolean(cultivationPreviewPage.value),
  set: value => {
    if (!value) {
      cultivationPreviewPageId.value = ''
    }
  },
})
const imagePreviewOpen = computed({
  get: () => Boolean(imagePreviewUrl.value),
  set: value => {
    if (!value) {
      closeImagePreview()
    }
  },
})
const cultivationOperatorOptions = computed(() => cultivationCalculator.value.getOperatorOptions())
const selectedActivityStore = computed(() => {
  const { sourceId, sourceName } = activityStore.value
  return activityStoreList.value.find(item => sourceName ? item.actName === sourceName : item.id === sourceId) || null
})
const activityStoreExportWidth = computed(() => activityStore.value.columnLimit * 186)
const activityStoreExportStyle = computed(() => ({
  width: `${activityStoreExportWidth.value}px`,
  maxWidth: `${activityStoreExportWidth.value}px`,
}))
const imageInput = ref(null)
const uploadTarget = ref(null)
function chooseImage(asset) {
  uploadTarget.value = asset
  imageInput.value.click()
}

const kvInput = ref(null)
const kv = ref(createImageAsset({ path: `${ASSET_FOLDER_NAME}/activity-kv.png` }))
const characterInput = ref(null)
const batchOperators = ref([])
const eventKey = ref('')
const checking = ref(false)
const progress = ref('')
const stopRequested = ref(false)
const errors = ref([])
const usingSnapshot = ref(false)
const usingFallbackValues = ref(false)
const busy = computed(() => checking.value || Boolean(progress.value) || isExportingArchive.value
  || isSaving.value || isLoadingManifest.value || isImportingDraft.value)
const dataLoading = computed(() => !isDraftReady.value || materialDataLoading.value
  || packDataLoading.value || cultivationDataLoading.value || activityStoreLoading.value)
const stageInfo = ref([])
const eventOptions = computed(() => yieldEvents(materialHistoryActStage.value, stageInfo.value, itemSeries))
const currentEvent = computed(() => eventOptions.value.find(event => event.key === eventKey.value))

function fillEvent(key) {
  const event = eventOptions.value.find(item => item.key === key)
  if (!event || event.key === eventKey.value) return
  const { operatorIds, pages, store } = matchIssue(
    event, cultivationOperatorOptions.value, operatorReleases, packs.value, activityStoreList.value,
  )
  const hasWork = getAllAssets().some(hasAsset)
    || materials.value.some(m => hasMaterialAverageStageOverride(m) || m.rerunEventKey)
    || packPages.value.some(page => page.caption)
    || cultivationPages.value.some(page => page.caption)
    || (!eventKey.value && (materials.value.some(m => m.seriesId || m.title)
      || activityStore.value.sourceId || getConfiguredPackPages().length || getConfiguredCultivationPages().length))
  if (hasWork && !window.confirm(`切换到「${event.name}」将替换当前清单和图片，继续吗？`)) return

  eventKey.value = event.key
  materials.value = Array.from({ length: Math.max(2, Math.min(3, event.ids.length)) }, (_, i) => {
    const id = event.ids[i] || ''
    const material = createMaterial(i + 1)
    material.seriesId = id
    selectMaterialSeries(material)
    return material
  })
  activityStore.value = createActivityStore()
  if (store) selectActivityStoreSource(store.id)
  else activityStore.value.title = event.name
  packPages.value = pages.length ? pages.map((ids, i) => ({
    ...createPackPage(i + 1), selectedPackIds: ids,
  })) : [createPackPage(1)]

  for (const page of cultivationPages.value) {
    clearCultivationPagePortraitUrl(page.id)
    setCultivationPortraitMissing(page.id, false)
  }
  cultivationPages.value = [createCultivationPage(1)]
  addOperators(operatorIds)
  resetAsset(kv.value)
  uploadTarget.value = null
  errors.value = []
}

function fillMissingStore() {
  const event = currentEvent.value
  if (!event || activityStore.value.sourceId || hasAsset(activityStore.value.image)
    || activityStore.value.title !== event.name) return
  const { store } = matchIssue(event, [], {}, [], activityStoreList.value)
  if (store) selectActivityStoreSource(store.id)
}


function renumberMaterials() {
  materials.value.forEach((material, index) => {
    for (const kind of ['detail', 'curve', 'icon', 'rerun']) {
      renameAssetIndex(material[kind], `material-${index + 1}-${kind}`)
    }
  })
}

function addOperators(ids) {
  for (const id of ids) {
    if (cultivationPages.value.some(page => page.operatorId === id)) continue
    let page = cultivationPages.value.find(p => !p.operatorId && !p.operatorNames && !p.caption && !hasAsset(p.image) && !hasAsset(p.portrait))
    if (!page) {
      addCultivationPage()
      page = cultivationPages.value.at(-1)
    }
    page.operatorId = id
    selectCultivationOperator(page)
  }
  batchOperators.value = []
}

async function importCharacters(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  try {
    const data = normalizeLogicalByteCharacterData(JSON.parse(await file.text()), operatorTableV2)
    const count = Object.keys(data.operatorCostTable).length
    if (!count) throw new Error('未找到干员养成数据，请选择 character_table.json')
    if (!window.confirm(`读取到 ${count} 名干员。将替换本浏览器制图工具共享的本地干员数据，继续吗？`)) return
    saveLogicalByteCharacterData(data)
    ElMessage.success(`已载入 ${count} 名干员`)
  } catch (error) {
    ElMessage.error(error.message)
  }
}

const transparent = {
  onclone: (_, target) => target.style.setProperty('background', 'transparent', 'important'),
}

// Both the status panel and the renderer use the same ordered list of output files.
const rows = computed(() => {
  const list = []
  function row(id, label, detail) {
    const entry = { id, label, detail, notes: [], tasks: [] }
    list.push(entry)
    return entry
  }
  function add(entry, label, asset, inputs, target, blocked, options = {}) {
    const name = `${entry.label} · ${label}`
    entry.tasks.push(describeTask({ label, name, asset, inputs, target, blocked, ...options }))
  }
  materials.value.forEach((m, i) => {
    const id = m.seriesId
    const rerun = materialReruns.value[i]
    const stageRows = getMaterialStageRows(m)
    const demand = getMaterialDemandSummary(i)
    const code = currentEvent.value?.codes[currentEvent.value.ids.indexOf(id)]
    const entry = row(`material-${i}`, `材料 ${i + 1} · ${m.title || getMaterialOption(id)?.name || '未选择'}`,
      [getMaterialOption(id)?.name !== m.title && getMaterialOption(id)?.name,
        code || stageRows.slice(0, 3).map(stage => stage.stageCode).join('、'), rerun && `复刻 ${rerun.name}`].filter(Boolean).join(' / '))
    if (!id) entry.notes.push('请选择材料')
    if (id && materials.value.findIndex(item => item.seriesId === id) !== i) entry.notes.push('材料重复')
    if (id && !m.title) entry.notes.push('标题为空')
    if (id && !rerun && !m.rerun.file) entry.notes.push('无复刻条')
    if (id && !getMaterialAverageStage(m)?.stageEfficiency) entry.notes.push('请核对 SS 平均收益')
    const missing = !id && '请选择材料'
    add(entry, '详情图', m.detail, [id, m.averageStage, stageRows], () => materialDetailCaptureRefs.value[i],
      missing || (!stageRows.some(stage => stage.stageEfficiency != null) && '暂无有效关卡数据'), { canvas: { backgroundColor: '#fff' } })
    add(entry, '需求曲线', m.curve, [id, m.title, demand?.monthlyDemand], () => materialCurveCaptureRefs.value[i], !demand && '请选择材料')
    add(entry, '图标', m.icon, id, () => materialIconCaptureRefs.value[i], !demand && '请选择材料', { supplemental: true })
    add(entry, '复刻条', m.rerun, [id, rerun], () => materialRerunCaptureRefs.value[i],
      !rerun && '无匹配活动，可手动上传', { optional: !rerun, supplemental: true })
  })
  const store = activityStore.value
  const source = selectedActivityStore.value
  const storeRow = row('activity-store', '活动商店', source?.actName || store.title)
  if (store.sourceId && !source) storeRow.notes.push('原商店已下架，请核对存图或重选')
  if (source && store.title !== source.actName) storeRow.notes.push(`标题为「${store.title}」，请核对`)
  add(storeRow, '商店图', store.image, [store.sourceName || store.sourceId, store.columnLimit], () => activityStoreCaptureRefs.value.get(source?.id),
    !source?.actStoreFormat.some(area => area.length) && '请选择有效商店或上传商店图', { canvas: transparent })
  packPages.value.forEach((page, i) => {
    if (!page.selectedPackIds.length && !page.image.file) return
    const selected = getSelectedPacks(page)
    const names = page.selectedPackIds.map(id => {
      const pack = selected.find(p => getPackId(p.id) === id)
      return pack ? getPackLabel(pack) : `未匹配 ${id}`
    })
    const entry = row(`pack-${i}`, `礼包 ${i + 1} · ${page.title || '未命名'}`, names.join('、') || '未选择礼包')
    const missing = selected.length !== page.selectedPackIds.length
    if (missing) entry.notes.push('部分礼包已下架，请核对')
    add(entry, '礼包图', page.image, [page.selectedPackIds, getPackColumnMap(page)], () => packCaptureRefs.value.get(page.id),
      missing ? '重新选择已下架的礼包' : !selected.length && '请选择礼包或上传图片', { group: 'pack', canvas: { ...transparent, scale: 4 } })
  })
  cultivationPages.value.forEach((page, i) => {
    const operator = getCultivationOperator(page)
    const portrait = page.portrait.file
    if (!page.operatorId && !page.operatorNames && !page.image.file) return
    const entry = row(`cultivation-${i}`, `培养 ${i + 1} · ${operator?.name || page.operatorNames || '未选择'}`,
      operator ? `${operator.rarity} 星 · ${portrait?.name || (isCultivationPortraitMissing(page) ? '缺少立绘' : cultivationPortraitUrls.value.has(page.operatorId) ? '本地立绘' : '自动立绘')}` : '')
    if (page.operatorId && !operator) entry.notes.push('干员未匹配，可导入角色数据')
    if (isCultivationPortraitMissing(page)) entry.notes.push('立绘加载失败，建议上传')
    add(entry, '培养图', page.image, [page.operatorId, operator?.rows, hideCultivationSkillIconColumn.value, portrait?.name, portrait?.size],
      () => cultivationCaptureRefs.value.get(page.id), !operator && '请选择干员或上传图片',
      { canvas: { scale: 3 }, prepare: () => loadCultivationPortrait(page.operatorId) })
  })
  if (kv.value.file) {
    const visual = row('activity-kv', '左下角活动头图', '')
    add(visual, '头图', kv.value, null, null, '', { optional: true })
  }
  return list
})
const summary = computed(() => summarizeTasks(rows.value))
const reviewNotes = computed(() => [
  ...summary.value.notes,
  ...(usingSnapshot.value ? ['关卡数据读取失败，当前使用内置快照'] : []),
  ...(usingFallbackValues.value ? ['材料价值读取失败，培养成本使用内置值'] : []),
  ...(!kv.value.file ? ['未上传左下角活动头图'] : []),
  ...(materials.value.length === 2 ? ['当前只有两组材料，请核对 PPT 中第三组模板页'] : []),
  ...(!getConfiguredPackPages().length ? ['未配置礼包页，请核对 PPT 中的模板页'] : []),
  ...(!getConfiguredCultivationPages().length ? ['未配置培养页，请核对 PPT 中的模板页'] : []),
])

// Imported packages did not record generation settings. Preserve those images as originals.
function rememberOriginals() {
  for (const { asset, signature } of summary.value.tasks) {
    if (asset.file && !asset.signature) asset.signature = signature
  }
}

function goTo(id) {
  const element = document.getElementById(id)
  element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  element?.focus({ preventScroll: true })
}

async function checkFiles() {
  checking.value = true
  try {
    for (const task of summary.value.tasks) {
      const asset = task.asset
      if (!asset.file) continue
      try {
        await verifyImage(asset.file)
        asset.invalid = ''
      } catch (error) {
        asset.invalid = error.message
      }
    }
  } finally {
    checking.value = false
  }
}

async function captureTask(task) {
  await task.prepare?.()
  await nextTick()
  await document.fonts?.ready
  const target = task.target()
  if (!target?.offsetWidth || !target.offsetHeight) throw new Error('预览未就绪')
  const name = task.asset.path.split('/').pop().replace(/\.[^.]+$/, '.png')
  const file = await capturePngAsset(target, name, task.canvas)
  if (!file) throw new Error('图片未生成')
  const current = summary.value.tasks.find(item => item.asset === task.asset)
  if (current?.signature !== task.signature) throw new Error('配置有变化，请重新生成')
  Object.assign(task.asset, {
    file, saved: false, origin: 'generated', signature: task.signature, invalid: '',
    path: `${ASSET_FOLDER_NAME}/${name}`,
  })
}

async function runWorkflow(mode, single) {
  if (busy.value) return
  if (dataLoading.value) return ElMessage.info('正在读取数据，请稍后再试')
  stopRequested.value = false
  errors.value = []
  try {
    if (single) {
      const task = summary.value.tasks.find(item => item.asset === single)
      if (!task || task.blocked) return ElMessage.warning(task?.blocked || '无法生成')
      if (task.protectedFile && !window.confirm('生成新图将替换这张上传或导入的原图，继续吗？')) return
      await generateTasks([task])
    } else {
      await checkFiles()
      if (mode === 'check') {
        await nextTick()
        const issue = rows.value.find(row => row.tasks.some(t => !t.ready && !t.optional && !t.canGenerate))
        if (issue) document.getElementById(issue.id === 'activity-kv' ? issue.id : 'check-' + issue.id)?.focus()
        return
      }
      const tasks = mode === 'missing' ? summary.value.missing : summary.value.rebuild
      await generateTasks(mode === 'packs' ? tasks.filter(t => t.group === 'pack') : tasks)
    }
    await saveDraft()
  } catch (error) {
    errors.value = [error.message]
  } finally {
    progress.value = ''
  }
}

async function generateTasks(tasks) {
  if (!tasks.length) return
  const outcome = await runCaptures(tasks, captureTask, (task, i, count) => {
    progress.value = `正在生成 ${i}/${count} · ${task.name}`
  }, () => stopRequested.value)
  errors.value = outcome.errors
  if (outcome.errors.length) ElMessage.warning(outcome.errors[0])
  else if (tasks.length === 1) ElMessage.success(tasks[0].name + '已生成')
}

async function confirmPackage() {
  await checkFiles()
  const { pending, tasks } = summary.value
  const invalid = tasks.filter(task => task.asset.invalid)
  if (invalid.length) {
    ElMessage.error('请先替换无法读取的图片：' + invalid.map(task => task.name).join('、'))
    return false
  }
  if (!pending.length) return true
  return window.confirm('以下图片缺失或有变动，仍要导出吗？\n' + pending.map(t => t.name).join('\n'))
}

async function ensureMaterialSupplementalImages() {
  await nextTick()
  for (const task of summary.value.missing.filter(item => item.supplemental)) {
    await captureTask(task)
  }
}


const canSave = computed(() => {
  return Boolean(issueDirectoryHandle.value)
    && !isSaving.value
})

watch(
  [materials, activityStore, packPages, cultivationPages, hideCultivationSkillIconColumn, kv, eventKey],
  () => {
    if (isDraftReady.value && !busy.value) {
      errors.value = []
      scheduleDraftSave()
    }
  },
  { deep: true },
)

function createDraftKey(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function createImageAsset({ title = '', path = '', storageKey = createDraftKey('asset') } = {}) {
  return {
    title,
    path,
    storageKey,
    file: null,
    signature: null, origin: '', invalid: '',
    saved: false,
  }
}

function createActivityStore() {
  const activityStore = {
    title: '活动商店',
    sourceId: '',
    sourceName: '',
    columnLimit: 7,
    image: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/activity-store.png`,
    }),
  }
  activityStore.image.storageKey = 'activity-store'
  return activityStore
}

function createMaterialAverageStage() {
  return Object.fromEntries(MATERIAL_AVERAGE_FIELDS.map(field => [field, null]))
}

function normalizeMaterialAverageStage(rawAverageStage) {
  const averageStage = createMaterialAverageStage()
  for (const field of MATERIAL_AVERAGE_FIELDS) {
    const rawValue = rawAverageStage?.[field]
    if (rawValue === '' || rawValue === null || typeof rawValue === 'undefined') {
      continue
    }

    const value = Number(rawValue)
    if (Number.isFinite(value)) {
      averageStage[field] = value
    }
  }
  return averageStage
}

function normalizeActivityStoreColumnLimit(value) {
  const columnLimit = Number(value)
  return [5, 6, 7, 8].includes(columnLimit) ? columnLimit : 7
}

function createMaterial(index) {
  const material = {
    title: '',
    seriesId: '',
    rerunEventKey: '',
    averageStage: createMaterialAverageStage(),
    detail: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/material-${index}-detail.png`,
    }),
    curve: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/material-${index}-curve.png`,
    }),
    icon: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/material-${index}-icon.png`,
    }),
    rerun: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/material-${index}-rerun.png`,
    }),
  }
  material.detail.storageKey = createDraftKey('material-detail')
  material.curve.storageKey = createDraftKey('material-curve')
  material.icon.storageKey = createDraftKey('material-icon')
  material.rerun.storageKey = createDraftKey('material-rerun')
  return material
}

function createPackPage(index) {
  const page = {
    title: '礼包性价比 - 活动礼包',
    caption: '',
    image: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/pack-page-${index}.png`,
    }),
  }
  page.id = createDraftKey('pack-page')
  page.selectedPackIds = []
  page.packColumns = {}
  page.image.storageKey = createDraftKey('pack-image')
  return page
}

function createCultivationPage(index) {
  const page = {
    operatorId: '',
    operatorNames: '',
    caption: '',
    image: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/cultivation-${index}.png`,
    }),
    portrait: createImageAsset({
      path: `${ASSET_FOLDER_NAME}/cultivation-${index}-portrait.png`,
    }),
  }
  page.id = createDraftKey('cultivation-page')
  page.image.storageKey = createDraftKey('cultivation-image')
  page.portrait.storageKey = createDraftKey('cultivation-portrait')
  return page
}

function getInitialMaterialStageGroups() {
  const recommendedStage = Array.isArray(TMP_STAGE_RESULT?.recommendedStage)
    ? TMP_STAGE_RESULT.recommendedStage
    : []

  return [...recommendedStage].sort((a, b) => String(a.itemSeriesId).localeCompare(String(b.itemSeriesId)))
}

function getInitialMaterialHistoryActStage() {
  const history = Array.isArray(TMP_STAGE_RESULT?.historyActStage)
    ? TMP_STAGE_RESULT.historyActStage
    : []

  return [...history].sort((a, b) => getTimestamp(b?.endTime) - getTimestamp(a?.endTime))
}

function getMaterialOption(seriesId) {
  return materialOptions.value.find(option => option.id === String(seriesId)) || null
}

function resolveMaterialSeriesId(seriesId, title) {
  if (getMaterialOption(seriesId)) {
    return String(seriesId)
  }

  return materialOptions.value.find(option => option.name === String(title || '').trim())?.id || ''
}

function selectMaterialSeries(material) {
  material.title = getMaterialOption(material.seriesId)?.name || ''
  material.rerunEventKey = ''
  material.averageStage = createMaterialAverageStage()
}

function getAutomaticMaterialAverageStage(material) {
  if (!material?.seriesId || useActivityAverageStageForMaterialPricing.value) {
    return null
  }

  return materialActivityAverageStageMap.value.get(String(material.seriesId)) || null
}

function hasMaterialAverageStageOverride(material) {
  return MATERIAL_AVERAGE_FIELDS.some(field => {
    const value = material?.averageStage?.[field]
    return value !== null && typeof value !== 'undefined' && Number.isFinite(Number(value))
  })
}

function getMaterialAverageStage(material) {
  if (!material?.seriesId) {
    return null
  }

  const option = getMaterialOption(material.seriesId)
  const automaticStage = getAutomaticMaterialAverageStage(material)
  const baseStage = automaticStage
    ? { ...automaticStage }
    : {
      stageCode: 'SS平均收益',
      itemId: material.seriesId,
      itemName: material.title || option?.name || '',
      secondaryItemId: '',
      knockRating: null,
      apExpect: null,
      stageEfficiency: null,
      leT4Efficiency: null,
      leT3Efficiency: null,
    }

  const averageStage = {
    ...baseStage,
    stageCode: 'SS平均收益',
    itemId: baseStage.itemId || material.seriesId,
    itemName: baseStage.itemName || material.title || option?.name || '',
  }

  for (const field of MATERIAL_AVERAGE_FIELDS) {
    const value = material.averageStage?.[field]
    if (value !== null && typeof value !== 'undefined' && Number.isFinite(Number(value))) {
      averageStage[field] = Number(value)
    }
  }

  return averageStage
}

function getMaterialAverageStageSource(material) {
  if (hasMaterialAverageStageOverride(material)) {
    return '手动覆盖'
  }

  return getAutomaticMaterialAverageStage(material) ? '自动平均值' : '待手动填写'
}

function getMaterialAverageInputValue(material, field) {
  const value = getMaterialAverageStage(material)?.[field]
  if (value === null || typeof value === 'undefined' || !Number.isFinite(Number(value))) {
    return ''
  }

  const number = Number(value)
  return MATERIAL_AVERAGE_PERCENT_FIELDS.has(field)
    ? (number * 100).toFixed(1)
    : number.toFixed(1)
}

function updateMaterialAverageField(material, field, event) {
  if (!MATERIAL_AVERAGE_FIELDS.includes(field)) {
    return
  }

  const rawValue = String(event?.target?.value || '').trim()
  if (!rawValue) {
    material.averageStage[field] = null
    return
  }

  const value = Number(rawValue)
  if (!Number.isFinite(value)) {
    return
  }

  material.averageStage[field] = MATERIAL_AVERAGE_PERCENT_FIELDS.has(field)
    ? value / 100
    : value
}

function resetMaterialAverageStage(material) {
  material.averageStage = createMaterialAverageStage()
}

function getMaterialStageRows(material) {
  if (!material?.seriesId) {
    return []
  }

  const group = materialStageGroups.value.find(item => String(item.itemSeriesId) === material.seriesId)
  const stageRows = Array.isArray(group?.stageResultList)
    ? [...group.stageResultList]
    : []
  const automaticAverageStage = getAutomaticMaterialAverageStage(material)
  const shouldIncludeAverageStage = Boolean(
    automaticAverageStage
    || hasMaterialAverageStageOverride(material)
    || stageRows.length === 0,
  )
  const averageStage = shouldIncludeAverageStage ? getMaterialAverageStage(material) : null
  if (averageStage) {
    stageRows.push(averageStage)
  }

  const sortedStageRows = stageRows
    .sort((a, b) => Number(b.stageEfficiency || 0) - Number(a.stageEfficiency || 0))
  if (!averageStage) {
    return sortedStageRows.slice(0, 6)
  }

  return [
    ...sortedStageRows.filter(row => row !== averageStage).slice(0, 5),
    averageStage,
  ].sort((a, b) => Number(b.stageEfficiency || 0) - Number(a.stageEfficiency || 0))
}

function getMaterialDemandItemId(material) {
  const series = itemSeries[String(material?.seriesId || '')]
  return typeof series?.series?.r3 === 'string' ? series.series.r3 : ''
}

function getMaterialDemandSummary(index) {
  return materialDemandSummaries.value[index] || null
}

function getMaterialRerunEventKey(event) {
  return `${String(event?.zoneName || '')}@@${getTimestamp(event?.endTime)}`
}

function formatMaterialRerunEvent(event) {
  if (event?.scheduleTime) {
    return `${event.zoneName}（${event.scheduleTime}）`
  }

  const endTime = getTimestamp(event?.endTime)
  const date = endTime > 0 ? new Date(endTime).toLocaleDateString('zh-CN') : ''
  return date ? `${event.zoneName}（${date}结束）` : String(event?.zoneName || '未命名活动')
}

function getScheduledRerunEndTime(scheduleTime) {
  const match = String(scheduleTime || '').match(/(\d{4})\D+(\d{1,2})/u)
  if (!match) {
    return 0
  }

  const year = Number(match[1])
  const month = Number(match[2])
  return new Date(year, month, 0, 23, 59, 59, 999).getTime()
}

function getMaterialRerunEvents(material) {
  const historyByName = new Map(
    materialHistoryActStage.value.map(event => [String(event?.zoneName || ''), event]),
  )

  // Keep the planned rerun order and material drops identical to stageV3's list mode.
  return REPRODUCTION_ACTIVITY
    .map(schedule => {
      const event = historyByName.get(String(schedule?.activityName || ''))
      const endTime = getScheduledRerunEndTime(schedule?.startTime)

      if (!event || !endTime) {
        return null
      }

      return {
        ...event,
        zoneName: String(schedule.activityName || event.zoneName || ''),
        endTime,
        scheduleTime: String(schedule.startTime || ''),
      }
    })
    .filter(event => Array.isArray(event?.actStageList)
      && event.actStageList.some(stage => String(stage?.itemSeriesId) === String(material?.seriesId)))
    .sort((left, right) => getTimestamp(left?.endTime) - getTimestamp(right?.endTime))
}

function getMaterialRerunOptions(material) {
  return getMaterialRerunEvents(material).map(event => ({
    value: getMaterialRerunEventKey(event),
    label: formatMaterialRerunEvent(event),
  }))
}

function getMaterialRerun(material) {
  const matchingEvents = getMaterialRerunEvents(material)
  const selectedEventKey = String(material?.rerunEventKey || '')
  const event = matchingEvents.find(candidate => getMaterialRerunEventKey(candidate) === selectedEventKey)
    || matchingEvents.find(candidate => getTimestamp(candidate?.endTime) > Date.now())

  if (!event) {
    return null
  }

  const name = String(event.zoneName || '')
    .replace(/[\s\u00b7\u30fb]*\u590d\u523b\s*$/u, '')
    .trim()
  const stages = event.actStageList
    .filter(stage => Number(stage?.itemRarity) === 3)
    .slice(0, 3)
    .map(stage => ({
      stageCode: String(stage.stageCode || ''),
      itemId: String(stage.itemId || ''),
      stageEfficiency: Number(stage.stageEfficiency || 0),
    }))
    .filter(stage => stage.stageCode && stage.itemId)

  return stages.length > 0
    ? {
      name: name || String(event.zoneName || ''),
      stages,
      endTime: getTimestamp(event.endTime),
    }
    : null
}

function getMaterialChartTitle(material) {
  return `${material?.title || '\u6750\u6599'}\u8fd1\u4e00\u5e74\u9700\u6c42\u91cf`
}

function formatMaterialDemandCompact(value) {
  const demand = Number(value)
  if (!Number.isFinite(demand)) {
    return '-'
  }
  if (Math.abs(demand) >= 1000) {
    return `${(demand / 1000).toFixed(1)}k`
  }
  return String(Math.round(demand))
}

function getMaterialSummaryText(material, index) {
  const summary = getMaterialDemandSummary(index)
  if (!summary || !material?.title) {
    return material?.title || ''
  }

  return `${material.title} \u603b\u9700\u6c42 ${formatMaterialDemandCompact(summary.totalDemand)}\uff0c\u8fd1\u4e00\u5e74\u9700\u6c42 ${formatMaterialDemandCompact(summary.recentDemand)}`
}

function formatMaterialDemandCount(value) {
  return Number.isFinite(Number(value))
    ? Math.round(Number(value)).toLocaleString('zh-CN')
    : '-'
}

async function copyMaterialDemandSummary(summary) {
  if (!summary) {
    return
  }

  const text = `总需求量：${Math.round(summary.totalDemand)}\n近一年需求量：${Math.round(summary.recentDemand)}`
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    ElMessage.success('材料需求文本已复制')
  } catch (error) {
    console.error('复制材料需求文本失败', error)
    ElMessage.error('复制材料需求文本失败')
  }
}

function setMaterialDetailCaptureRef(index, element) {
  materialDetailCaptureRefs.value[index] = element
}

function setMaterialCurveCaptureRef(index, element) {
  materialCurveCaptureRefs.value[index] = element
}

function setMaterialIconCaptureRef(index, element) {
  materialIconCaptureRefs.value[index] = element
}

function setMaterialRerunCaptureRef(index, element) {
  materialRerunCaptureRefs.value[index] = element
}

async function capturePngAsset(target, fileName, options = {}) {
  if (!target) {
    return null
  }

  await waitForImages(target)
  const { default: html2canvas } = await import('html2canvas')
  const canvas = await html2canvas(target, {
    backgroundColor: null,
    scale: 2,
    useCORS: true,
    allowTaint: false,
    logging: false,
    ...options,
  })
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) {
    throw new Error('\u65e0\u6cd5\u751f\u6210 PNG \u56fe\u7247')
  }

  return new File([blob], fileName, { type: 'image/png' })
}

function openMaterialPreview(index) {
  const material = materials.value[index]
  if (!material?.seriesId) {
    ElMessage.warning('请先选择材料')
    return
  }

  materialPreviewIndex.value = index
}

function openMaterialCurvePreview(index) {
  if (!getMaterialDemandSummary(index)) {
    ElMessage.warning('请先选择材料')
    return
  }

  materialCurvePreviewIndex.value = index
}

function openMaterialRerunPreview(index) {
  if (!materialReruns.value[index]) {
    ElMessage.warning('请先选择复刻活动，或刷新材料关卡数据后再试')
    return
  }

  materialRerunPreviewIndex.value = index
}

async function refreshMaterialStageData() {
  try {
    materialDataLoading.value = true
    usingSnapshot.value = false
    const stageConfig = getStageConfig()
    stageInfo.value = await itemCache.getStageInfoCache()
    const result = await getStageData(stageConfig)
    useActivityAverageStageForMaterialPricing.value = !!stageConfig.useActivityAverageStage
    if (!useActivityAverageStageForMaterialPricing.value) {
      const activityAverageStage = await getActivityAverageStage(stageConfig)
      materialActivityAverageStageMap.value = new Map(activityAverageStage.map(stage => [String(stage.itemSeriesId), stage]))
    } else {
      materialActivityAverageStageMap.value = new Map()
    }

    if (Array.isArray(result?.recommendedStage) && result.recommendedStage.length > 0) {
      materialStageGroups.value = [...result.recommendedStage]
        .sort((a, b) => String(a.itemSeriesId).localeCompare(String(b.itemSeriesId)))
    }
    if (Array.isArray(result?.historyActStage)) {
      materialHistoryActStage.value = [...result.historyActStage]
        .sort((a, b) => getTimestamp(b?.endTime) - getTimestamp(a?.endTime))
    }
  } catch (error) {
    usingSnapshot.value = true
    console.warn('读取材料关卡数据失败，已保留内置快照', error)
  } finally {
    materialDataLoading.value = false
  }
}

async function loadPacks({ notify = false } = {}) {
  if (packDataLoading.value) {
    return
  }

  try {
    packDataLoading.value = true
    const itemValueMap = await itemCache.getItemValueMapCacheByConfig(getStageConfig())
    const packInfoList = await packInfoCache.listPackInfo(true)
    packs.value = packInfoList
      .map(pack => buildPackPresentation(pack, itemValueMap))
      .sort((left, right) => getTimestamp(right.start) - getTimestamp(left.start))

    if (notify) {
      ElMessage.success('礼包数据已刷新')
    }
  } catch (error) {
    console.error('加载礼包数据失败:', error)
    ElMessage.error(error?.message || '礼包数据加载失败')
  } finally {
    packDataLoading.value = false
  }
}

async function loadActivityStores({ notify = false } = {}) {
  if (activityStoreLoading.value) {
    return
  }

  try {
    activityStoreLoading.value = true
    const itemValueMap = await itemCache.getItemValueMapCacheByConfig(getStageConfig())
    itemValueMap.set('itempack_main', 20.7)
    const response = await itemAPI.listActivityStore()
    activityStoreList.value = (response.data || []).map((activity, index) => ({
      ...activity,
      id: String(index),
      actStoreFormat: formatActivityStore(activity.actStore, itemValueMap),
    }))

    if (selectedActivityStore.value) activityStore.value.sourceId = selectedActivityStore.value.id
    if (notify) {
      fillMissingStore()
      ElMessage.success('活动商店数据已刷新')
    }
  } catch (error) {
    console.error('加载活动商店数据失败:', error)
    ElMessage.error(error?.message || '活动商店数据加载失败')
  } finally {
    activityStoreLoading.value = false
  }
}

function formatActivityStore(data, itemValueMap) {
  const areas = [[], [], [], [], []]
  for (const item of data || []) {
    const itemValue = itemValueMap.get(item.itemId) || 0
    const itemPPR = itemValue * item.itemQuantity / item.itemPrice
    areas[Math.max(0, Number(item.itemArea) - 1)]?.push({
      itemPrice: item.itemPrice,
      itemId: item.itemId,
      itemName: item.itemName,
      itemPPR,
    })
  }

  for (const area of areas) {
    area.sort((left, right) => right.itemPPR - left.itemPPR)
  }
  return areas
}

function getActivityStoreColor(value, base = 4, stair = 1) {
  if (value < 0) return 'color_t6'
  if (value < base - 3 * stair) return 'color_t1'
  if (value < base - 2 * stair) return 'color_t2'
  if (value < base - stair) return 'color_t3'
  if (value < base) return 'color_t4'
  return 'color_t5'
}

function formatActivityStoreEfficiency(value) {
  return Number(value || 0).toFixed(2)
}

function setActivityStoreCaptureRef(sourceId, element) {
  if (element) {
    activityStoreCaptureRefs.value.set(sourceId, element)
  } else {
    activityStoreCaptureRefs.value.delete(sourceId)
  }
}

function selectActivityStoreSource(id) {
  const store = activityStore.value
  store.sourceId = id ?? ''
  const activity = activityStoreList.value.find(item => item.id === store.sourceId)
  store.sourceName = activity?.actName || ''
  store.title = store.sourceName || '活动商店'
}

function openActivityStorePreview() {
  if (!selectedActivityStore.value) {
    ElMessage.warning('请先选择活动商店')
    return
  }
  activityStorePreviewOpen.value = true
}

async function refreshCultivationData() {
  if (cultivationDataLoading.value) {
    return
  }

  try {
    cultivationDataLoading.value = true
    usingFallbackValues.value = false
    const itemList = await itemCache.getItemValueCacheByConfig(getStageConfig())
    cultivationItemInfoMap.value = createItemInfoMap(itemList)
  } catch (error) {
    usingFallbackValues.value = true
    console.warn('读取培养成本数据失败，已使用内置材料价值:', error)
    cultivationItemInfoMap.value = createItemInfoMap(fallbackItemInfo)
  } finally {
    cultivationCalculator.value = createYieldOverviewPptCalculator(cultivationItemInfoMap.value)
    cultivationPages.value.forEach(page => {
      syncCultivationOperatorName(page)
    })
    cultivationDataLoading.value = false
  }
}

function refreshCultivationCharacterData() {
  cultivationCalculator.value = createYieldOverviewPptCalculator(cultivationItemInfoMap.value)
}

function getCultivationOperator(page) {
  if (!page?.operatorId) {
    return null
  }

  return cultivationCalculator.value.buildOperators([page.operatorId])[0] || null
}

function getCultivationRows(page) {
  return getCultivationOperator(page)?.rows || []
}

function getCultivationPortraitSource(page) {
  const uploadedPortrait = cultivationPagePortraitUrls.value.get(page?.id)
  if (uploadedPortrait) {
    return uploadedPortrait
  }

  const charId = getCultivationOperator(page)?.charId
  if (!charId) {
    return ''
  }

  return cultivationPortraitUrls.value.get(charId) || getYieldOverviewAutoPortraitUrl(charId)
}

function setCultivationPortraitMissing(pageId, missing) {
  if (!pageId) {
    return
  }

  const next = new Set(cultivationPortraitMissingPageIds.value)
  if (missing) {
    next.add(pageId)
  } else {
    next.delete(pageId)
  }
  cultivationPortraitMissingPageIds.value = next
}

function isCultivationPortraitMissing(page) {
  return Boolean(page?.operatorId) && cultivationPortraitMissingPageIds.value.has(page.id)
}

function clearCultivationPagePortraitUrl(pageId) {
  const previousUrl = cultivationPagePortraitObjectUrls.get(pageId)
  if (previousUrl) {
    URL.revokeObjectURL(previousUrl)
  }
  cultivationPagePortraitObjectUrls.delete(pageId)

  const next = new Map(cultivationPagePortraitUrls.value)
  next.delete(pageId)
  cultivationPagePortraitUrls.value = next
}

async function refreshCultivationPagePortrait(page) {
  if (!page?.id) {
    return
  }

  const file = await getAssetFile(page.portrait)
  clearCultivationPagePortraitUrl(page.id)
  if (!file) {
    return
  }

  const objectUrl = URL.createObjectURL(file)
  cultivationPagePortraitObjectUrls.set(page.id, objectUrl)
  cultivationPagePortraitUrls.value = new Map(cultivationPagePortraitUrls.value).set(page.id, objectUrl)
}

function selectCultivationOperator(page) {
  resetAsset(page.portrait)
  clearCultivationPagePortraitUrl(page.id)
  setCultivationPortraitMissing(page.id, false)
  syncCultivationOperatorName(page)
}

function selectCultivationPortrait(page, event) {
  const previous = page.portrait.file
  selectAsset(page.portrait, event)
  if (page.image.file && previous !== page.portrait.file) page.image.signature = 'portrait-changed'
  void refreshCultivationPagePortrait(page)
}

function handleCultivationPortraitLoad(page) {
  setCultivationPortraitMissing(page.id, false)
}

function handleCultivationPortraitError(page) {
  setCultivationPortraitMissing(page.id, true)
}

async function loadCultivationPortrait(charId) {
  if (!charId || cultivationPortraitUrls.value.has(charId)) {
    return
  }

  const pendingLoad = cultivationPortraitLoadPromises.get(charId)
  if (pendingLoad) {
    return pendingLoad
  }

  const loadPromise = (async () => {
    try {
      const portrait = await getYieldOverviewStoredPortrait(charId)
      if (!portrait?.file) {
        return
      }

      const previousUrl = cultivationPortraitObjectUrls.get(charId)
      if (previousUrl) {
        URL.revokeObjectURL(previousUrl)
      }

      const objectUrl = URL.createObjectURL(portrait.file)
      cultivationPortraitObjectUrls.set(charId, objectUrl)
      cultivationPortraitUrls.value = new Map(cultivationPortraitUrls.value).set(charId, objectUrl)
    } catch (error) {
      console.warn('读取已保存立绘失败，已使用自动立绘', error)
    } finally {
      cultivationPortraitLoadPromises.delete(charId)
    }
  })()

  cultivationPortraitLoadPromises.set(charId, loadPromise)
  return loadPromise
}

function releaseCultivationPortraits() {
  for (const objectUrl of cultivationPortraitObjectUrls.values()) {
    URL.revokeObjectURL(objectUrl)
  }
  cultivationPortraitObjectUrls.clear()
  cultivationPortraitUrls.value = new Map()

  for (const objectUrl of cultivationPagePortraitObjectUrls.values()) {
    URL.revokeObjectURL(objectUrl)
  }
  cultivationPagePortraitObjectUrls.clear()
  cultivationPagePortraitUrls.value = new Map()
  cultivationPortraitMissingPageIds.value = new Set()
}

function syncCultivationOperatorName(page) {
  const operator = getCultivationOperator(page)
  if (operator || !page.operatorId) page.operatorNames = operator?.name || ''
  if (operator) {
    void loadCultivationPortrait(operator.charId)
  }
}

function setCultivationCaptureRef(pageId, element) {
  const captureElement = element?.getElement?.() || element
  if (captureElement) {
    cultivationCaptureRefs.value.set(pageId, captureElement)
  } else {
    cultivationCaptureRefs.value.delete(pageId)
  }
}

function openCultivationPreview(page) {
  if (!getCultivationOperator(page)) {
    ElMessage.warning('请先选择干员')
    return
  }
  cultivationPreviewPageId.value = page.id
}

function buildPackPresentation(pack, itemValueMap) {
  const presentation = calculatePackEfficiency(pack, itemValueMap, false, false)
  presentation.lineChartData = [
    { label: '大月卡', value: 1.57, color: 'rgb(65,147,220)', display: true },
    { label: '648源石', value: 1, color: 'rgb(65,147,220)', display: true },
    { label: '仅抽卡', value: presentation.drawEfficiency, color: '#F88C20', display: true },
    { label: '全物品', value: presentation.packEfficiency, color: 'rgb(250, 83, 83)', display: true },
  ].sort((left, right) => right.value - left.value)
  return presentation
}

function getTimestamp(value) {
  if (typeof value === 'number') {
    return value
  }

  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function getPackId(packId) {
  return String(packId)
}

function normalizePackColumns(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  return Object.entries(value).reduce((columns, [packId, column]) => {
    if (column === 'left' || column === 'right') {
      columns[getPackId(packId)] = column
    }
    return columns
  }, {})
}

function getPackColumn(page, packId) {
  const normalizedPackId = getPackId(packId)
  const configuredColumn = page?.packColumns?.[normalizedPackId]
  if (configuredColumn === 'left' || configuredColumn === 'right') {
    return configuredColumn
  }

  const index = (page?.selectedPackIds || [])
    .findIndex(selectedPackId => getPackId(selectedPackId) === normalizedPackId)
  return index >= 0 && index % 2 === 1 ? 'right' : 'left'
}

function getPackColumnMap(page) {
  return (page?.selectedPackIds || []).reduce((columns, packId) => {
    columns[getPackId(packId)] = getPackColumn(page, packId)
    return columns
  }, {})
}

function setPackColumn(page, packId, column) {
  if (!page) {
    return
  }

  page.packColumns ||= {}
  page.packColumns[getPackId(packId)] = column === 'right' ? 'right' : 'left'
}

function getPackLabel(pack) {
  const name = pack?.officialName || pack?.name || pack?.id || '未命名礼包'
  return `${name}  ￥${pack?.price ?? '-'}`
}

function getSelectedPacks(page) {
  const packMap = new Map(packs.value.map(pack => [getPackId(pack.id), pack]))
  return (page?.selectedPackIds || [])
    .map(packId => packMap.get(getPackId(packId)))
    .filter(Boolean)
}

function movePackInPage(page, index, direction) {
  const destination = index + direction
  if (destination < 0 || destination >= page.selectedPackIds.length) {
    return
  }

  const next = [...page.selectedPackIds]
  ;[next[index], next[destination]] = [next[destination], next[index]]
  page.selectedPackIds = next
}

function removePackFromPage(page, packId) {
  const normalizedPackId = getPackId(packId)
  page.selectedPackIds = page.selectedPackIds.filter(id => id !== normalizedPackId)
  if (page.packColumns) {
    delete page.packColumns[normalizedPackId]
  }
}

function setPackCaptureRef(pageId, element) {
  if (element) {
    packCaptureRefs.value.set(pageId, element)
  } else {
    packCaptureRefs.value.delete(pageId)
  }
}

function openPackPreview(page) {
  if (getSelectedPacks(page).length === 0) {
    ElMessage.warning('请先选择礼包')
    return
  }

  packPreviewPageId.value = page.id
}

async function waitForImages(container) {
  const images = Array.from(container.querySelectorAll('img[src]'))
  await Promise.all(images.map(async image => {
    let timeout
    try {
      await Promise.race([
        image.decode(),
        new Promise((_, reject) => { timeout = setTimeout(reject, 15000) }),
      ])
    } catch {
      throw new Error(`${image.alt || '图片'}加载失败，请检查预览后重试`)
    } finally {
      clearTimeout(timeout)
    }
  }))
}

function getConfiguredPackPages() {
  return packPages.value.filter(page => page.selectedPackIds.length > 0 || hasAsset(page.image))
}

function getConfiguredCultivationPages() {
  return cultivationPages.value.filter(page => {
    return Boolean(page.operatorId) || parseOperators(page.operatorNames).length > 0 || hasAsset(page.image)
  })
}

function getCultivationPageOperatorNames(page) {
  const operator = getCultivationOperator(page)
  const names = operator ? [operator.name] : []

  return names.length > 0 ? names : parseOperators(page?.operatorNames)
}

function resolveCultivationOperatorId(page, fallbackNames = page?.operatorNames) {
  if (typeof page?.operatorId === 'string' && page.operatorId) {
    return page.operatorId
  }

  if (Array.isArray(page?.operatorIds)) {
    const legacyOperatorId = page.operatorIds.find(charId => typeof charId === 'string' && charId)
    if (legacyOperatorId) {
      return legacyOperatorId
    }
  }

  return cultivationCalculator.value.findOperatorIds(fallbackNames)[0] || ''
}

function parseOperators(value) {
  return String(value || '')
    .split(/[，,\n]/)
    .map(name => name.trim())
    .filter(Boolean)
}

function hasAsset(asset) {
  return Boolean(asset?.file)
}

function readyAsset(asset) {
  return summary.value.tasks.some(task => task.asset === asset && task.ready)
}

function getAssetExtension(file) {
  const type = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/avif': '.avif' }[file?.type]
  if (type) return type
  const extension = file?.name?.match(/\.[a-z0-9]+$/i)?.[0]
  return extension ? extension.toLowerCase() : '.png'
}

function updateAssetPath(asset, filename) {
  const extension = getAssetExtension(filename)
  asset.path = asset.path.replace(/\.[a-z0-9]+$/i, extension)
}

function selectAsset(asset, event) {
  const file = event.target.files?.[0]
  if (!file) {
    return
  }

  event.target.value = ''
  if (!['image/png', 'image/jpeg'].includes(file.type) && !(asset === kv.value && file.type === 'image/avif')) {
    ElMessage.warning(asset === kv.value ? '请选择 PNG、JPG 或 AVIF 图片' : '请选择 PNG 或 JPG 图片')
    return
  }

  asset.origin = 'upload'
  asset.invalid = ''
  updateAssetPath(asset, file)
  asset.file = file
  asset.saved = false
  asset.signature = summary.value.tasks.find(item => item.asset === asset)?.signature || null
}

function resetAsset(asset) {
  asset.signature = null
  asset.invalid = ''
  asset.origin = ''
  asset.file = null
  asset.saved = false
}

async function openImagePreview(title, asset) {
  const file = await getAssetFile(asset)
  if (!file) {
    ElMessage.warning('请先生成或上传图片')
    return
  }

  closeImagePreview()
  previewAsset.value = asset
  imagePreviewTitle.value = title
  imagePreviewObjectUrl = URL.createObjectURL(file)
  imagePreviewUrl.value = imagePreviewObjectUrl
}

function removePreviewAsset() {
  if (previewAsset.value && window.confirm('从本期清单移除这张图？原文件不会被删除。')) {
    resetAsset(previewAsset.value)
    closeImagePreview()
  }
}

function closeImagePreview() {
  previewAsset.value = null
  if (imagePreviewObjectUrl) {
    URL.revokeObjectURL(imagePreviewObjectUrl)
    imagePreviewObjectUrl = ''
  }
  imagePreviewUrl.value = ''
  imagePreviewTitle.value = ''
}

async function getAssetFile(asset) {
  if (asset?.file) {
    return asset.file
  }

  if (!asset?.saved || !issueDirectoryHandle.value) {
    return null
  }

  try {
    const file = await readIssueFile(asset.path)
    asset.file = file
    return file
  } catch (error) {
    console.warn(`读取预览图片失败: ${asset.path}`, error)
    return null
  }
}

async function readIssueFile(path) {
  const pathParts = String(path || '').split('/').filter(Boolean)
  const filename = pathParts.pop()
  if (!filename) {
    throw new Error('图片路径为空')
  }

  let directory = issueDirectoryHandle.value
  for (const part of pathParts) {
    directory = await directory.getDirectoryHandle(part)
  }

  const fileHandle = await directory.getFileHandle(filename)
  return fileHandle.getFile()
}

function getAllAssets() {
  return [
    kv.value,
    ...materials.value.flatMap(material => [
      material.detail,
      material.curve,
      material.icon,
      material.rerun,
    ]),
    activityStore.value.image,
    ...packPages.value.map(page => page.image),
    ...cultivationPages.value.flatMap(page => [page.image, page.portrait]),
  ]
}

function createDraftAssetSnapshot(asset) {
  return {
    path: asset.path,
    storageKey: asset.storageKey,
    signature: asset.signature,
    origin: asset.origin,
    saved: asset.saved,
  }
}

function createDraftSnapshot() {
  return {
    version: 1,
    eventKey: eventKey.value,
    activityKv: createDraftAssetSnapshot(kv.value),
    materials: materials.value.map(material => ({
      title: material.title,
      seriesId: material.seriesId,
      rerunEventKey: material.rerunEventKey,
      averageStage: normalizeMaterialAverageStage(material.averageStage),
      detail: createDraftAssetSnapshot(material.detail),
      curve: createDraftAssetSnapshot(material.curve),
      icon: createDraftAssetSnapshot(material.icon),
      rerun: createDraftAssetSnapshot(material.rerun),
    })),
    activityStore: {
      title: activityStore.value.title,
      sourceId: selectedActivityStore.value?.id ?? activityStore.value.sourceId,
      sourceName: activityStore.value.sourceName || '',
      columnLimit: activityStore.value.columnLimit,
      image: createDraftAssetSnapshot(activityStore.value.image),
    },
    packPages: packPages.value.map(page => ({
      id: page.id,
      title: page.title,
      caption: page.caption,
      selectedPackIds: page.selectedPackIds,
      packColumns: { ...page.packColumns },
      image: createDraftAssetSnapshot(page.image),
    })),
    cultivationPages: cultivationPages.value.map(page => ({
      id: page.id,
      operatorId: page.operatorId,
      operatorNames: page.operatorNames,
      caption: page.caption,
      image: createDraftAssetSnapshot(page.image),
      portrait: createDraftAssetSnapshot(page.portrait),
    })),
    cultivationOptions: {
      hideSkillIconColumn: hideCultivationSkillIconColumn.value,
    },
  }
}

function restoreDraftAsset(rawAsset, fallbackPath) {
  const asset = createImageAsset({
    path: typeof rawAsset?.path === 'string' && rawAsset.path ? rawAsset.path : fallbackPath,
    storageKey: typeof rawAsset?.storageKey === 'string' && rawAsset.storageKey
      ? rawAsset.storageKey
      : createDraftKey('asset'),
  })
  asset.signature = rawAsset?.signature || null
  asset.origin = rawAsset?.origin || ''
  asset.saved = false
  return asset
}

function parseJsonOrFallback(text, fallback) {
  try {
    return JSON.parse(text)
  } catch (error) {
    console.warn('本地草稿 JSON 无法解析，已使用默认值:', error)
    return fallback
  }
}

async function restoreDraft() {
  if (typeof window === 'undefined') {
    return
  }

  try {
    const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!rawDraft) {
      return
    }

    const draft = parseJsonOrFallback(rawDraft, null)
    if (!draft || draft.version !== 1 || Array.isArray(draft)) {
      return
    }

    eventKey.value = String(draft.eventKey || '')
    kv.value = restoreDraftAsset(draft.activityKv, `${ASSET_FOLDER_NAME}/activity-kv.png`)
    const restoredMaterials = Array.isArray(draft.materials)
      ? draft.materials.slice(0, 3).map((material, index) => ({
        title: typeof material?.title === 'string' ? material.title : '',
        seriesId: resolveMaterialSeriesId(material?.seriesId, material?.title),
        rerunEventKey: typeof material?.rerunEventKey === 'string' ? material.rerunEventKey : '',
        averageStage: normalizeMaterialAverageStage(material?.averageStage),
        detail: restoreDraftAsset(material?.detail, `${ASSET_FOLDER_NAME}/material-${index + 1}-detail.png`),
        curve: restoreDraftAsset(material?.curve, `${ASSET_FOLDER_NAME}/material-${index + 1}-curve.png`),
        icon: restoreDraftAsset(material?.icon, `${ASSET_FOLDER_NAME}/material-${index + 1}-icon.png`),
        rerun: restoreDraftAsset(material?.rerun, `${ASSET_FOLDER_NAME}/material-${index + 1}-rerun.png`),
      }))
      : []
    materials.value = restoredMaterials.length >= 2 ? restoredMaterials : [createMaterial(1), createMaterial(2)]

    activityStore.value = {
      title: typeof draft.activityStore?.title === 'string' ? draft.activityStore.title : createActivityStore().title,
      sourceId: typeof draft.activityStore?.sourceId === 'string' ? draft.activityStore.sourceId : '',
      sourceName: draft.activityStore?.sourceName ?? (draft.activityStore?.sourceId && draft.activityStore.title !== '活动商店' ? draft.activityStore.title : ''),
      columnLimit: normalizeActivityStoreColumnLimit(draft.activityStore?.columnLimit),
      image: restoreDraftAsset(draft.activityStore?.image, `${ASSET_FOLDER_NAME}/activity-store.png`),
    }
    activityStore.value.image.storageKey = 'activity-store'

    const restoredPackPages = Array.isArray(draft.packPages)
      ? draft.packPages.map((page, index) => ({
        id: typeof page?.id === 'string' && page.id ? page.id : createDraftKey('pack-page'),
        title: typeof page?.title === 'string' ? page.title : createPackPage(index + 1).title,
        caption: typeof page?.caption === 'string' ? page.caption : '',
        selectedPackIds: Array.isArray(page?.selectedPackIds) ? page.selectedPackIds.map(getPackId) : [],
        packColumns: normalizePackColumns(page?.packColumns),
        image: restoreDraftAsset(page?.image, `${ASSET_FOLDER_NAME}/pack-page-${index + 1}.png`),
      }))
      : []
    packPages.value = restoredPackPages.length > 0 ? restoredPackPages : [createPackPage(1)]

    const restoredCultivationPages = Array.isArray(draft.cultivationPages)
      ? draft.cultivationPages.map((page, index) => ({
        id: typeof page?.id === 'string' && page.id ? page.id : createDraftKey('cultivation-page'),
        operatorId: resolveCultivationOperatorId(page),
        operatorNames: typeof page?.operatorNames === 'string' ? page.operatorNames : '',
        caption: typeof page?.caption === 'string' ? page.caption : '',
        image: restoreDraftAsset(page?.image, `${ASSET_FOLDER_NAME}/cultivation-${index + 1}.png`),
        portrait: restoreDraftAsset(page?.portrait, `${ASSET_FOLDER_NAME}/cultivation-${index + 1}-portrait.png`),
      }))
      : []
    cultivationPages.value = restoredCultivationPages.length > 0 ? restoredCultivationPages : [createCultivationPage(1)]
    hideCultivationSkillIconColumn.value = draft.cultivationOptions?.hideSkillIconColumn === true

    await restoreDraftAssetFiles()
    await Promise.all(cultivationPages.value.map(refreshCultivationPagePortrait))
  } catch (error) {
    console.warn('恢复本地草稿失败，已保留当前默认值:', error)
  }
}

async function restoreDraftAssetFiles() {
  for (const asset of getAllAssets()) {
    try {
      const record = await draftDatabase.table(DRAFT_ASSET_STORE).get(asset.storageKey)
      if (!record?.blob) {
        continue
      }

      asset.file = new File([record.blob], record.name || 'image.png', {
        type: record.type || record.blob.type || 'image/png',
      })
      asset.saved = true
    } catch (error) {
      console.warn(`恢复图片草稿失败: ${asset.path}`, error)
    }
  }
}

function scheduleDraftSave() {
  if (draftSaveTimer) {
    clearTimeout(draftSaveTimer)
  }
  draftSaveTimer = window.setTimeout(() => {
    draftSaveTimer = null
    void saveDraft()
  }, 250)
}

function flushDraftSave() {
  if (draftSaveTimer) {
    clearTimeout(draftSaveTimer)
    draftSaveTimer = null
  }
  void saveDraft()
}

async function saveDraft() {
  if (!isDraftReady.value || typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(createDraftSnapshot()))
    for (const asset of getAllAssets()) {
      if (asset.file) {
        await draftDatabase.table(DRAFT_ASSET_STORE).put({
          key: asset.storageKey,
          blob: asset.file,
          name: asset.file.name,
          type: asset.file.type,
        })
      } else if (!asset.saved) {
        await draftDatabase.table(DRAFT_ASSET_STORE).delete(asset.storageKey)
      }
    }
  } catch (error) {
    ElMessage.warning('本地草稿保存失败，请及时备份草稿')
    console.warn('保存本地草稿失败:', error)
  }
}

function getMaterialPackageAssets() {
  return [
    kv.value,
    ...materials.value.flatMap(material => [
      material.detail,
      material.curve,
      material.icon,
      material.rerun,
    ]),
    ...(hasAsset(activityStore.value.image) ? [activityStore.value.image] : []),
    ...getConfiguredPackPages().map(page => page.image),
    ...getConfiguredCultivationPages().flatMap(page => [page.image, page.portrait]),
  ].filter(hasAsset)
}

function getArchiveFileName(prefix, includeTime = false) {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const timestamp = includeTime ? `${month}${day}${hour}${minute}` : `${year}${month}${day}`
  return `${prefix}-${timestamp}.zip`
}

async function downloadScript(platform) {
  if (downloadingScript.value) return
  downloadingScript.value = true
  try {
    const { buildScriptArchive } = await import('/src/utils/logicalByte/yieldPptScripts.js')
    const archive = await buildScriptArchive(platform)
    saveAs(archive, `收益速览PPT组装脚本-${platform}.zip`)
  } catch (error) {
    console.error('下载脚本失败', error)
    ElMessage.error('下载脚本失败，请刷新页面后重试')
  } finally {
    downloadingScript.value = false
  }
}

function buildMaterialPackageReadme() {
  return [
    '收益速览素材包',
    '',
    '包内包含分页配置、制图素材和本期使用的上传图片。',
    '从工作台「下载脚本」选择 Windows 或 macOS。解压脚本包，将专用 PPT 模板和本素材包 ZIP 放在启动文件旁。',
    'macOS 版自动读取包内活动头图，Windows 版请手动替换。',
    ...rows.value.map(row => [row.label, row.detail, ...row.tasks.map(t => t.label + ' ' + t.status)].join(' · ')),
    ...reviewNotes.value,
    '',
    `导出时间: ${new Date().toLocaleString('zh-CN')}`,
  ].join('\n')
}

async function exportMaterialPackage(toDirectory = false) {
  if (isExportingArchive.value) {
    return
  }

  try {
    isExportingArchive.value = true
    await ensureMaterialSupplementalImages()
    await saveDraft()
    if (!await confirmPackage()) return
    const zip = new JSZip()
    zip.file(MANIFEST_FILE_NAME, `${JSON.stringify(buildManifest(), null, 2)}\n`)
    zip.file('README.txt', buildMaterialPackageReadme())

    for (const asset of getMaterialPackageAssets()) {
      const file = await getAssetFile(asset)
      if (!file || zip.file(asset.path)) throw new Error('素材文件缺失或重名：' + asset.path)
      zip.file(asset.path, file)
    }

    const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    const name = getArchiveFileName('收益速览素材包', true)
    if (toDirectory) {
      const directory = issueDirectoryHandle.value
      let filename = name
      for (let i = 2; ; i++) {
        try {
          await directory.getFileHandle(filename)
          filename = name.replace('.zip', `-${i}.zip`)
        } catch (error) {
          if (error.name !== 'NotFoundError') throw error
          break
        }
      }
      await writeDirectoryFile(filename, archive)
      ElMessage.success(`已保存至 ${directory.name}/${filename}`)
    } else {
      saveAs(archive, name)
      ElMessage.success('已下载 ' + name)
    }
  } catch (error) {
    console.error('导出素材包失败:', error)
    ElMessage.error(error?.message || '导出素材包失败')
  } finally {
    isExportingArchive.value = false
  }
}

function openDraftImport() {
  draftFileInputRef.value?.click()
}

async function exportDraftArchive() {
  try {
    await saveDraft()
    const zip = new JSZip()
    const assets = []

    for (const asset of getAllAssets()) {
      const file = await getAssetFile(asset)
      if (!file) {
        continue
      }
      const extension = getAssetExtension(file)
      const archivePath = `draft-assets/${asset.storageKey}${extension}`
      zip.file(archivePath, file)
      assets.push({
        storageKey: asset.storageKey,
        archivePath,
        name: file.name,
        type: file.type,
      })
    }

    zip.file('yield-overview-draft.json', JSON.stringify({
      version: 1,
      draft: createDraftSnapshot(),
      assets,
    }, null, 2))
    const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    saveAs(archive, getArchiveFileName('收益速览草稿'))
    ElMessage.success('草稿备份已导出')
  } catch (error) {
    console.error('导出草稿备份失败:', error)
    ElMessage.error(error?.message || '导出草稿备份失败')
  }
}

async function importDraftArchive(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file || isImportingDraft.value) {
    return
  }

  try {
    isImportingDraft.value = true
    let draft = null
    let assets = []
    let zip = null

    if (/\.zip$/i.test(file.name)) {
      zip = await JSZip.loadAsync(file, { checkCRC32: true })
      const draftEntry = zip.file('yield-overview-draft.json')
      if (!draftEntry) {
        const entry = zip.file(MANIFEST_FILE_NAME)
        if (!entry) throw new Error('未找到收益速览草稿或素材清单')
        const manifest = JSON.parse(await entry.async('text'))
        if (![2, 3].includes(manifest?.materials?.length) || !Array.isArray(manifest.materials)) {
          throw new Error('素材包应包含 2～3 组材料')
        }
        if (!window.confirm(`导入 ${file.name} 会替换当前清单。原图将受保护，批量生成会跳过这些图片。继续吗？`)) return
        await hydrateManifest(manifest, zip)
        rememberOriginals()
        await saveDraft()
        errors.value = []
        ElMessage.success('素材包已导入')
        return
      }
      const archive = JSON.parse(await draftEntry.async('text'))
      draft = archive?.draft
      assets = Array.isArray(archive?.assets) ? archive.assets : []
    } else {
      draft = JSON.parse(await file.text())
    }

    if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
      throw new Error('草稿格式无效')
    }

    if (zip) {
      for (const asset of assets) {
        const entry = zip.file(asset.archivePath)
        if (!entry || typeof asset.storageKey !== 'string') {
          continue
        }
        const blob = await entry.async('blob')
        await draftDatabase.table(DRAFT_ASSET_STORE).put({
          key: asset.storageKey,
          blob,
          name: asset.name || 'image.png',
          type: asset.type || blob.type || 'image/png',
        })
      }
    }

    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    await restoreDraft()
    rememberOriginals()
    await saveDraft()
    ElMessage.success('草稿已恢复')
  } catch (error) {
    console.error('导入草稿失败:', error)
    ElMessage.error(error?.message || '导入草稿失败')
  } finally {
    isImportingDraft.value = false
  }
}

function addMaterial() {
  if (materialLimitReached.value) {
    return
  }
  materials.value.push(createMaterial(materials.value.length + 1))
}

function removeMaterial(index) {
  if (materials.value.length <= 2) {
    return
  }
  materials.value.splice(index, 1)
  renumberMaterials()
}

function addPackPage() {
  packPages.value.push(createPackPage(packPages.value.length + 1))
}

function copyPackPage(index) {
  const source = packPages.value[index]
  if (!source) {
    return
  }

  const copy = createPackPage(index + 2)
  copy.title = source.title
  copy.caption = source.caption
  copy.selectedPackIds = [...source.selectedPackIds]
  copy.packColumns = { ...source.packColumns }
  Object.assign(copy.image, {
    file: source.image.file, saved: source.image.saved, signature: source.image.signature,
    origin: source.image.origin, invalid: source.image.invalid,
  })
  if (copy.image.file) updateAssetPath(copy.image, copy.image.file)
  packPages.value.splice(index + 1, 0, copy)
  packPages.value.forEach((page, pageIndex) => renameAssetIndex(page.image, `pack-page-${pageIndex + 1}`))
}

function movePackPage(index, direction) {
  const destination = index + direction
  if (destination < 0 || destination >= packPages.value.length) {
    return
  }

  const next = [...packPages.value]
  ;[next[index], next[destination]] = [next[destination], next[index]]
  packPages.value = next
  packPages.value.forEach((page, pageIndex) => renameAssetIndex(page.image, `pack-page-${pageIndex + 1}`))
}

function removePackPage(index) {
  if (packPages.value.length <= 1) {
    packPages.value = [createPackPage(1)]
    return
  }

  packPages.value.splice(index, 1)
  packPages.value.forEach((page, pageIndex) => {
    renameAssetIndex(page.image, `pack-page-${pageIndex + 1}`)
  })
}

function addCultivationPage() {
  cultivationPages.value.push(createCultivationPage(cultivationPages.value.length + 1))
}

function copyCultivationPage(index) {
  const source = cultivationPages.value[index]
  if (!source) {
    return
  }

  const copy = createCultivationPage(index + 2)
  copy.operatorId = source.operatorId
  copy.operatorNames = source.operatorNames
  copy.caption = source.caption
  Object.assign(copy.image, {
    file: source.image.file, saved: source.image.saved, signature: source.image.signature,
    origin: source.image.origin, invalid: source.image.invalid,
  })
  if (copy.image.file) updateAssetPath(copy.image, copy.image.file)
  copy.portrait.file = source.portrait.file
  if (copy.portrait.file) updateAssetPath(copy.portrait, copy.portrait.file)
  copy.portrait.saved = source.portrait.saved
  cultivationPages.value.splice(index + 1, 0, copy)
  cultivationPages.value.forEach((page, pageIndex) => {
    renameAssetIndex(page.image, `cultivation-${pageIndex + 1}`)
    renameAssetIndex(page.portrait, `cultivation-${pageIndex + 1}-portrait`)
  })
  void refreshCultivationPagePortrait(copy)
}

function moveCultivationPage(index, direction) {
  const destination = index + direction
  if (destination < 0 || destination >= cultivationPages.value.length) {
    return
  }

  const next = [...cultivationPages.value]
  ;[next[index], next[destination]] = [next[destination], next[index]]
  cultivationPages.value = next
  cultivationPages.value.forEach((page, pageIndex) => {
    renameAssetIndex(page.image, `cultivation-${pageIndex + 1}`)
    renameAssetIndex(page.portrait, `cultivation-${pageIndex + 1}-portrait`)
  })
}

function removeCultivationPage(index) {
  if (cultivationPages.value.length <= 1) {
    const removedPage = cultivationPages.value[0]
    if (removedPage) {
      clearCultivationPagePortraitUrl(removedPage.id)
      setCultivationPortraitMissing(removedPage.id, false)
    }
    cultivationPages.value = [createCultivationPage(1)]
    return
  }

  const [removedPage] = cultivationPages.value.splice(index, 1)
  if (removedPage) {
    clearCultivationPagePortraitUrl(removedPage.id)
    setCultivationPortraitMissing(removedPage.id, false)
  }
  cultivationPages.value.forEach((page, pageIndex) => {
    renameAssetIndex(page.image, `cultivation-${pageIndex + 1}`)
    renameAssetIndex(page.portrait, `cultivation-${pageIndex + 1}-portrait`)
  })
}

function renameAssetIndex(asset, stem) {
  const extension = asset.path.match(/\.[a-z0-9]+$/i)?.[0] || '.png'
  asset.path = `${ASSET_FOLDER_NAME}/${stem}${extension}`
}

async function chooseIssueDirectory() {
  if (!isDirectoryApiAvailable.value) {
    ElMessage.error('请在 Chrome 或 Edge 中打开本页以选择期号目录')
    return
  }

  try {
    const directory = await window.showDirectoryPicker({ mode: 'readwrite' })
    issueDirectoryHandle.value = directory
    issueDirectoryName.value = directory.name
    ElMessage.success(`已选择 ${directory.name}`)
  } catch (error) {
    if (error?.name !== 'AbortError') {
      console.error('选择期号目录失败:', error)
      ElMessage.error(error?.message || '选择期号目录失败')
    }
  }
}

async function loadManifest() {
  if (!issueDirectoryHandle.value || isLoadingManifest.value) {
    return
  }

  try {
    isLoadingManifest.value = true
    const fileHandle = await issueDirectoryHandle.value.getFileHandle(MANIFEST_FILE_NAME)
    const file = await fileHandle.getFile()
    const manifest = JSON.parse(await file.text())
    await hydrateManifest(manifest)
    rememberOriginals()
    await saveDraft()
    ElMessage.success('已读取本期清单')
  } catch (error) {
    if (error?.name === 'NotFoundError') {
      ElMessage.warning(`目录中没有 ${MANIFEST_FILE_NAME}`)
    } else {
      console.error('读取本期清单失败:', error)
      ElMessage.error(error?.message || '读取本期清单失败')
    }
  } finally {
    isLoadingManifest.value = false
  }
}

async function hydrateManifest(manifest, zip = null) {
  eventKey.value = String(manifest?.eventKey || '')
  kv.value = createSavedAsset(manifest?.activityKv, `${ASSET_FOLDER_NAME}/activity-kv.png`)
  hideCultivationSkillIconColumn.value = manifest?.cultivationOptions?.hideSkillIconColumn === true

  const restoredMaterials = Array.isArray(manifest?.materials)
    ? manifest.materials.slice(0, 3).map((material, index) => ({
      title: String(material?.title || ''),
      seriesId: resolveMaterialSeriesId(material?.seriesId, material?.title),
      rerunEventKey: String(material?.rerunEventKey || ''),
      averageStage: normalizeMaterialAverageStage(material?.averageStage),
      detail: createSavedAsset(material?.detailImage, `${ASSET_FOLDER_NAME}/material-${index + 1}-detail.png`),
      curve: createSavedAsset(material?.curveImage, `${ASSET_FOLDER_NAME}/material-${index + 1}-curve.png`),
      icon: createSavedAsset(material?.iconImage, `${ASSET_FOLDER_NAME}/material-${index + 1}-icon.png`),
      rerun: createSavedAsset(material?.rerunImage, `${ASSET_FOLDER_NAME}/material-${index + 1}-rerun.png`),
    }))
    : []
  materials.value = restoredMaterials.length >= 2 ? restoredMaterials : [createMaterial(1), createMaterial(2)]

  activityStore.value = {
    title: String(manifest?.activityStore?.title || '活动商店'),
    sourceId: String(manifest?.activityStore?.sourceId || ''),
    sourceName: manifest?.activityStore?.sourceName ?? (manifest?.activityStore?.sourceId && manifest.activityStore.title !== '活动商店' ? manifest.activityStore.title : ''),
    columnLimit: normalizeActivityStoreColumnLimit(manifest?.activityStore?.columnLimit),
    image: createSavedAsset(manifest?.activityStore?.image, `${ASSET_FOLDER_NAME}/activity-store.png`),
  }

  packPages.value = Array.isArray(manifest?.packPages)
    ? manifest.packPages.map((page, index) => ({
      title: String(page?.title || '礼包性价比 - 活动礼包'),
      caption: String(page?.caption || ''),
      selectedPackIds: Array.isArray(page?.selectedPackIds) ? page.selectedPackIds.map(getPackId) : [],
      packColumns: normalizePackColumns(page?.packColumns),
      image: createSavedAsset(page?.image, `${ASSET_FOLDER_NAME}/pack-page-${index + 1}.png`),
    }))
    : []

  cultivationPages.value = Array.isArray(manifest?.cultivationPages)
    ? manifest.cultivationPages.map((page, index) => ({
      operatorId: resolveCultivationOperatorId(
        page,
        Array.isArray(page?.operators) ? page.operators[0] : '',
      ),
      operatorNames: Array.isArray(page?.operators) ? page.operators.join('、') : '',
      caption: String(page?.caption || ''),
      image: createSavedAsset(page?.image, `${ASSET_FOLDER_NAME}/cultivation-${index + 1}.png`),
      portrait: createSavedAsset(page?.portraitImage, `${ASSET_FOLDER_NAME}/cultivation-${index + 1}-portrait.png`),
    }))
    : []

  activityStore.value.image.storageKey = 'activity-store'
  materials.value.forEach((material, index) => {
    material.detail.storageKey ||= `material-${index + 1}-detail`
    material.curve.storageKey ||= `material-${index + 1}-curve`
    material.icon.storageKey ||= `material-${index + 1}-icon`
    material.rerun.storageKey ||= `material-${index + 1}-rerun`
  })
  packPages.value.forEach(page => {
    page.id ||= createDraftKey('pack-page')
    page.selectedPackIds = Array.isArray(page.selectedPackIds) ? page.selectedPackIds.map(getPackId) : []
    page.packColumns = normalizePackColumns(page.packColumns)
    page.image.storageKey ||= createDraftKey('pack-image')
  })
  cultivationPages.value.forEach(page => {
    page.id ||= createDraftKey('cultivation-page')
    page.image.storageKey ||= createDraftKey('cultivation-image')
    page.portrait.storageKey ||= createDraftKey('cultivation-portrait')
  })

  if (packPages.value.length === 0) {
    packPages.value = [createPackPage(1)]
  }
  if (cultivationPages.value.length === 0) {
    cultivationPages.value = [createCultivationPage(1)]
  }

  if (selectedActivityStore.value) activityStore.value.sourceId = selectedActivityStore.value.id
  await restoreManifestAssetFiles(zip)
  await Promise.all(cultivationPages.value.map(refreshCultivationPagePortrait))
}

function createSavedAsset(path, fallbackPath) {
  const asset = createImageAsset({
    path: typeof path === 'string' && path ? path : fallbackPath,
  })
  asset.saved = typeof path === 'string' && Boolean(path)
  return asset
}

async function restoreManifestAssetFiles(zip) {
  if (!zip && !issueDirectoryHandle.value) {
    return
  }

  for (const asset of getAllAssets()) {
    if (!asset.saved || asset.file) {
      continue
    }

    try {
      if (zip) {
        const entry = zip.file(asset.path)
        if (!entry) throw new Error('素材包缺少图片')
        const name = asset.path.split('/').pop()
        const type = /\.avif$/i.test(name) ? 'image/avif' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'image/png'
        asset.file = new File([await entry.async('uint8array')], name, { type })
      } else {
        asset.file = await readIssueFile(asset.path)
      }
    } catch (error) {
      asset.saved = false
      console.warn(`读取期号图片失败: ${asset.path}`, error)
    }
  }
}

async function saveManifest() {
  if (!canSave.value || isSaving.value) {
    ElMessage.warning('请先选择本地目录')
    return
  }

  try {
    isSaving.value = true
    await ensureMaterialSupplementalImages()
    if (!await confirmPackage()) return
    await writeAllAssets()
    const manifest = buildManifest()
    await writeDirectoryFile(MANIFEST_FILE_NAME, `${JSON.stringify(manifest, null, 2)}\n`)
    await saveDraft()
    ElMessage.success(`已写入 ${MANIFEST_FILE_NAME}`)
  } catch (error) {
    console.error('写入本期清单失败:', error)
    ElMessage.error(error?.message || '写入本期清单失败')
  } finally {
    isSaving.value = false
  }
}

function buildManifest() {
  return {
    version: 3,
    kind: 'yield-overview-material-package',
    eventKey: eventKey.value,
    activityKv: hasAsset(kv.value) ? kv.value.path : '',
    reviewNotes: [
      ...summary.value.pending.map(t => t.name + ' · ' + t.status),
      ...reviewNotes.value,
    ],
    materials: materials.value.map((material, index) => ({
      title: material.title.trim(),
      seriesId: material.seriesId,
      rerunEventKey: material.rerunEventKey,
      averageStage: normalizeMaterialAverageStage(material.averageStage),
      detailImage: hasAsset(material.detail) ? material.detail.path : '',
      curveImage: hasAsset(material.curve) ? material.curve.path : '',
      iconImage: hasAsset(material.icon) ? material.icon.path : '',
      rerunImage: hasAsset(material.rerun) ? material.rerun.path : '',
      totalDemand: getTotalR3MaterialDemand(getMaterialDemandItemId(material)),
      recentDemand: getMaterialDemandSummary(index)?.recentDemand || 0,
      monthlyDemand: getMaterialDemandSummary(index)?.monthlyDemand || [],
      summaryText: getMaterialSummaryText(material, index),
      rerun: materialReruns.value[index],
    })),
    activityStore: {
      title: activityStore.value.title.trim(),
      sourceId: selectedActivityStore.value?.id ?? activityStore.value.sourceId,
      sourceName: activityStore.value.sourceName || '',
      columnLimit: activityStore.value.columnLimit,
      image: hasAsset(activityStore.value.image) ? activityStore.value.image.path : '',
    },
    packPages: getConfiguredPackPages().map(page => ({
      title: page.title.trim(),
      caption: page.caption.trim(),
      image: hasAsset(page.image) ? page.image.path : '',
      selectedPackIds: page.selectedPackIds,
      packColumns: getPackColumnMap(page),
    })),
    cultivationPages: getConfiguredCultivationPages().map(page => ({
      operatorId: page.operatorId,
      operators: getCultivationPageOperatorNames(page),
      caption: page.caption.trim(),
      image: hasAsset(page.image) ? page.image.path : '',
      portraitImage: hasAsset(page.portrait) ? page.portrait.path : '',
    })),
    cultivationOptions: {
      hideSkillIconColumn: hideCultivationSkillIconColumn.value,
    },
  }
}

async function writeAllAssets() {
  for (const asset of getMaterialPackageAssets()) {
    await writeAsset(asset)
  }
}

async function writeAsset(asset) {
  if (!asset.file) {
    if (!asset.saved) {
      throw new Error(`缺少素材：${asset.path}`)
    }
    return
  }

  const pathParts = asset.path.split('/').filter(Boolean)
  const filename = pathParts.pop()
  let directory = issueDirectoryHandle.value
  for (const part of pathParts) {
    directory = await directory.getDirectoryHandle(part, { create: true })
  }

  const fileHandle = await directory.getFileHandle(filename, { create: true })
  const stream = await fileHandle.createWritable()
  await stream.write(asset.file)
  await stream.close()
  asset.saved = true
}

async function writeDirectoryFile(filename, content) {
  const fileHandle = await issueDirectoryHandle.value.getFileHandle(filename, { create: true })
  const stream = await fileHandle.createWritable()
  await stream.write(content)
  await stream.close()
}

onMounted(async () => {
  await restoreDraft()
  isDraftReady.value = true
  window.addEventListener('pagehide', flushDraftSave)
  stopCharacterDataSubscription = subscribeLogicalByteCharacterData(() => {
    refreshCultivationCharacterData()
  })
  await Promise.all([refreshMaterialStageData(), loadPacks(), loadActivityStores(), refreshCultivationData()])
  rememberOriginals()
})

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', flushDraftSave)
  stopRequested.value = true
  stopCharacterDataSubscription()
  flushDraftSave()
  closeImagePreview()
  releaseCultivationPortraits()
})
</script>

<template>
  <main class="yield-ppt-console">
    <header class="yield-ppt-header">
      <div>
        <p>LogicalByte</p>
        <h1>收益速览本期清单</h1>
      </div>
      <div class="workflow-tools" :inert="busy || !isDraftReady">
        <v-btn variant="text" prepend-icon="mdi-file-import-outline" @click="openDraftImport">导入草稿或素材包</v-btn>
        <v-btn variant="text" prepend-icon="mdi-content-save-outline" @click="exportDraftArchive">备份草稿</v-btn>
        <v-btn variant="tonal" color="primary" to="/lb/yield-overview">单独制作养成表</v-btn>
      </div>
    </header>

    <section class="yield-ppt-section">
      <div class="yield-ppt-section-heading">
        <div class="issue-select">
          <h2>本期活动</h2>
          <el-select :model-value="currentEvent?.key" filterable :loading="dataLoading" :disabled="busy || dataLoading"
            placeholder="选择活动" @change="fillEvent">
            <el-option v-for="(event, index) in eventOptions" :key="event.key" :value="event.key"
              :label="[index === 0 ? '最新' : '', event.name, event.day].filter(Boolean).join(' · ')" />
          </el-select>
          <v-btn variant="text" size="small" :disabled="busy || dataLoading" @click="refreshMaterialStageData">刷新关卡</v-btn>
        </div>
        <div>
          <v-btn v-if="progress" size="small" variant="tonal" @click="stopRequested = true">完成当前图后停止</v-btn>
          <template v-else>
            <v-btn variant="outlined" :loading="checking" :disabled="busy || dataLoading" @click="runWorkflow('check')">一键检查</v-btn>
            <v-btn color="primary" :disabled="busy || dataLoading || !summary.missing.length" @click="runWorkflow('missing')">
              一键生成缺图（{{ summary.missing.length }}）
            </v-btn>
            <v-btn variant="tonal" :disabled="busy || dataLoading || !summary.rebuild.length" @click="runWorkflow('all')">重新生成自动图</v-btn>
            <v-btn variant="tonal" color="primary" prepend-icon="mdi-download" :disabled="busy || dataLoading" @click="exportMaterialPackage()">下载素材包</v-btn>
            <v-menu location="bottom end">
              <template #activator="{ props }">
                <v-btn v-bind="props" variant="text" append-icon="mdi-chevron-down" :loading="downloadingScript">下载脚本</v-btn>
              </template>
              <v-list density="compact" aria-label="下载 PPT 组装脚本">
                <v-list-item prepend-icon="mdi-microsoft-windows" title="Windows" subtitle="需要桌面版 PowerPoint" @click="downloadScript('Windows')" />
                <v-list-item prepend-icon="mdi-apple" title="macOS" subtitle="需要 Python 3.9 或更高版本" @click="downloadScript('macOS')" />
              </v-list>
            </v-menu>
          </template>
        </div>
      </div>
      <v-progress-linear :model-value="100 * summary.ready / (summary.total || 1)" :indeterminate="busy || dataLoading" color="primary" />
      <div class="workflow-body">
        <div v-if="progress" class="workflow-info" aria-live="polite">{{ progress }}</div>
        <div v-if="errors.length" role="alert" class="workflow-errors">
          <div v-for="message in errors" :key="message">{{ message }}</div>
        </div>
        <div class="workflow-list">
          <div v-for="row in rows.filter(item => item.id !== 'activity-kv')" :key="row.id" class="workflow-row">
            <button type="button" :id="'check-' + row.id" class="workflow-link" :disabled="busy && !checking" @click="goTo(row.id)">
              {{ row.label }} <v-icon size="14">mdi-arrow-down</v-icon>
              <small>{{ row.detail }}</small>
            </button>
            <div class="workflow-tools">
              <button v-for="task in row.tasks.filter(item => !item.optional)" :key="task.asset.storageKey" type="button" class="workflow-file"
                :class="{ ready: task.ready, optional: task.optional }"
                :title="task.asset.file ? '查看图片 · ' + task.asset.file.name : task.hint || '前往编辑'"
                :disabled="busy" @click="task.asset.file ? openImagePreview(task.name, task.asset) : goTo(row.id)">
                <v-icon size="15">{{ task.ready ? 'mdi-check-circle-outline' : task.optional ? 'mdi-minus' : 'mdi-alert-circle-outline' }}</v-icon>
                {{ task.label }} · {{ task.status }}
                <small v-if="task.asset.file">{{ task.asset.file.name }}</small>
              </button>
            </div>
          </div>
        </div>
        <div v-if="isDirectoryApiAvailable" class="workflow-tools issue-directory">
          <v-btn size="small" variant="text" prepend-icon="mdi-folder-open-outline" :disabled="busy" @click="chooseIssueDirectory">
            {{ issueDirectoryName || '选择目录' }}
          </v-btn>
          <template v-if="issueDirectoryHandle">
            <v-btn size="small" variant="text" :disabled="busy || dataLoading" @click="loadManifest">读取清单</v-btn>
            <v-btn size="small" variant="text" :disabled="busy || !canSave || dataLoading" @click="saveManifest">写入清单和图片</v-btn>
            <v-btn size="small" color="primary" variant="tonal" :disabled="busy || dataLoading" @click="exportMaterialPackage(true)">保存素材包到目录</v-btn>
          </template>
        </div>
      </div>
    </section>

    <div :inert="busy || !isDraftReady">
      <section id="activity-kv" class="yield-ppt-section" tabindex="-1">
        <div class="yield-ppt-section-heading">
          <h2>左下角活动头图</h2>
          <div>
            <input ref="kvInput" hidden type="file" accept="image/png,image/jpeg,image/avif" @change="selectAsset(kv, $event)">
            <span v-if="kv.invalid" class="workflow-errors">{{ kv.invalid }}</span>
            <button v-if="kv.file" type="button" class="workflow-link" @click="openImagePreview('左下角活动头图', kv)">{{ kv.file.name }}</button>
            <v-btn size="small" color="primary" variant="tonal" @click="kvInput.click()">{{ kv.file ? '更换头图' : '上传头图' }}</v-btn>
            <v-btn v-if="kv.file" size="small" variant="text" @click="resetAsset(kv)">移除</v-btn>
          </div>
        </div>
      </section>

      <input ref="imageInput" type="file" hidden accept="image/png,image/jpeg" @change="selectAsset(uploadTarget, $event)">
      <input
        ref="draftFileInputRef"
        class="yield-ppt-hidden-input"
        type="file"
        accept=".zip,.json,application/zip,application/json"
        @change="importDraftArchive"
      >

      <section class="yield-ppt-section">
        <div class="yield-ppt-section-heading">
          <h2>材料</h2>
          <v-btn
            size="small"
            variant="text"
            :disabled="materialLimitReached"
            title="增加第 3 组材料"
            @click="addMaterial">添加第 3 组材料</v-btn>
        </div>
        <div class="yield-ppt-rows">
          <div v-for="(material, index) in materials" :key="index" :id="`material-${index}`" tabindex="-1" class="yield-ppt-row yield-ppt-material-row">
            <label>
              <span>材料</span>
              <select v-model="material.seriesId" @change="selectMaterialSeries(material)">
                <option value="">选择材料</option>
                <option v-for="option in materialOptions" :key="option.id" :value="option.id">
                  {{ option.name }}
                </option>
              </select>
            </label>
            <label>
              <span>标题</span>
              <input v-model.trim="material.title" type="text" :placeholder="`材料 ${index + 1}`">
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(material.detail) }">
              <span>详情图</span>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="material.detail.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(material.detail)">
                  {{ material.detail.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="materialDataLoading || !material.seriesId"
                  title="预览详情图"
                  @click="openMaterialPreview(index)">预览</v-btn>
                <v-btn
                  size="small"
                  variant="tonal" color="primary"
                  :disabled="materialDataLoading || !material.seriesId || getMaterialStageRows(material).length === 0"
                  :title="materialDataLoading ? '正在刷新材料数据' : '按当前关卡数据生成详情图'"
                  @click="runWorkflow('single', material.detail)">生成</v-btn>
              </div>
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(material.curve) }">
              <span>需求曲线</span>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="material.curve.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(material.curve)">
                  {{ material.curve.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!getMaterialDemandSummary(index)"
                  title="预览近一年月度需求曲线"
                  @click.stop="openMaterialCurvePreview(index)">预览</v-btn>
                <v-btn
                  size="small"
                  variant="tonal" color="primary"
                  :disabled="!getMaterialDemandSummary(index)"
                  title="生成近一年月度需求曲线"
                  @click.stop="runWorkflow('single', material.curve)">生成</v-btn>
              </div>
              <div v-if="getMaterialDemandSummary(index)" class="yield-ppt-material-demand-summary">
                <span>总需求 <strong>{{ formatMaterialDemandCount(getMaterialDemandSummary(index).totalDemand) }}</strong></span>
                <span>近一年 <strong>{{ formatMaterialDemandCount(getMaterialDemandSummary(index).recentDemand) }}</strong></span>
                <v-btn
                  icon="mdi-content-copy"
                  size="x-small"
                  variant="text"
                  title="复制需求文本"
                  @click.stop="copyMaterialDemandSummary(getMaterialDemandSummary(index))"
                />
              </div>
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(material.rerun) }">
              <span>复刻条</span>
              <select
                v-model="material.rerunEventKey"
                :disabled="!material.seriesId"
              >
                <option value="">自动匹配未来最近复刻</option>
                <option
                  v-for="option in materialRerunOptions[index]"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </option>
              </select>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="material.rerun.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(material.rerun)">
                  {{ material.rerun.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!hasAsset(material.rerun)"
                  title="预览当前复刻条图片"
                  @click.stop="openImagePreview('复刻条图片', material.rerun)">查看成图</v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!materialReruns[index]"
                  title="预览当前匹配的复刻条"
                  @click.stop="openMaterialRerunPreview(index)">预览</v-btn>
                <v-btn
                  size="small"
                  variant="tonal" color="primary"
                  :disabled="!materialReruns[index]"
                  title="按当前匹配活动生成复刻条"
                  @click.stop="runWorkflow('single', material.rerun)">生成</v-btn>
              </div>
              <small v-if="materialReruns[index]" class="yield-ppt-material-rerun-match">
                匹配：{{ materialReruns[index].name }}
              </small>
              <small v-else-if="material.seriesId" class="yield-ppt-material-rerun-empty">
                暂无复刻
              </small>
            </label>
            <div v-if="material.seriesId" class="yield-ppt-material-average-editor">
              <div class="yield-ppt-material-average-heading">
                <div>
                  <span>平均收益</span>
                  <small>{{ getMaterialAverageStageSource(material) }}</small>
                </div>
                <v-btn
                  size="x-small"
                  variant="text"
                  :disabled="!hasMaterialAverageStageOverride(material)"
                  title="恢复自动平均收益"
                  @click="resetMaterialAverageStage(material)">恢复自动</v-btn>
              </div>
              <div class="yield-ppt-material-average-fields">
                <label>
                  <span>主产物掉率 (%)</span>
                  <input
                    :value="getMaterialAverageInputValue(material, 'knockRating')"
                    type="number"
                    step="any"
                    @input="updateMaterialAverageField(material, 'knockRating', $event)"
                  >
                </label>
                <label>
                  <span>期望理智</span>
                  <input
                    :value="getMaterialAverageInputValue(material, 'apExpect')"
                    type="number"
                    step="any"
                    @input="updateMaterialAverageField(material, 'apExpect', $event)"
                  >
                </label>
                <label>
                  <span>综合收益率 (%)</span>
                  <input
                    :value="getMaterialAverageInputValue(material, 'stageEfficiency')"
                    type="number"
                    step="any"
                    @input="updateMaterialAverageField(material, 'stageEfficiency', $event)"
                  >
                </label>
                <label>
                  <span>T4材料效率 (%)</span>
                  <input
                    :value="getMaterialAverageInputValue(material, 'leT4Efficiency')"
                    type="number"
                    step="any"
                    @input="updateMaterialAverageField(material, 'leT4Efficiency', $event)"
                  >
                </label>
                <label>
                  <span>T3材料效率 (%)</span>
                  <input
                    :value="getMaterialAverageInputValue(material, 'leT3Efficiency')"
                    type="number"
                    step="any"
                    @input="updateMaterialAverageField(material, 'leT3Efficiency', $event)"
                  >
                </label>
              </div>
            </div>
            <div class="yield-ppt-row-actions">
              <v-btn
                v-if="materials.length > 2"
                icon="mdi-close"
                size="small"
                variant="text"
                title="移除材料"
                @click="removeMaterial(index)"
              />
            </div>
            <small>{{ material.detail.path }} · {{ material.curve.path }}</small>
          </div>
        </div>
      </section>

      <section class="yield-ppt-section">
        <div class="yield-ppt-section-heading">
          <h2>活动商店</h2>
        </div>
        <div class="yield-ppt-rows">
          <div id="activity-store" tabindex="-1" class="yield-ppt-row yield-ppt-store-row">
            <label>
              <span>标题</span>
              <input v-model.trim="activityStore.title" type="text">
            </label>
            <label class="yield-ppt-activity-source">
              <span>{{ !activityStoreLoading && !activityStoreList.length ? '暂无商店数据' : '活动商店数据' }}</span>
              <div class="yield-ppt-file-control">
                <el-select
                  :model-value="selectedActivityStore?.id || ''"
                  clearable
                  filterable
                  :loading="activityStoreLoading"
                  placeholder="选择一图流活动商店"
                  @change="selectActivityStoreSource($event)"
                >
                  <el-option
                    v-for="activity in activityStoreList"
                    :key="activity.id"
                    :label="activity.actName || `活动商店 ${Number(activity.id) + 1}`"
                    :value="activity.id"
                  />
                </el-select>
                <v-btn
                  size="small"
                  variant="text"
                  :loading="activityStoreLoading"
                  title="刷新活动商店数据"
                  @click="loadActivityStores({ notify: true })">刷新</v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!selectedActivityStore"
                  title="预览活动商店图"
                  @click="openActivityStorePreview">预览</v-btn>
                <v-btn
                  size="small"
                  variant="tonal" color="primary"
                  :disabled="!selectedActivityStore || activityStoreLoading"
                  title="生成活动商店图"
                  @click="runWorkflow('single', activityStore.image)">生成</v-btn>
              </div>
            </label>
            <label class="yield-ppt-store-columns">
              <span>每行列数</span>
              <v-btn-toggle v-model="activityStore.columnLimit" mandatory color="primary" density="compact">
                <v-btn :value="5">5 列</v-btn>
                <v-btn :value="6">6 列</v-btn>
                <v-btn :value="7">7 列</v-btn>
                <v-btn :value="8">8 列</v-btn>
              </v-btn-toggle>
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(activityStore.image) }">
              <span>商店图</span>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="activityStore.image.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(activityStore.image)">
                  {{ activityStore.image.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!hasAsset(activityStore.image)"
                  title="预览活动商店图"
                  @click="openImagePreview('活动商店图', activityStore.image)">查看成图</v-btn>
              </div>
            </label>
            <small>{{ activityStore.image.path }}</small>
          </div>
        </div>
      </section>

      <section class="yield-ppt-section">
        <div class="yield-ppt-section-heading">
          <h2>礼包分页</h2>
          <div>
            <v-btn
              size="small"
              variant="text"
              :loading="packDataLoading"
              title="刷新礼包数据"
              @click="loadPacks({ notify: true })">刷新</v-btn>
            <v-btn
              size="small"
              variant="text"
              :disabled="packDataLoading"
              title="重新生成全部礼包分页"
              @click="runWorkflow('packs')">重新生成礼包图</v-btn>
            <v-btn size="small" variant="text" title="增加礼包页" @click="addPackPage">添加礼包页</v-btn>
          </div>
        </div>
        <div v-if="packPages.length === 0" class="yield-ppt-empty">未添加礼包页</div>
        <div v-else class="yield-ppt-rows">
          <div v-for="(page, index) in packPages" :key="page.id" :id="`pack-${index}`" tabindex="-1" class="yield-ppt-row yield-ppt-pack-row">
            <label class="yield-ppt-pack-select">
              <span>礼包</span>
              <el-select
                v-model="page.selectedPackIds"
                multiple
                filterable
                clearable
                :loading="packDataLoading"
                placeholder="从礼包性价比数据中选择"
              >
                <el-option
                  v-for="pack in packs"
                  :key="pack.id"
                  :label="getPackLabel(pack)"
                  :value="getPackId(pack.id)"
                />
              </el-select>
            </label>
            <label>
              <span>标题</span>
              <input v-model.trim="page.title" type="text">
            </label>
            <label>
              <span>说明</span>
              <input v-model.trim="page.caption" type="text">
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(page.image) }">
              <span>分页图</span>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="page.image.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(page.image)">
                  {{ page.image.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!hasAsset(page.image)"
                  title="预览当前礼包分页图"
                  @click="openImagePreview('礼包分页图', page.image)">查看成图</v-btn>
              </div>
            </label>
            <div class="yield-ppt-pack-page-tools">
              <v-btn
                size="small"
                variant="text"
                :disabled="getSelectedPacks(page).length === 0"
                title="预览礼包分页"
                @click="openPackPreview(page)">预览</v-btn>
              <v-btn
                size="small"
                variant="tonal" color="primary"
                :disabled="packDataLoading || getSelectedPacks(page).length === 0"
                title="生成礼包分页图"
                @click="runWorkflow('single', page.image)">生成</v-btn>
            </div>
            <ol v-if="page.selectedPackIds.length > 0" class="yield-ppt-selected-pack-list">
              <li v-for="(pack, packIndex) in getSelectedPacks(page)" :key="pack.id">
                <span>{{ packIndex + 1 }}</span>
                <strong>{{ pack.officialName || pack.name }}</strong>
                <div class="yield-ppt-selected-pack-actions">
                  <v-btn-toggle
                    :model-value="getPackColumn(page, pack.id)"
                    mandatory
                    color="primary"
                    density="compact"
                    class="yield-ppt-pack-column-toggle"
                    @update:model-value="setPackColumn(page, pack.id, $event)"
                  >
                    <v-btn value="left" size="x-small">左栏</v-btn>
                    <v-btn value="right" size="x-small">右栏</v-btn>
                  </v-btn-toggle>
                  <v-btn
                    icon="mdi-chevron-up"
                    size="x-small"
                    variant="text"
                    :disabled="packIndex === 0"
                    title="上移礼包"
                    @click="movePackInPage(page, packIndex, -1)"
                  />
                  <v-btn
                    icon="mdi-chevron-down"
                    size="x-small"
                    variant="text"
                    :disabled="packIndex === getSelectedPacks(page).length - 1"
                    title="下移礼包"
                    @click="movePackInPage(page, packIndex, 1)"
                  />
                  <v-btn
                    icon="mdi-close"
                    size="x-small"
                    variant="text"
                    title="移除礼包"
                    @click="removePackFromPage(page, pack.id)"
                  />
                </div>
              </li>
            </ol>
            <div class="yield-ppt-row-actions">
              <v-btn
                icon="mdi-content-copy"
                size="small"
                variant="text"
                title="复制礼包分页"
                @click="copyPackPage(index)"
              />
              <v-btn
                icon="mdi-chevron-up"
                size="small"
                variant="text"
                :disabled="index === 0"
                title="上移礼包分页"
                @click="movePackPage(index, -1)"
              />
              <v-btn
                icon="mdi-chevron-down"
                size="small"
                variant="text"
                :disabled="index === packPages.length - 1"
                title="下移礼包分页"
                @click="movePackPage(index, 1)"
              />
              <v-btn icon="mdi-close" size="small" variant="text" title="移除礼包页" @click="removePackPage(index)" />
            </div>
            <small>{{ page.image.path }}</small>
          </div>
        </div>
      </section>

      <section class="yield-ppt-section">
        <div class="yield-ppt-section-heading">
          <h2>培养成本分页</h2>
          <div class="yield-ppt-cultivation-heading-actions">
            <input ref="characterInput" type="file" hidden accept=".json" @change="importCharacters">
            <v-btn variant="text" size="small" @click="characterInput.click()">导入干员 JSON</v-btn>
            <el-select v-model="batchOperators" multiple filterable clearable collapse-tags placeholder="多选干员">
              <el-option v-for="op in cultivationOperatorOptions" :key="op.charId" :label="op.name" :value="op.charId" />
            </el-select>
            <v-btn variant="tonal" color="primary" size="small" :disabled="!batchOperators.length" @click="addOperators(batchOperators)">批量添加</v-btn>
            <v-switch
              v-model="hideCultivationSkillIconColumn"
              label="隐藏技能/精二图标列"
              color="primary"
              density="compact"
              hide-details
              inset
            />
            <v-btn size="small" variant="text" title="增加培养成本页" @click="addCultivationPage">添加培养页</v-btn>
          </div>
        </div>
        <div v-if="cultivationPages.length === 0" class="yield-ppt-empty">未添加培养成本页</div>
        <div v-else class="yield-ppt-rows">
          <div v-for="(page, index) in cultivationPages" :key="page.id" :id="`cultivation-${index}`" tabindex="-1" class="yield-ppt-row yield-ppt-cultivation-row">
            <label>
              <span>干员</span>
              <el-select
                v-model="page.operatorId"
                filterable
                :loading="cultivationDataLoading"
                placeholder="选择干员"
                @change="selectCultivationOperator(page)"
              >
                <el-option
                  v-for="operator in cultivationOperatorOptions"
                  :key="operator.charId"
                  :label="`${operator.name} · ${operator.rarity} 星`"
                  :value="operator.charId"
                />
              </el-select>
              <div
                v-if="page.operatorId || hasAsset(page.portrait)"
                class="yield-ppt-cultivation-portrait-upload"
              >
                <small>{{ isCultivationPortraitMissing(page) ? '未匹配到立绘，请上传' : '替换立绘（选填）' }}</small>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  @change="selectCultivationPortrait(page, $event)"
                >
              </div>
            </label>
            <label>
              <span>说明</span>
              <input v-model.trim="page.caption" type="text">
            </label>
            <label :class="{ 'yield-ppt-asset-ready': readyAsset(page.image) }">
              <span>分页图</span>
              <div class="yield-ppt-file-control">
                <v-btn size="small" variant="outlined" :title="page.image.file?.name || '上传 PNG 或 JPG'" @click="chooseImage(page.image)">
                  {{ page.image.file ? '替换图' : '上传图' }}
                </v-btn>
                <v-btn
                  size="small"
                  variant="text"
                  :disabled="!hasAsset(page.image)"
                  title="预览当前培养成本图"
                  @click="openImagePreview('培养成本分页图', page.image)">查看成图</v-btn>
              </div>
            </label>
            <div class="yield-ppt-cultivation-page-tools">
              <v-btn
                size="small"
                variant="text"
                :disabled="!getCultivationOperator(page)"
                title="预览培养成本分页"
                @click="openCultivationPreview(page)">预览</v-btn>
              <v-btn
                size="small"
                variant="tonal" color="primary"
                :disabled="cultivationDataLoading || !getCultivationOperator(page)"
                title="生成培养成本分页图"
                @click="runWorkflow('single', page.image)">生成</v-btn>
            </div>
            <div class="yield-ppt-row-actions">
              <v-btn
                icon="mdi-content-copy"
                size="small"
                variant="text"
                title="复制培养成本分页"
                @click="copyCultivationPage(index)"
              />
              <v-btn
                icon="mdi-chevron-up"
                size="small"
                variant="text"
                :disabled="index === 0"
                title="上移培养成本分页"
                @click="moveCultivationPage(index, -1)"
              />
              <v-btn
                icon="mdi-chevron-down"
                size="small"
                variant="text"
                :disabled="index === cultivationPages.length - 1"
                title="下移培养成本分页"
                @click="moveCultivationPage(index, 1)"
              />
              <v-btn icon="mdi-close" size="small" variant="text" title="移除培养成本页" @click="removeCultivationPage(index)" />
            </div>
            <small>{{ page.image.path }}</small>
          </div>
        </div>
      </section>

    </div>

    <div class="material-detail-capture-layer" aria-hidden="true">
      <div
        v-for="(material, index) in materials"
        :key="`material-detail-${index}`"
        :ref="element => setMaterialDetailCaptureRef(index, element)"
        class="material-detail-capture"
      >
        <YieldPptMaterialDetailTable :rows="getMaterialStageRows(material)" />
      </div>
    </div>

    <div class="material-curve-capture-layer" aria-hidden="true">
      <div
        v-for="(material, index) in materials"
        :key="`material-curve-${index}`"
        :ref="element => setMaterialCurveCaptureRef(index, element)"
        class="material-curve-capture"
      >
        <YieldPptMaterialDemandChart
          :points="getMaterialDemandSummary(index)?.monthlyDemand || []"
          :title="getMaterialChartTitle(material)"
        />
      </div>
    </div>

    <div class="material-icon-capture-layer" aria-hidden="true">
      <div
        v-for="(material, index) in materials"
        :key="`material-icon-${index}`"
        :ref="element => setMaterialIconCaptureRef(index, element)"
        class="material-icon-capture"
      >
        <ItemImage
          :item-id="getMaterialDemandSummary(index)?.itemId || ''"
          :size="51"
        />
      </div>
    </div>

    <div class="material-rerun-capture-layer" aria-hidden="true">
      <div
        v-for="(material, index) in materials"
        :key="`material-rerun-${index}`"
        :ref="element => setMaterialRerunCaptureRef(index, element)"
        class="material-rerun-capture"
      >
        <YieldPptMaterialRerunBar :rerun="materialReruns[index]" />
      </div>
    </div>

    <div class="yield-ppt-activity-capture-layer" :style="activityStoreExportStyle" aria-hidden="true">
      <div
        class="store-page yield-ppt-activity-capture-root activity-store-dev-mode activity-store-background-transparent"
        :class="`activity-store-layout-${activityStore.columnLimit}`"
        :style="activityStoreExportStyle"
      >
        <div
          v-for="activity in activityStoreList"
          :key="`activity-capture-${activity.id}`"
          :ref="element => setActivityStoreCaptureRef(activity.id, element)"
          class="act_store_block"
          :data-activity-store-index="activity.id"
        >
          <div
            v-for="(area, areaIndex) in activity.actStoreFormat"
            :key="areaIndex"
            class="activity-store-content"
          >
            <div
              v-for="item in area"
              :key="item.itemId"
              class="activity-store-good"
              :class="`activity-store-good-area-${areaIndex + 1}`"
            >
              <div class="activity-store-good-sprite">
                <div :class="`bg-${item.itemId}`"></div>
              </div>
              <div class="activity-store-good-info">
                <span class="activity-store-good-name">{{ item.itemName }}</span>
                <span
                  class="activity-store-good-efficiency"
                  :class="getActivityStoreColor(item.itemPPR, activity.actPPRBase, activity.actPPRStair)"
                >
                  {{ formatActivityStoreEfficiency(item.itemPPR) }}
                </span>
                <span class="activity-store-good-price">{{ item.itemPrice }}代币</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="yield-ppt-cultivation-capture-layer" aria-hidden="true">
      <div
        v-for="page in cultivationPages"
        :key="`cultivation-capture-${page.id}`"
        :ref="element => setCultivationCaptureRef(page.id, element)"
        class="yield-ppt-cultivation-capture"
      >
          <YieldOverviewChart
            :operator="getCultivationOperator(page)"
            :rows="getCultivationRows(page)"
            :portrait-src="getCultivationPortraitSource(page)"
            :show-portrait-name="false"
            :show-skill-icon-column="!hideCultivationSkillIconColumn"
            @portrait-load="handleCultivationPortraitLoad(page)"
            @portrait-error="handleCultivationPortraitError(page)"
          />
      </div>
    </div>

    <div class="yield-ppt-pack-capture-layer" aria-hidden="true">
      <div
        v-for="page in packPages"
        :key="`pack-capture-${page.id}`"
        :ref="element => setPackCaptureRef(page.id, element)"
        class="yield-ppt-pack-capture pack-efficiency-page pack-hide-countdown pack-no-shadow"
      >
        <PackCardGroup
          :model-value="getSelectedPacks(page)"
          :column-by-pack-id="getPackColumnMap(page)"
          force-expanded
        />
      </div>
    </div>

    <v-dialog v-model="materialPreviewOpen" max-width="960">
      <v-card v-if="materialPreview" class="material-detail-preview-dialog">
        <v-card-title>{{ materialPreview.title || '材料' }}详情图预览</v-card-title>
        <v-card-text>
          <YieldPptMaterialDetailTable :rows="getMaterialStageRows(materialPreview)" />
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="materialCurvePreviewOpen" max-width="1240">
      <v-card v-if="materialCurvePreview" class="material-curve-preview-dialog">
        <v-card-title>{{ materialCurvePreview.title || '材料' }}需求曲线预览</v-card-title>
        <v-card-text>
          <YieldPptMaterialDemandChart
            :points="getMaterialDemandSummary(materialCurvePreviewIndex)?.monthlyDemand || []"
            :title="getMaterialChartTitle(materialCurvePreview)"
          />
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="materialRerunPreviewOpen" max-width="960">
      <v-card v-if="materialRerunPreview" class="material-rerun-preview-dialog">
        <v-card-title>{{ materialRerunPreview.title || '材料' }}复刻条预览</v-card-title>
        <v-card-text>
          <div class="material-rerun-preview">
            <YieldPptMaterialRerunBar :rerun="materialReruns[materialRerunPreviewIndex]" />
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="activityStorePreviewOpen" max-width="1100">
      <v-card v-if="selectedActivityStore" class="yield-ppt-activity-preview-dialog">
        <v-card-title>{{ selectedActivityStore.actName || '活动商店' }}</v-card-title>
        <v-card-text>
          <div
            class="store-page yield-ppt-activity-preview-root activity-store-dev-mode activity-store-background-transparent"
            :class="`activity-store-layout-${activityStore.columnLimit}`"
            :style="activityStoreExportStyle"
          >
            <div class="act_store_block">
              <div
                v-for="(area, areaIndex) in selectedActivityStore.actStoreFormat"
                :key="areaIndex"
                class="activity-store-content"
              >
                <div
                  v-for="item in area"
                  :key="item.itemId"
                  class="activity-store-good"
                  :class="`activity-store-good-area-${areaIndex + 1}`"
                >
                  <div class="activity-store-good-sprite">
                    <div :class="`bg-${item.itemId}`"></div>
                  </div>
                  <div class="activity-store-good-info">
                    <span class="activity-store-good-name">{{ item.itemName }}</span>
                    <span
                      class="activity-store-good-efficiency"
                      :class="getActivityStoreColor(item.itemPPR, selectedActivityStore.actPPRBase, selectedActivityStore.actPPRStair)"
                    >
                      {{ formatActivityStoreEfficiency(item.itemPPR) }}
                    </span>
                    <span class="activity-store-good-price">{{ item.itemPrice }}代币</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="cultivationPreviewOpen" max-width="1200">
      <v-card v-if="cultivationPreviewPage" class="yield-ppt-cultivation-preview-dialog">
        <v-card-title>培养成本分页预览</v-card-title>
        <v-card-text>
          <div class="yield-ppt-cultivation-preview">
            <YieldOverviewChart
              :operator="getCultivationOperator(cultivationPreviewPage)"
              :rows="getCultivationRows(cultivationPreviewPage)"
              :portrait-src="getCultivationPortraitSource(cultivationPreviewPage)"
              :show-portrait-name="false"
              :show-skill-icon-column="!hideCultivationSkillIconColumn"
              @portrait-load="handleCultivationPortraitLoad(cultivationPreviewPage)"
              @portrait-error="handleCultivationPortraitError(cultivationPreviewPage)"
            />
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="packPreviewOpen" max-width="1100">
      <v-card v-if="packPreviewPage" class="yield-ppt-pack-preview-dialog">
        <v-card-title>{{ packPreviewPage.title || '礼包分页' }}</v-card-title>
        <v-card-text>
          <div class="yield-ppt-pack-preview pack-efficiency-page pack-hide-countdown pack-no-shadow">
            <PackCardGroup
              :model-value="getSelectedPacks(packPreviewPage)"
              :column-by-pack-id="getPackColumnMap(packPreviewPage)"
              force-expanded
            />
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="imagePreviewOpen" max-width="1180">
      <v-card v-if="imagePreviewUrl" class="yield-ppt-image-preview-dialog">
        <v-card-title>{{ imagePreviewTitle }}</v-card-title>
        <v-card-actions>
          <v-btn variant="text" color="error" @click="removePreviewAsset">移除这张图</v-btn>
          <v-btn variant="tonal" @click="closeImagePreview">关闭</v-btn>
        </v-card-actions>
        <v-card-text>
          <img :src="imagePreviewUrl" :alt="imagePreviewTitle">
        </v-card-text>
      </v-card>
    </v-dialog>
  </main>
</template>

<style scoped>
.yield-ppt-console {
  --console-bg: #f3f5f8;
  --panel-bg: #ffffff;
  --border: #dbe1e8;
  --heading: #172033;
  --text: #556477;
  --muted: #7f8b9b;

  min-height: calc(100vh - 64px);
  padding: 28px 24px 52px;
  background: var(--console-bg);
}

.yield-ppt-header,
.yield-ppt-section {
  max-width: 1180px;
  margin: 0 auto;
}

.yield-ppt-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 22px;
}

.yield-ppt-header p {
  margin: 0 0 5px;
  color: #3867d6;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: uppercase;
}

.yield-ppt-header h1,
.yield-ppt-section h2 {
  margin: 0;
  color: var(--heading);
}

.yield-ppt-header h1 {
  font-size: 2rem;
  line-height: 1.2;
}

.yield-ppt-section-heading,
.yield-ppt-section-heading > div {
  display: flex;
  align-items: center;
}

.yield-ppt-section {
  margin-top: 16px;
  border-top: 1px solid var(--border);
  background: var(--panel-bg);
}

.yield-ppt-section-heading {
  flex-wrap: wrap;
  min-height: 58px;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--border);
}

.yield-ppt-section-heading > div {
  flex-wrap: wrap;
  gap: 6px;
}

.yield-ppt-section h2 {
  font-size: 1rem;
  line-height: 1.3;
}

.workflow-body {
  display: grid;
  gap: 12px;
  padding: 14px 18px 18px;
  color: var(--text);
  font-size: .875rem;
  overflow-wrap: anywhere;
}
.workflow-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.issue-select { flex: 1 1 400px; min-width: 0; }
.issue-select :deep(.el-select) { flex: 1 1 230px; max-width: 340px; }
.issue-directory { justify-content: flex-end; }
.yield-ppt-cultivation-heading-actions :deep(.el-select) { width: 170px; }
.workflow-link:focus-visible { outline: 2px solid rgb(var(--v-theme-primary)); outline-offset: 3px; }
#activity-kv .workflow-link { overflow-wrap: anywhere; min-width: 0; }
.workflow-info { color: var(--text); }
.workflow-errors { color: rgb(var(--v-theme-error)); }
.workflow-list { border-block: 1px solid var(--border); }
.workflow-row {
  display: grid;
  grid-template-columns: minmax(190px, 32%) 1fr;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
}
.workflow-row + .workflow-row { border-top: 1px solid var(--border); }
.workflow-link {
  text-align: left;
  color: rgb(var(--v-theme-primary));
  font-weight: 600;
  overflow-wrap: anywhere;
}
.workflow-link:hover { text-decoration: underline; }
.workflow-link small, .workflow-file small {
  display: block;
  margin-top: 3px;
  color: var(--text);
  font-size: .75rem;
  font-weight: 400;
}
.workflow-file {
  background: var(--console-bg);
  padding: 6px 10px;
  font-size: .81rem;
  color: var(--el-color-warning-dark-2);
  border: 1px solid transparent;
  border-radius: 5px;
  min-width: 0;
  text-align: left;
  overflow-wrap: anywhere;
}
.workflow-file:hover { border-color: currentColor; }
.workflow-file.ready { color: var(--el-color-success-dark-2); }
.workflow-file.optional { color: var(--text); }
.yield-ppt-row:focus, #activity-kv:focus { outline: 2px solid rgb(var(--v-theme-primary)); }
.yield-ppt-row, #activity-kv { scroll-margin-top: 76px; }
.yield-ppt-file-control :deep(.v-btn) { min-width: 0; padding-inline: 8px; }
@media (max-width: 760px) {
  .workflow-row { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .issue-select :deep(.el-select) { flex-basis: 100%; }
  .workflow-body { padding-inline: 12px; }
}

.yield-ppt-hidden-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}

.yield-ppt-rows {
  display: grid;
}

.yield-ppt-row {
  display: grid;
  align-items: start;
  position: relative;
  gap: 12px;
  padding: 16px 18px 32px;
  border-bottom: 1px solid var(--border);
}

.yield-ppt-row:last-child {
  border-bottom: 0;
}

.yield-ppt-material-row {
  grid-template-columns: minmax(140px, 0.75fr) minmax(140px, 0.75fr) minmax(250px, 1.25fr) minmax(250px, 1.25fr) auto;
}

.yield-ppt-material-average-editor {
  display: grid;
  grid-column: 1 / -1;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--console-bg);
}

.yield-ppt-material-average-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.yield-ppt-material-average-heading > div {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.yield-ppt-material-average-heading > div > span {
  color: var(--text);
  font-size: 0.82rem;
  font-weight: 700;
}

.yield-ppt-material-average-heading small {
  color: var(--muted);
  font-size: 0.72rem;
}

.yield-ppt-material-average-fields {
  display: grid;
  grid-template-columns: repeat(5, minmax(120px, 1fr));
  gap: 10px;
}

.yield-ppt-material-average-fields label > span {
  font-size: 0.72rem;
}

.yield-ppt-material-average-fields input {
  width: 100%;
  box-sizing: border-box;
}

.yield-ppt-store-row {
  grid-template-columns:
    minmax(150px, 0.75fr)
    minmax(300px, 1.3fr)
    minmax(200px, 0.85fr)
    minmax(240px, 1.35fr);
}

.yield-ppt-pack-row {
  grid-template-columns:
    minmax(240px, 1.35fr)
    minmax(160px, 0.9fr)
    minmax(160px, 0.9fr)
    minmax(260px, 1.3fr)
    auto
    auto;
}

.yield-ppt-cultivation-row {
  grid-template-columns:
    minmax(260px, 1.3fr)
    minmax(160px, 0.8fr)
    minmax(240px, 1.15fr)
    auto
    auto;
}

.yield-ppt-cultivation-heading-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.yield-ppt-cultivation-heading-actions :deep(.v-switch) {
  min-width: 188px;
}

.yield-ppt-cultivation-portrait-upload {
  display: grid;
  gap: 4px;
}

.yield-ppt-cultivation-portrait-upload small {
  color: #b45309;
}

.yield-ppt-row label {
  display: grid;
  min-width: 0;
  gap: 6px;
}

.yield-ppt-row label > span {
  color: var(--muted);
  font-size: 0.76rem;
  font-weight: 700;
}

.yield-ppt-row input,
.yield-ppt-row select {
  min-width: 0;
  border: 1px solid #cbd4df;
  border-radius: 4px;
  outline: none;
  background: #ffffff;
  color: var(--heading);
  font: inherit;
}

.yield-ppt-row input:not([type="file"]),
.yield-ppt-row select {
  height: 36px;
  padding: 0 10px;
}

.yield-ppt-row input[type="file"] {
  width: 100%;
  min-height: 36px;
  padding: 6px 8px;
  font-size: 0.78rem;
}

.yield-ppt-file-control {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  align-items: center;
  gap: 4px;
}

.yield-ppt-file-control input {
  min-width: 0;
  flex: 1 1 auto;
}

.yield-ppt-material-demand-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 8px;
  min-height: 24px;
  color: var(--muted);
  font-size: 0.74rem;
}

.yield-ppt-material-demand-summary span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yield-ppt-material-demand-summary strong {
  color: var(--text);
  font-family: Consolas, "Courier New", monospace;
  font-weight: 700;
}

.yield-ppt-pack-select :deep(.el-select) {
  width: 100%;
}

.yield-ppt-pack-page-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  align-self: center;
  gap: 2px;
}

.yield-ppt-cultivation-page-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  align-self: center;
  gap: 2px;
}

.yield-ppt-activity-source :deep(.el-select) {
  min-width: 0;
  flex: 1 1 auto;
}

.yield-ppt-selected-pack-list {
  display: grid;
  grid-column: 1 / -2;
  gap: 4px;
  margin: 0;
  padding: 8px 10px;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: #f7f9fc;
}

.yield-ppt-selected-pack-list li {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  min-height: 28px;
}

.yield-ppt-selected-pack-list li > span {
  color: var(--muted);
  font-family: Consolas, "Courier New", monospace;
  font-size: 0.72rem;
  text-align: center;
}

.yield-ppt-selected-pack-list strong {
  overflow: hidden;
  color: var(--text);
  font-size: 0.78rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yield-ppt-selected-pack-list li > div {
  display: flex;
  align-items: center;
  gap: 4px;
}

.yield-ppt-selected-pack-actions {
  min-width: max-content;
}

.yield-ppt-pack-column-toggle :deep(.v-btn) {
  min-width: 40px;
  padding: 0 8px;
}

.yield-ppt-row input:focus,
.yield-ppt-row select:focus {
  border-color: #3867d6;
  box-shadow: 0 0 0 3px rgba(56, 103, 214, 0.13);
}

.yield-ppt-row-actions {
  display: flex;
  align-items: end;
  padding-bottom: 1px;
}

.yield-ppt-row > small {
  position: absolute;
  right: 18px;
  bottom: 10px;
  left: 18px;
  overflow: hidden;
  color: var(--muted);
  font-family: Consolas, "Courier New", monospace;
  font-size: 0.72rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yield-ppt-row label.yield-ppt-asset-ready > span {
  color: #20823a;
}

.yield-ppt-empty {
  padding: 18px;
  color: var(--muted);
  font-size: 0.84rem;
}

.material-detail-capture-layer {
  position: fixed;
  top: 0;
  left: -10000px;
  width: 850px;
  pointer-events: none;
}

.material-detail-capture {
  width: 850px;
}

.material-curve-capture-layer {
  position: fixed;
  top: 0;
  left: -14000px;
  width: 1200px;
  pointer-events: none;
}

.material-curve-capture {
  width: 1200px;
}

.material-icon-capture-layer,
.material-rerun-capture-layer {
  position: fixed;
  top: 0;
  left: -18000px;
  pointer-events: none;
}

.material-icon-capture-layer {
  width: 51px;
}

.material-icon-capture {
  width: 51px;
  height: 51px;
}

.material-rerun-capture-layer {
  width: 850px;
}

.material-rerun-capture {
  width: 850px;
  height: 92px;
}

.material-detail-preview-dialog :deep(.v-card-text) {
  overflow-x: auto;
  padding: 18px;
}

.material-curve-preview-dialog :deep(.v-card-text) {
  overflow: auto;
  padding: 18px;
  background: #ffffff;
}

.material-rerun-preview-dialog :deep(.v-card-text) {
  overflow-x: auto;
  padding: 18px;
  background: #eef1f5;
}

.material-rerun-preview {
  width: 850px;
  min-height: 92px;
}

.yield-ppt-material-rerun-match {
  color: var(--muted);
}

.yield-ppt-activity-capture-layer,
.yield-ppt-cultivation-capture-layer {
  position: fixed;
  top: 0;
  left: -12000px;
  pointer-events: none;
}

.yield-ppt-activity-capture-layer {
}

.yield-ppt-activity-preview-dialog :deep(.v-card-text) {
  overflow: auto;
  padding: 18px;
  background: #e8ebf0;
}

.yield-ppt-activity-capture-root.activity-store-dev-mode .activity-store-good,
.yield-ppt-activity-preview-root.activity-store-dev-mode .activity-store-good {
  box-sizing: border-box;
  background: #ffffff;
  box-shadow: none;
}

.yield-ppt-activity-capture-root,
.yield-ppt-activity-preview-root {
  max-width: none;
}

.yield-ppt-activity-capture-root .act_store_block,
.yield-ppt-activity-preview-root .act_store_block {
  width: 100%;
  background: transparent !important;
}

/* Keep exported store cards on the desktop rendering rules at every viewport. */
.yield-ppt-activity-capture-root .activity-store-content,
.yield-ppt-activity-preview-root .activity-store-content {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-content: flex-start;
  justify-content: flex-start;
  margin: 8px 0;
}

.yield-ppt-activity-capture-root .activity-store-good,
.yield-ppt-activity-preview-root .activity-store-good {
  display: flex;
  align-items: center;
  width: 180px;
  min-width: 180px;
  height: 90px;
  margin: 3px;
  overflow: hidden;
  border-left-width: 4px;
  border-left-style: solid;
  border-radius: 8px;
}

.yield-ppt-activity-capture-root .activity-store-good-sprite,
.yield-ppt-activity-preview-root .activity-store-good-sprite {
  position: relative;
  width: 90px;
  min-width: 90px;
  height: 90px;
  margin: 0;
}

.yield-ppt-activity-capture-root .activity-store-good-sprite div,
.yield-ppt-activity-preview-root .activity-store-good-sprite div {
  position: absolute;
  top: calc((-183px + 90px) / 2);
  left: calc((-183px + 90px) / 2);
  transform: scale(calc(90 / 183));
}

.yield-ppt-activity-capture-root .activity-store-good-info,
.yield-ppt-activity-preview-root .activity-store-good-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: 90px;
  height: 100%;
  padding: 8px 0;
  text-align: center;
}

.yield-ppt-activity-capture-root .activity-store-good-name,
.yield-ppt-activity-capture-root .activity-store-good-price,
.yield-ppt-activity-preview-root .activity-store-good-name,
.yield-ppt-activity-preview-root .activity-store-good-price {
  display: block;
  width: 100%;
  color: gray;
  font-size: 12px;
}

.yield-ppt-activity-capture-root .activity-store-good-efficiency,
.yield-ppt-activity-preview-root .activity-store-good-efficiency {
  font-size: 28px;
  font-weight: bolder;
  line-height: 28px;
}

.yield-ppt-cultivation-capture-layer {
  width: 1035px;
}

.yield-ppt-cultivation-capture {
  width: 1035px;
}

.yield-ppt-cultivation-preview-dialog :deep(.v-card-text) {
  overflow: auto;
  padding: 18px;
  background: #e8ebf0;
}

.yield-ppt-cultivation-preview {
  width: 1035px;
}

.yield-ppt-pack-capture-layer {
  position: fixed;
  top: 0;
  left: -12000px;
  width: 1048px;
  pointer-events: none;
}

.yield-ppt-pack-capture {
  box-sizing: border-box;
  width: 1048px;
  padding: 0;
  background: transparent !important;
}

.yield-ppt-pack-capture :deep(.pack-card-container),
.yield-ppt-pack-preview :deep(.pack-card-container) {
  width: 1032px;
  max-width: none;
  background: transparent;
}

.yield-ppt-pack-capture :deep(.pack-card),
.yield-ppt-pack-preview :deep(.pack-card) {
  flex: 0 0 auto;
  width: 500px;
  margin: 8px;
  max-width: none;
}

.yield-ppt-pack-capture :deep(.pack-info),
.yield-ppt-pack-preview :deep(.pack-info) {
  width: max-content;
  min-width: 350px;
}

.yield-ppt-pack-capture :deep(.pack-info-text),
.yield-ppt-pack-preview :deep(.pack-info-text) {
  flex: 0 0 auto;
  width: max-content;
  min-width: 92px;
}

.yield-ppt-pack-capture :deep(.pack-info-text span),
.yield-ppt-pack-preview :deep(.pack-info-text span) {
  white-space: nowrap;
}

.yield-ppt-pack-capture :deep(.pack-content),
.yield-ppt-pack-preview :deep(.pack-content) {
  margin-top: -24px;
  background: #ffffff;
}

.yield-ppt-pack-capture :deep(.pack-content-material),
.yield-ppt-pack-preview :deep(.pack-content-material) {
  position: relative;
  top: -6px;
}

.yield-ppt-pack-capture :deep(.pack-note),
.yield-ppt-pack-preview :deep(.pack-note) {
  color: #ffffff;
  font-weight: 700;
}

.yield-ppt-pack-preview-dialog :deep(.v-card-text) {
  overflow: auto;
  padding: 18px;
  background: #e8ebf0;
}

.yield-ppt-pack-preview {
  box-sizing: border-box;
  width: 1048px;
  padding: 0;
  background: transparent;
}

.yield-ppt-image-preview-dialog :deep(.v-card-text) {
  display: grid;
  max-height: calc(100vh - 170px);
  place-items: center;
  overflow: auto;
  padding: 18px;
  background: #e8ebf0;
}

.yield-ppt-image-preview-dialog img {
  display: block;
  max-width: 100%;
  max-height: calc(100vh - 210px);
  object-fit: contain;
}

:global(html.dark) .yield-ppt-console {
  --console-bg: #17191e;
  --panel-bg: #22252c;
  --border: #353a45;
  --heading: #f0f2f6;
  --text: #c5ccd6;
  --muted: #919aaa;
}

:global(html.dark) .yield-ppt-row input,
:global(html.dark) .yield-ppt-row select {
  border-color: #49515e;
  background: #181b21;
  color: #edf1f6;
}

:global(html.dark) .yield-ppt-selected-pack-list {
  background: #1b1e24;
}

@media (max-width: 1140px) {
  .yield-ppt-store-row,
  .yield-ppt-material-row,
  .yield-ppt-pack-row,
  .yield-ppt-cultivation-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .yield-ppt-material-average-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .yield-ppt-row-actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
  }

  .yield-ppt-selected-pack-list {
    grid-column: 1 / -1;
  }
}

@media (max-width: 640px) {
  .yield-ppt-console {
    padding: 20px 12px 36px;
  }

  .yield-ppt-header {
    display: grid;
    align-items: start;
  }

  .yield-ppt-material-row,
  .yield-ppt-store-row,
  .yield-ppt-pack-row,
  .yield-ppt-cultivation-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .yield-ppt-material-average-fields {
    grid-template-columns: 1fr;
  }
}
</style>
