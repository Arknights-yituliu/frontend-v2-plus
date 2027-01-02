<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Dexie from 'dexie'
import { ElMessage } from 'element-plus'
import ItemImage from '/src/components/sprite/ItemImage.vue'
import { getOperatorAvatarUrl, getOperatorAvatarStyle, getSkillIconUrl } from '/src/utils/arknightsResource.js'
import {operatorTableV2} from '/src/utils/gameData.js'
import fallbackItemInfo from '/src/static/json/material/item_info.json'
import { dateFormat } from '/src/utils/dateUtil.js'
import { getItemInfoList } from '/src/utils/item/itemValue.js'
import { defaultConfig, getStageConfig } from '/src/utils/user/userConfig.js'
import {
  loadLogicalByteCharacterData,
  isExcludedFromRanking,
  normalizeLogicalByteCharacterData,
  subscribeLogicalByteCharacterData,
} from '/src/utils/logicalByte/characterData.js'

const T5_MATERIAL_ID_REGEX = /^\d{4}5$/
const T4_MATERIAL_ID_REGEX = /^\d{4}4$/

// 从精零 1 级培养到精二 1 级，不包含精英化费用。
const ELITE_LEVELING_COST_BY_RARITY = {
  4: { lmd: 131241, exp: 150200 },
  5: { lmd: 231947, exp: 239400 },
  6: { lmd: 379841, exp: 361400 },
}

const ELITE_LMD_COST_BY_RARITY = {
  4: 75000,
  5: 140000,
  6: 210000,
}

const SETTINGS_STORAGE_KEY = 'logicalByte_yieldOverview_settings_v1'
const PORTRAIT_BASE_URL = 'https://torappu.prts.wiki/assets/char_portrait'
const PORTRAIT_DB_NAME = 'logicalByteYieldOverview'
const PORTRAIT_STORE_NAME = 'operatorPortraits'
const DEFAULT_LAYOUT_SETTINGS = Object.freeze({
  materialColumnWidth: 345,
  rowHeight: 96,
  materialGapX: 10,
  materialGapY: 8,
  portraitColumnWidth: 220,
  portraitScale: 100,
  portraitOffsetX: 0,
  portraitOffsetY: -45,
})
const layoutControls = [
  { key: 'materialColumnWidth', label: '主要材料栏宽', min: 180, max: 600, step: 5 },
  { key: 'rowHeight', label: '内容行高', min: 80, max: 160, step: 2 },
  { key: 'materialGapX', label: '图标横间距', min: 0, max: 30, step: 1 },
  { key: 'materialGapY', label: '图标纵间距', min: 0, max: 30, step: 1 },
]
const portraitLayoutControls = [
  { key: 'portraitColumnWidth', label: '立绘区域宽度', min: 150, max: 400, step: 5 },
  { key: 'portraitScale', label: '立绘大小', min: 50, max: 200, step: 5, unit: '%' },
  { key: 'portraitOffsetX', label: '水平位置', min: -150, max: 150, step: 5 },
  { key: 'portraitOffsetY', label: '垂直位置', min: -150, max: 150, step: 5 },
]

const savedSettings = loadYieldOverviewSettings()
const operatorName = ref(savedSettings.operatorName)
const itemInfoMap = ref(createItemInfoMap(fallbackItemInfo))
const itemValueLoading = ref(false)
const useDefaultItemValues = ref(savedSettings.useDefaultItemValues)
const showSkillT4Materials = ref(savedSettings.showSkillT4Materials)
const tableCaptureRefs = ref([])
const isExportingTable = ref(false)
const layoutSettings = ref(savedSettings.layoutSettings)
const imageTheme = ref(savedSettings.imageTheme)
const icons = ref({})
const iconDb = new Dexie('logicalByteYieldOverviewAvatars')
iconDb.version(1).stores({ avatars: 'charId' })
iconDb.version(2).stores({ skillIcons: 'key' })
const portraits = ref({})
const imagesLoading = computed(() =>
  Object.values(icons.value).some(icon => icon.busy) ||
  Object.values(portraits.value).some(portrait => portrait.loading),
)
let portraitDbPromise = null
let stopCharacterDataSubscription = () => {}

watch(
  [operatorName, showSkillT4Materials, useDefaultItemValues, layoutSettings, imageTheme],
  saveYieldOverviewSettings,
  { deep: true, immediate: true },
)

const uploadedCharacterData = ref(loadUploadedCharacterData())
const activeOperatorTable = computed(() => ({
  ...operatorTableV2,
  ...uploadedCharacterData.value.operatorTable,
}))
//从 v2 干员数据构建材料消耗表(v2 中 skills 为含 skillLevelUpCost 的对象数组, 转换为代码需要的 [{itemId: 数量}] 格式)
const v2OperatorCostTable = (() => {
  const costTable = {}
  for (const [charId, operator] of Object.entries(operatorTableV2)) {
    costTable[charId] = {
      elite: operator.elite || [],
      allSkill: operator.allSkill || [],
      skills: (operator.skills || []).map(item => (item.skillLevelUpCost || []).map(rank => {
        const obj = {}
        rank.forEach(({count, id}) => { obj[id] = count })
        return obj
      })),
    }
  }
  return costTable
})()
const activeOperatorCostTable = computed(() => ({
  ...v2OperatorCostTable,
  ...uploadedCharacterData.value.operatorCostTable,
}))

const rankingContext = computed(() => buildRankingContext(itemInfoMap.value))
const operatorMatches = computed(() => {
  const candidates = Object.entries(activeOperatorTable.value)
    .filter(([charId]) => activeOperatorCostTable.value[charId])
    .map(([charId, operator]) => ({
      ...operator,
      charId,
      name: operator.name || operatorTableV2[charId]?.name || charId,
      rarity: getDisplayRarity(charId),
    }))
  return operatorName.value.trim().split(/\s+/).filter(Boolean).map(keyword => {
    const exact = candidates.filter(item => item.name === keyword || item.charId === keyword)
    const matches = exact.length ? exact : candidates.filter(item => item.name.includes(keyword) || item.charId.includes(keyword))
    const operator = matches.length === 1 ? matches[0] : null
    return {
      keyword,
      operator,
      error: operator ? '' : matches.length ? '匹配多个干员' : '未找到干员',
      rows: operator ? buildOperatorRows(operator, rankingContext.value, itemInfoMap.value) : [],
    }
  })
})
const validMatches = computed(() => operatorMatches.value.filter(match => match.operator && match.rows.length))
const iconControls = computed(() => {
  const controls = {}
  for (const { operator, rows } of validMatches.value) {
    const { charId, name } = operator
    controls[charId] = [
      { key: charId, title: `${name}头像`, label: '头像', defaultSrc: getOperatorAvatarUrl(charId) },
      ...rows.filter(row => row.iconKey).map(row => ({
        key: row.iconKey,
        title: `${row.skillNumber}技能图标${row.subtitle ? ' · ' + row.subtitle : ''}`,
        label: '技能图标',
        isSkill: true,
        defaultSrc: getSkillIconUrl(row.skillIcon),
      })),
    ]
  }
  return controls
})

const overviewStyle = computed(() => ({
  '--overview-card-width':
    `${layoutSettings.value.materialColumnWidth + 500 + layoutSettings.value.portraitColumnWidth}px`,
  '--overview-table-width': `${layoutSettings.value.materialColumnWidth + 500}px`,
  '--overview-material-width': `${layoutSettings.value.materialColumnWidth}px`,
  '--overview-row-height': `${layoutSettings.value.rowHeight}px`,
  '--overview-material-gap-x': `${layoutSettings.value.materialGapX}px`,
  '--overview-material-gap-y': `${layoutSettings.value.materialGapY}px`,
  '--overview-portrait-width': `${layoutSettings.value.portraitColumnWidth}px`,
  '--overview-portrait-scale': layoutSettings.value.portraitScale / 100,
  '--overview-portrait-offset-x': `${layoutSettings.value.portraitOffsetX}px`,
  '--overview-portrait-offset-y': `${layoutSettings.value.portraitOffsetY}px`,
}))

const matchStatusText = computed(() => {
  if (!operatorMatches.value.length) return '请输入干员名称'
  const errors = operatorMatches.value.filter(match => match.error || !match.rows.length)
    .map(match => `${match.keyword}：${match.error || '没有可展示的数据'}`)
  return [`已匹配 ${validMatches.value.length} 名干员`, ...errors].join('；')
})

function getItemValue(item) {
  const value = Number(item?.itemValue ?? item?.itemValueAp ?? 0)
  return Number.isFinite(value) ? value : 0
}

function createItemInfoMap(list) {
  const map = new Map()

  for (const item of list) {
    map.set(item.itemId, {
      ...item,
      itemValue: getItemValue(item),
    })
  }

  return map
}

function loadYieldOverviewSettings() {
  const defaults = {
    operatorName: '斯卡蒂',
    showSkillT4Materials: false,
    useDefaultItemValues: true,
    imageTheme: 'dark',
    layoutSettings: { ...DEFAULT_LAYOUT_SETTINGS },
  }

  if (typeof window === 'undefined') {
    return defaults
  }

  try {
    const rawSettings = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!rawSettings) {
      return defaults
    }

    const parsedSettings = JSON.parse(rawSettings)
    if (!parsedSettings || typeof parsedSettings !== 'object' || Array.isArray(parsedSettings)) {
      return defaults
    }

    const restoredLayoutSettings = { ...DEFAULT_LAYOUT_SETTINGS }
    for (const control of [...layoutControls, ...portraitLayoutControls]) {
      const value = parsedSettings.layoutSettings?.[control.key]
      if (typeof value === 'number' && Number.isFinite(value)) {
        restoredLayoutSettings[control.key] = Math.min(control.max, Math.max(control.min, value))
      }
    }

    return {
      operatorName: typeof parsedSettings.operatorName === 'string'
        ? parsedSettings.operatorName
        : defaults.operatorName,
      imageTheme: parsedSettings.imageTheme === 'light' ? 'light' : 'dark',
      showSkillT4Materials: typeof parsedSettings.showSkillT4Materials === 'boolean'
        ? parsedSettings.showSkillT4Materials
        : defaults.showSkillT4Materials,
      useDefaultItemValues: typeof parsedSettings.useDefaultItemValues === 'boolean'
        ? parsedSettings.useDefaultItemValues
        : defaults.useDefaultItemValues,
      layoutSettings: restoredLayoutSettings,
    }
  } catch (error) {
    console.warn('收益速览页面参数读取失败，已使用默认值:', error)
    return defaults
  }
}

function saveYieldOverviewSettings() {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      operatorName: operatorName.value,
      showSkillT4Materials: showSkillT4Materials.value,
      useDefaultItemValues: useDefaultItemValues.value,
      imageTheme: imageTheme.value,
      layoutSettings: layoutSettings.value,
    }))
  } catch (error) {
    console.warn('收益速览页面参数保存失败:', error)
  }
}

function iconTable(control) {
  return control.isSkill ? iconDb.skillIcons : iconDb.avatars
}

async function loadIcon(control) {
  const { key, label, defaultSrc } = control
  icons.value[key] = { defaultSrc, src: undefined, fileName: '', busy: true, loaded: false, failed: false }
  const icon = icons.value[key]
  try {
    const stored = await iconTable(control).get(key)
    if (stored?.dataUrl) {
      icon.src = stored.dataUrl
      icon.fileName = stored.fileName
    }
  } catch (error) {
    console.warn(`已保存${label}读取失败:`, error)
  } finally {
    icon.src ||= icon.defaultSrc
    icon.busy = false
  }
}

watch(iconControls, controls => {
  const activeKeys = new Set()
  for (const control of Object.values(controls).flat()) {
    const { key, defaultSrc } = control
    activeKeys.add(key)
    const icon = icons.value[key]
    if (!icon) {
      void loadIcon(control)
    } else if (icon.defaultSrc !== defaultSrc) {
      // 更新干员数据时，同一技能位的默认图标可能变化。
      icon.defaultSrc = defaultSrc
      if (!icon.fileName && icon.src !== undefined) {
        Object.assign(icon, { src: defaultSrc, loaded: false, failed: false })
      }
    }
  }
  for (const key of Object.keys(icons.value)) {
    if (!activeKeys.has(key)) delete icons.value[key]
  }
}, { immediate: true })

function iconStatusText({ key, label }) {
  const icon = icons.value[key]
  if (icon?.src === undefined) return `正在读取已保存的${label}`
  if (icon.failed || !icon.src) {
    return icon.fileName ? `手动${label}加载失败，请重新导入` : `未匹配到自动${label}，请手动导入`
  }
  if (icon.fileName) return `手动${label}：${icon.fileName}`
  return icon.loaded ? `已自动匹配${label}` : `正在匹配${label}`
}

function handleIconLoad(event, key) {
  const icon = icons.value[key]
  if (!icon || event.target.getAttribute('src') !== icon.src) return
  icon.loaded = event.type === 'load'
  icon.failed = event.type === 'error'
}

async function createIconDataUrl(file) {
  const bitmap = await createImageBitmap(file)
  try {
    // html2canvas 不支持 object-fit: cover，先居中裁方以保持预览和导出一致。
    const side = Math.min(bitmap.width, bitmap.height)
    const size = Math.min(side, 256)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
    return canvas.toDataURL('image/png')
  } finally {
    bitmap.close()
  }
}

async function handleIconUpload(event, control) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  const { key, label } = control
  const icon = icons.value[key]
  if (!file || !icon || icon.busy) return
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    ElMessage.warning('请选择图片文件')
    return
  }

  icon.busy = true
  try {
    const dataUrl = await createIconDataUrl(file)
    if (icons.value[key] !== icon) return
    Object.assign(icon, { src: dataUrl, fileName: file.name, loaded: false, failed: false })
    const id = control.isSkill ? { key } : { charId: key }
    try {
      await iconTable(control).put({ ...id, dataUrl, fileName: file.name })
      ElMessage.success(`${label}已导入并保存`)
    } catch (error) {
      console.warn(`${label}保存失败:`, error)
      ElMessage.warning(`${label}已应用，但刷新后可能无法恢复`)
    }
  } catch (error) {
    ElMessage.warning(`无法读取${label}，请选择有效的图片`)
  } finally {
    icon.busy = false
  }
}

async function restoreDefaultIcon(control) {
  const { key, label } = control
  const icon = icons.value[key]
  if (!icon || icon.busy) return
  icon.busy = true
  Object.assign(icon, { src: icon.defaultSrc, fileName: '', loaded: false, failed: false })
  try {
    await iconTable(control).delete(key)
    ElMessage.success(`已恢复默认${label}`)
  } catch (error) {
    console.warn(`${label}删除失败:`, error)
    ElMessage.warning(`已恢复默认${label}，但保存记录删除失败`)
  } finally {
    icon.busy = false
  }
}

function openPortraitDatabase() {
  if (portraitDbPromise) {
    return portraitDbPromise
  }

  portraitDbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('当前浏览器不支持 IndexedDB'))
      return
    }

    const request = window.indexedDB.open(PORTRAIT_DB_NAME, 1)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(PORTRAIT_STORE_NAME)) {
        database.createObjectStore(PORTRAIT_STORE_NAME, { keyPath: 'charId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('立绘数据库打开失败'))
  })

  portraitDbPromise.catch(() => {
    portraitDbPromise = null
  })
  return portraitDbPromise
}

async function getStoredPortrait(charId) {
  const database = await openPortraitDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(PORTRAIT_STORE_NAME, 'readonly')
    const request = transaction.objectStore(PORTRAIT_STORE_NAME).get(charId)
    request.onsuccess = () => resolve(request.result || null)
    request.onerror = () => reject(request.error || new Error('立绘读取失败'))
  })
}

async function saveStoredPortrait(charId, file) {
  const database = await openPortraitDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(PORTRAIT_STORE_NAME, 'readwrite')
    transaction.objectStore(PORTRAIT_STORE_NAME).put({
      charId,
      file,
      fileName: file.name,
      updatedAt: Date.now(),
    })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error || new Error('立绘保存失败'))
    transaction.onabort = () => reject(transaction.error || new Error('立绘保存失败'))
  })
}

async function deleteStoredPortrait(charId) {
  const database = await openPortraitDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(PORTRAIT_STORE_NAME, 'readwrite')
    transaction.objectStore(PORTRAIT_STORE_NAME).delete(charId)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error || new Error('立绘删除失败'))
    transaction.onabort = () => reject(transaction.error || new Error('立绘删除失败'))
  })
}

const portraitVersions = new Map()

function nextPortraitVersion(charId) {
  const version = (portraitVersions.get(charId) || 0) + 1
  portraitVersions.set(charId, version)
  return version
}

function applyManualPortrait(charId, file, fileName = '') {
  const portrait = portraits.value[charId]
  if (!portrait) return
  if (portrait.url) URL.revokeObjectURL(portrait.url)
  portrait.url = URL.createObjectURL(file)
  portrait.fileName = fileName || file.name || ''
  portrait.failed = false
  portrait.loading = false
}

watch(() => [...new Set(validMatches.value.map(match => match.operator.charId))].join('|'), async ids => {
  const activeIds = new Set(ids ? ids.split('|') : [])
  for (const charId of Object.keys(portraits.value)) {
    if (!activeIds.has(charId)) {
      nextPortraitVersion(charId)
      if (portraits.value[charId].url) URL.revokeObjectURL(portraits.value[charId].url)
      delete portraits.value[charId]
    }
  }
  await Promise.all([...activeIds].map(async charId => {
    if (portraits.value[charId]) return
    const version = nextPortraitVersion(charId)
    portraits.value[charId] = { url: '', fileName: '', loading: true, failed: false, loaded: false }
    try {
      const stored = await getStoredPortrait(charId)
      if (portraitVersions.get(charId) !== version) return
      if (stored?.file) applyManualPortrait(charId, stored.file, stored.fileName)
    } catch (error) {
      console.warn('已保存立绘读取失败:', error)
    } finally {
      if (portraitVersions.get(charId) === version && portraits.value[charId]) {
        portraits.value[charId].loading = false
      }
    }
  }))
}, { immediate: true })

function getPortraitSource(charId) {
  const portrait = portraits.value[charId]
  if (!portrait || portrait.loading) return ''
  return portrait.url || (portrait.failed ? '' : `${PORTRAIT_BASE_URL}/${charId}_1.png`)
}

function portraitStatusText(charId) {
  const portrait = portraits.value[charId]
  if (!portrait || portrait.loading) return '正在读取已保存的立绘'
  if (portrait.url) return `手动立绘：${portrait.fileName || '已上传图片'}`
  if (portrait.failed) return '未匹配到自动立绘，请手动上传'
  return portrait.loaded ? '已自动匹配半身立绘' : '正在匹配半身立绘'
}

async function handlePortraitUpload(event, charId) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''

  if (!file) {
    return
  }
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }

  nextPortraitVersion(charId)
  applyManualPortrait(charId, file)

  try {
    await saveStoredPortrait(charId, file)
    ElMessage.success('立绘已上传并保存')
  } catch (error) {
    console.warn('立绘保存失败:', error)
    ElMessage.warning('立绘已应用，但刷新后可能无法恢复')
  }
}

async function removeManualPortrait(charId) {
  nextPortraitVersion(charId)
  const portrait = portraits.value[charId]
  if (!portrait) return
  if (portrait.url) URL.revokeObjectURL(portrait.url)
  Object.assign(portrait, { url: '', fileName: '', failed: false, loaded: false, loading: false })

  try {
    await deleteStoredPortrait(charId)
    ElMessage.success('已恢复自动立绘')
  } catch (error) {
    console.warn('手动立绘删除失败:', error)
    ElMessage.warning('已恢复自动立绘，但保存记录删除失败')
  }
}

function handlePortraitLoad(charId) {
  if (portraits.value[charId]) portraits.value[charId].loaded = true
}

function handlePortraitLoadError(charId) {
  const portrait = portraits.value[charId]
  if (!portrait) return
  if (portrait.url) {
    URL.revokeObjectURL(portrait.url)
    portrait.url = ''
    portrait.fileName = ''
  } else {
    portrait.failed = true
  }
  portrait.loaded = false
}

function getDisplayRarity(charId) {
  const uploadedRarity = uploadedCharacterData.value.operatorTable[charId]?.displayRarity
  if (Number.isFinite(uploadedRarity) && uploadedRarity > 0) {
    return uploadedRarity
  }

  const rarity = activeOperatorTable.value[charId]?.rarity
  return Number.isFinite(rarity) ? rarity : 0
}

function loadUploadedCharacterData() {
  try {
    const saved = loadLogicalByteCharacterData()
    if (saved?.data) {
      return normalizeLogicalByteCharacterData(saved.data, operatorTableV2)
    }
  } catch (error) {
    console.error('Failed to load LogicalByte character data:', error)
  }

  return {
    operatorTable: {},
    operatorCostTable: {},
  }
}

function refreshUploadedCharacterData() {
  uploadedCharacterData.value = loadUploadedCharacterData()
}

function isT5Material(itemId) {
  const item = itemInfoMap.value.get(itemId)
  return T5_MATERIAL_ID_REGEX.test(itemId) && item?.type === '精英材料'
}

function isT4Material(itemId) {
  const item = itemInfoMap.value.get(itemId)
  return T4_MATERIAL_ID_REGEX.test(itemId) && item?.type === '精英材料'
}

function toCostEntries(costObject = {}) {
  return Object.entries(costObject)
    .filter(([_, count]) => Number(count) > 0)
    .map(([itemId, count]) => ({
      itemId,
      count: Number(count),
      itemName: itemInfoMap.value.get(itemId)?.itemName || itemId,
      rarity: itemInfoMap.value.get(itemId)?.rarity || 0,
    }))
    .sort((a, b) => {
      const aT5 = isT5Material(a.itemId) ? 1 : 0
      const bT5 = isT5Material(b.itemId) ? 1 : 0
      return bT5 - aT5 || b.rarity - a.rarity || Number(b.itemId) - Number(a.itemId)
    })
}

function getMaterialCost(costObject = {}, map = itemInfoMap.value) {
  return Object.entries(costObject).reduce((total, [itemId, count]) => {
    const itemValue = getItemValue(map.get(itemId))
    return total + itemValue * Number(count || 0)
  }, 0)
}

function getElite2MergedCost(operatorCost, rarity) {
  const mergedCost = {}
  for (const phase of [operatorCost.elite?.[1], operatorCost.elite?.[2]]) {
    for (const [itemId, count] of Object.entries(phase || {})) {
      if (itemId !== '4001') {
        mergedCost[itemId] = (mergedCost[itemId] || 0) + Number(count || 0)
      }
    }
  }

  const levelingCost = ELITE_LEVELING_COST_BY_RARITY[rarity]
  if (levelingCost) {
    mergedCost['4001'] = ELITE_LMD_COST_BY_RARITY[rarity] + levelingCost.lmd
    mergedCost['2003'] = levelingCost.exp / 1000
  }
  return mergedCost
}

function getElite2RankingCost(operatorCost, rarity, map) {
  const mergedCost = getElite2MergedCost(operatorCost, rarity)
  return getMaterialCost(mergedCost, map)
}

function getT5MaterialEntries(costObject = {}) {
  return toCostEntries(costObject).filter(item => isT5Material(item.itemId))
}

function getSkillVisibleMaterialEntries(costObject = {}) {
  return toCostEntries(costObject).filter(item => {
    if (isT5Material(item.itemId)) {
      return true
    }

    return showSkillT4Materials.value && isT4Material(item.itemId)
  })
}

function getNonChipMaterialEntries(costObject = {}) {
  return toCostEntries(costObject).filter(item => itemInfoMap.value.get(item.itemId)?.type !== '芯片')
}

function getMaterialLines(materials = []) {
  const lines = [[]]
  let hasT5Material = false
  let splitBeforeT4 = false

  for (const material of materials) {
    if (!splitBeforeT4 && hasT5Material && isT4Material(material.itemId)) {
      lines.push([])
      splitBeforeT4 = true
    }

    lines.at(-1).push(material)
    hasT5Material ||= isT5Material(material.itemId)
  }

  return lines.filter(line => line.length > 0)
}

function getSkillOtherMaterialSummary(costObject = {}) {
  const otherEntries = toCostEntries(costObject).filter(item => {
    if (isT5Material(item.itemId)) {
      return false
    }

    if (showSkillT4Materials.value && isT4Material(item.itemId)) {
      return false
    }

    return true
  })

  if (otherEntries.length === 0) {
    return ''
  }

  return showSkillT4Materials.value ? '+若干蓝材料' : '+若干蓝紫材料'
}

function getRank(list, cost) {
  const index = list.findIndex(item => item === cost)
  if (index === -1) {
    return '-'
  }

  return `${index + 1}/${list.length}`
}

function buildRankingContext(map) {
  const eliteCostsByRarity = new Map()
  const skillCostsByRarity = new Map()

  for (const [charId, operatorCost] of Object.entries(activeOperatorCostTable.value)) {
    if (isExcludedFromRanking(charId)) {
      continue
    }
    const rarity = getDisplayRarity(charId)
    if (!rarity) {
      continue
    }

    const elite2Cost = operatorCost.elite?.[2]
    if (elite2Cost && Object.keys(elite2Cost).length > 0) {
      if (!eliteCostsByRarity.has(rarity)) {
        eliteCostsByRarity.set(rarity, [])
      }
      eliteCostsByRarity.get(rarity).push(getElite2RankingCost(operatorCost, rarity, map))
    }

    for (const skillCostList of operatorCost.skills || []) {
      const mergedCost = mergeCostObjects(skillCostList)
      if (Object.keys(mergedCost).length > 0) {
        if (!skillCostsByRarity.has(rarity)) {
          skillCostsByRarity.set(rarity, [])
        }
        skillCostsByRarity.get(rarity).push(getMaterialCost(mergedCost, map))
      }
    }
  }

  sortCostMap(eliteCostsByRarity)
  sortCostMap(skillCostsByRarity)

  return {
    eliteCostsByRarity,
    skillCostsByRarity,
  }
}

function sortCostMap(map) {
  for (const costs of map.values()) {
    costs.sort((a, b) => b - a)
  }
}

function mergeCostObjects(list = []) {
  return list.reduce((merged, item) => {
    for (const [itemId, count] of Object.entries(item || {})) {
      merged[itemId] = (merged[itemId] || 0) + Number(count || 0)
    }
    return merged
  }, {})
}

function buildOperatorRows(operator, context, map) {
  const operatorCost = activeOperatorCostTable.value[operator.charId]
  if (!operatorCost) {
    return []
  }

  const rows = []
  const elite2Cost = operatorCost.elite?.[2] || {}
  if (Object.keys(elite2Cost).length > 0) {
    const totalCost = getElite2RankingCost(operatorCost, operator.rarity, map)
    rows.push({
      key: 'elite2',
      title: '精二',
      skillIcon: '',
      materials: getNonChipMaterialEntries(elite2Cost),
      otherSummary: '',
      totalCost,
      rank: isExcludedFromRanking(operator.charId) ? '-' : getRank(context.eliteCostsByRarity.get(operator.rarity) || [], totalCost),
    })
  }

  const skillNameList = activeOperatorTable.value[operator.charId]?.skills || []
  ;(operatorCost.skills || []).forEach((skillCostList, index) => {
    const mergedCost = mergeCostObjects(skillCostList)
    if (Object.keys(mergedCost).length === 0) {
      return
    }

    const totalCost = getMaterialCost(mergedCost, map)
    const skillNumber = index + 1
    const key = `skill${skillNumber}`
    rows.push({
      key,
      skillNumber,
      // 不同干员可能共用技能图标，按干员和原始技能位分别保存。
      iconKey: `${operator.charId}:${key}`,
      title: `${skillNumber}技能专精`,
      subtitle: skillNameList[index]?.skillName || '',
      skillIcon: skillNameList[index]?.skillIcon || skillNameList[index]?.skillId || '',
      materials: getSkillVisibleMaterialEntries(mergedCost),
      otherSummary: getSkillOtherMaterialSummary(mergedCost),
      totalCost,
      rank: isExcludedFromRanking(operator.charId) ? '-' : getRank(context.skillCostsByRarity.get(operator.rarity) || [], totalCost),
    })
  })

  return rows
}

function formatCost(value) {
  return Number.isFinite(value) ? value.toFixed(1) : '-'
}

function getExportFileName(name) {
  const safeName = name.replace(/[\\/:*?"<>|]/g, '_')
  const dateText = dateFormat(new Date(), 'yyyyMMdd').slice(2)
  return `${dateText}-收益速览-${safeName}.png`
}

function adjustLayoutSetting(control, direction) {
  const currentValue = layoutSettings.value[control.key]
  const nextValue = currentValue + control.step * direction
  layoutSettings.value[control.key] = Math.min(control.max, Math.max(control.min, nextValue))
}

function resetLayoutSettings() {
  for (const control of layoutControls) {
    layoutSettings.value[control.key] = DEFAULT_LAYOUT_SETTINGS[control.key]
  }
}

function resetPortraitLayoutSettings() {
  for (const control of portraitLayoutControls) {
    layoutSettings.value[control.key] = DEFAULT_LAYOUT_SETTINGS[control.key]
  }
}

async function downloadTablePng() {
  if (!validMatches.value.length || isExportingTable.value || imagesLoading.value) {
    return
  }

  try {
    isExportingTable.value = true
    await nextTick()
    await document.fonts?.ready

    const { default: html2canvas } = await import('html2canvas')
    const failures = []
    const matches = [...validMatches.value]
    for (const [index, match] of matches.entries()) {
      try {
        const element = tableCaptureRefs.value[index]
        if (!element) throw new Error('预览不存在')
        await Promise.all([...element.querySelectorAll('img')].map(image => {
          if (image.complete) return Promise.resolve()
          return new Promise((resolve, reject) => {
            const finish = () => {
              clearTimeout(timer)
              image.removeEventListener('load', finish)
              image.removeEventListener('error', finish)
              resolve()
            }
            const timer = setTimeout(() => {
              image.removeEventListener('load', finish)
              image.removeEventListener('error', finish)
              reject(new Error('等待图片加载超时'))
            }, 15000)
            image.addEventListener('load', finish, { once: true })
            image.addEventListener('error', finish, { once: true })
          })
        }))
        const canvas = await html2canvas(element, {
          backgroundColor: null,
          scale: 2,
          useCORS: true,
          allowTaint: false,
          logging: false,
        })
        const link = document.createElement('a')
        link.download = getExportFileName(match.operator.name)
        link.href = canvas.toDataURL('image/png')
        link.click()
      } catch (error) {
        console.error(`下载 ${match.operator.name} 截图失败:`, error)
        failures.push(`${match.operator.name}（第 ${index + 1} 张）`)
      }
    }
    if (failures.length) ElMessage.warning(`截图失败：${failures.join('、')}`)
    else ElMessage.success(`已下载 ${matches.length} 张截图`)
  } catch (error) {
    console.error('下载收益速览表格截图失败:', error)
    ElMessage.error(error?.message || '表格截图失败')
  } finally {
    isExportingTable.value = false
  }
}

async function refreshItemValues() {
  itemValueLoading.value = true
  try {
    const itemList = await getItemInfoList(useDefaultItemValues.value ? defaultConfig : getStageConfig())
    itemInfoMap.value = createItemInfoMap(itemList)
  } catch (error) {
    console.error(error)
    ElMessage.warning('材料价值读取失败，已使用本地静态数据')
    itemInfoMap.value = createItemInfoMap(fallbackItemInfo)
  } finally {
    itemValueLoading.value = false
  }
}

onMounted(() => {
  refreshItemValues()
  stopCharacterDataSubscription = subscribeLogicalByteCharacterData(() => {
    refreshUploadedCharacterData()
  })
})

onBeforeUnmount(() => {
  stopCharacterDataSubscription()
  icons.value = {}
  iconDb.close()
  for (const [charId, portrait] of Object.entries(portraits.value)) {
    nextPortraitVersion(charId)
    if (portrait.url) URL.revokeObjectURL(portrait.url)
  }
})
</script>

<template>
  <div class="yield-overview-maker" :style="overviewStyle">
    <section class="maker-panel preview-panel">
      <div class="panel-header">
        <h2>制图区</h2>
        <v-btn to="/lb/yield-ppt" color="primary" variant="tonal" size="small">批量制图与 PPT 素材包</v-btn>
      </div>

      <div class="preview-shell">
        <div
          v-for="(match, matchIndex) in validMatches"
          :key="matchIndex"
          :ref="element => { tableCaptureRefs[matchIndex] = element }"
          class="preview-card"
          :class="{ 'image-theme-light': imageTheme === 'light' }"
        >
          <header class="preview-header">
            <div class="operator-identity">
              <img
                class="operator-avatar-img operator-avatar-img--bordered"
                :style="getOperatorAvatarStyle({ size: 68, mobileSize: 40, rarity: match.operator.rarity, bordered: true })"
                :src="icons[match.operator.charId]?.src"
                alt=""
                @load="handleIconLoad($event, match.operator.charId)"
                @error="handleIconLoad($event, match.operator.charId)"
              />
              <div>
                <div class="operator-name">{{ match.operator.name }}</div>
                <div class="operator-meta">{{ match.operator.rarity }}星养成材料收益速览</div>
              </div>
            </div>
            <div class="brand-mark">明日方舟一图流</div>
          </header>

          <div class="overview-body">
            <div class="portrait-column">
              <img
                v-if="getPortraitSource(match.operator.charId)"
                :key="getPortraitSource(match.operator.charId)"
                class="operator-portrait"
                :src="getPortraitSource(match.operator.charId)"
                :alt="`${match.operator.name}半身立绘`"
                crossorigin="anonymous"
                @load="handlePortraitLoad(match.operator.charId)"
                @error="handlePortraitLoadError(match.operator.charId)"
              >
              <div v-else class="portrait-placeholder">
                <span>暂无立绘</span>
              </div>
              <div class="portrait-name">{{ match.operator.name }}</div>
            </div>

            <div class="table-capture-area">
              <table class="overview-table">
                <colgroup>
                  <col class="skill-icon-column">
                  <col class="row-title-column">
                  <col class="material-column">
                  <col class="cost-column">
                  <col class="rank-column">
                </colgroup>
                <thead>
                  <tr>
                    <th></th>
                    <th></th>
                    <th>主要材料</th>
                    <th>理智消耗</th>
                    <th>排名/总数</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in match.rows" :key="row.key">
                    <td class="skill-icon-cell">
                      <img
                        v-if="row.key === 'elite2'"
                        class="elite2-icon"
                        src="/image/survey/rank/elite2.png"
                        alt=""
                      >
                      <img
                        v-else-if="icons[row.iconKey]?.src"
                        class="skill-icon-image"
                        :src="icons[row.iconKey].src"
                        alt=""
                        @load="handleIconLoad($event, row.iconKey)"
                        @error="handleIconLoad($event, row.iconKey)"
                      >
                      <div v-else class="skill-icon-placeholder"></div>
                    </td>
                    <td class="row-title-cell">
                      <div class="row-title">{{ row.title }}</div>
                      <div v-if="row.subtitle" class="row-subtitle">{{ row.subtitle }}</div>
                    </td>
                    <td class="material-cell">
                      <div v-if="row.materials.length > 0" class="material-list">
                        <div
                          v-for="(materialLine, lineIndex) in getMaterialLines(row.materials)"
                          :key="row.key + '-line-' + lineIndex"
                          class="material-line"
                        >
                          <template
                            v-for="material in materialLine"
                            :key="row.key + '-' + material.itemId"
                          >
                            <div
                              v-for="index in material.count"
                              :key="row.key + '-' + material.itemId + '-' + index"
                              class="material-entry"
                              :title="material.itemName"
                            >
                              <ItemImage :item-id="material.itemId" :size="44" />
                            </div>
                          </template>
                        </div>
                      </div>
                      <div v-else class="no-t5-text">无 T5 精英材料</div>
                      <div v-if="row.otherSummary" class="other-materials">{{ row.otherSummary }}</div>
                    </td>
                    <td class="number-cell">{{ formatCost(row.totalCost) }}</td>
                    <td class="number-cell">{{ row.rank }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div v-if="validMatches.length === 0" class="empty-preview">
          输入干员名称后生成表格
        </div>
      </div>
    </section>

    <aside class="maker-panel control-panel">
      <div class="panel-header">
        <h2>控制区</h2>
        <button type="button" class="theme-button" :disabled="isExportingTable" @click="imageTheme = imageTheme === 'dark' ? 'light' : 'dark'">
          图片：{{ imageTheme === 'dark' ? '暗色' : '亮色' }}
        </button>
      </div>

      <fieldset class="control-content" :disabled="isExportingTable">
        <label class="control-label" for="yield-operator-name">干员名称</label>
        <input
          id="yield-operator-name"
          v-model="operatorName"
          class="operator-input"
          type="text"
          placeholder="输入干员名称，多个用空格分隔"
        >

        <div class="status-line" :class="{ warning: operatorMatches.some(match => match.error || !match.rows.length) || !validMatches.length }">
          {{ matchStatusText }}
        </div>

        <div v-for="(match, index) in validMatches" :key="index" class="portrait-control-section">
          <template v-for="control in iconControls[match.operator.charId]" :key="control.key">
            <div class="portrait-control-header">
              <span>{{ control.title }}</span>
              <button
                v-if="icons[control.key]?.fileName"
                type="button"
                class="portrait-auto-button"
                :disabled="icons[control.key].busy"
                @click="restoreDefaultIcon(control)"
              >
                恢复默认{{ control.label }}
              </button>
            </div>
            <label class="portrait-upload-button">
              <span>{{ icons[control.key]?.fileName ? '更换' : '导入' }}{{ control.label }}</span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg"
                :disabled="icons[control.key]?.busy"
                @change="handleIconUpload($event, control)"
              >
            </label>
            <div
              class="portrait-status"
              :class="{ warning: icons[control.key]?.failed || icons[control.key]?.src === '' }"
            >
              {{ iconStatusText(control) }}
            </div>
          </template>
          <div class="portrait-control-header">
            <span>{{ match.operator.name }}立绘</span>
            <button
              v-if="portraits[match.operator.charId]?.url"
              type="button"
              class="portrait-auto-button"
              @click="removeManualPortrait(match.operator.charId)"
            >
              恢复自动匹配
            </button>
          </div>
          <label class="portrait-upload-button">
            <span>{{ portraits[match.operator.charId]?.url ? '更换立绘' : '手动上传立绘' }}</span>
            <input
              type="file"
              accept="image/png,image/webp,image/jpeg"
              @change="handlePortraitUpload($event, match.operator.charId)"
            >
          </label>
          <div
            class="portrait-status"
            :class="{ warning: portraits[match.operator.charId]?.failed }"
          >
            {{ portraitStatusText(match.operator.charId) }}
          </div>
        </div>

        <div class="layout-control-section">
          <div class="layout-control-header">
            <span>立绘布局</span>
            <button type="button" class="layout-reset-button" @click="resetPortraitLayoutSettings">
              重置
            </button>
          </div>

          <div
            v-for="control in portraitLayoutControls"
            :key="control.key"
            class="layout-control-row"
          >
            <span class="layout-control-label">{{ control.label }}</span>
            <div class="layout-stepper">
              <button
                type="button"
                :title="`减小${control.label}`"
                :aria-label="`减小${control.label}`"
                :disabled="layoutSettings[control.key] <= control.min"
                @click="adjustLayoutSetting(control, -1)"
              >
                −
              </button>
              <output>{{ layoutSettings[control.key] }} {{ control.unit || 'px' }}</output>
              <button
                type="button"
                :title="`增大${control.label}`"
                :aria-label="`增大${control.label}`"
                :disabled="layoutSettings[control.key] >= control.max"
                @click="adjustLayoutSetting(control, 1)"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <label class="switch-row">
          <input v-model="showSkillT4Materials" type="checkbox">
          <span class="switch-track">
            <span class="switch-thumb"></span>
          </span>
          <span>显示技能紫材料</span>
        </label>

        <div class="control-note">
          专精行默认只展开 T5 精英材料；打开开关后追加显示 id 为 xxxx4 的紫色精英材料。理智消耗和排名始终按该行全部材料计算。
        </div>

        <div class="layout-control-section">
          <div class="layout-control-header">
            <span>主要材料布局</span>
            <button type="button" class="layout-reset-button" @click="resetLayoutSettings">
              重置
            </button>
          </div>

          <div
            v-for="control in layoutControls"
            :key="control.key"
            class="layout-control-row"
          >
            <span class="layout-control-label">{{ control.label }}</span>
            <div class="layout-stepper">
              <button
                type="button"
                :title="`减小${control.label}`"
                :aria-label="`减小${control.label}`"
                :disabled="layoutSettings[control.key] <= control.min"
                @click="adjustLayoutSetting(control, -1)"
              >
                −
              </button>
              <output>{{ layoutSettings[control.key] }} {{ control.unit || 'px' }}</output>
              <button
                type="button"
                :title="`增大${control.label}`"
                :aria-label="`增大${control.label}`"
                :disabled="layoutSettings[control.key] >= control.max"
                @click="adjustLayoutSetting(control, 1)"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="screenshot-button"
          :disabled="isExportingTable || !validMatches.length || imagesLoading"
          @click="downloadTablePng"
        >
          {{ isExportingTable ? '截图中...' : '截图整图' }}
        </button>

        <button
          type="button"
          class="refresh-button"
          :disabled="itemValueLoading"
          @click="refreshItemValues"
        >
          {{ itemValueLoading ? '读取中...' : '刷新材料价值' }}
        </button>
        <label class="switch-row">
          <input v-model="useDefaultItemValues" type="checkbox" :disabled="itemValueLoading" @change="refreshItemValues">
          <span class="switch-track"><span class="switch-thumb"></span></span>
          <span>材料等效理智按一图流默认算法计算</span>
        </label>
      </fieldset>
    </aside>
  </div>
</template>

<style scoped>
.yield-overview-maker {
  --overview-card-width: 1065px;
  --overview-table-width: 845px;
  --overview-portrait-width: 220px;
  --overview-skill-icon-width: 70px;
  --overview-row-title-width: 150px;
  --overview-material-width: 345px;
  --overview-cost-width: 140px;
  --overview-rank-width: 140px;
  --overview-row-height: 96px;
  --overview-material-gap-x: 10px;
  --overview-material-gap-y: 8px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  min-height: calc(100vh - 72px);
  padding: 16px;
  background: #171b20;
  color: #f4f7fb;
}

.maker-panel {
  min-width: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  background: #222831;
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  padding: 0 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: #2b323d;
}

.panel-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0;
}

.theme-button {
  padding: 5px 10px;
  border: 1px solid rgba(127, 183, 255, 0.46);
  border-radius: 6px;
  background: #1f5f99;
  color: #fff;
  cursor: pointer;
}

.preview-shell {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-height: calc(100vh - 164px);
  padding: 24px;
  align-items: flex-start;
  justify-content: flex-start;
  overflow: auto;
  background:
    linear-gradient(135deg, rgba(35, 46, 52, 0.84), rgba(42, 42, 42, 0.88)),
    repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0 1px, transparent 1px 7px);
}

.preview-card {
  flex: 0 0 auto;
  width: var(--overview-card-width);
  margin: 0 auto;
  overflow: hidden;
  background:
    radial-gradient(circle at 80% 8%, rgba(157, 178, 191, 0.2), transparent 34%),
    linear-gradient(145deg, #3d4247, #2c3035);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 22px 52px rgba(0, 0, 0, 0.32);
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-height: 98px;
  padding: 18px 22px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.operator-identity {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.operator-name {
  font-size: 28px;
  line-height: 1.1;
  font-weight: 800;
}

.operator-meta {
  margin-top: 6px;
  color: rgba(255, 255, 255, 0.68);
  font-size: 14px;
}

.brand-mark {
  color: rgba(255, 255, 255, 0.72);
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}

.overview-body {
  display: grid;
  grid-template-columns: var(--overview-portrait-width) var(--overview-table-width);
  align-items: stretch;
}

.portrait-column {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(0, 0, 0, 0.24)),
    repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.035) 0 1px, transparent 1px 9px);
}

.operator-portrait {
  position: absolute;
  left: 50%;
  bottom: 0;
  display: block;
  width: auto;
  height: auto;
  max-width: calc(100% - 8px);
  max-height: calc(100% - 14px);
  transform:
    translate(
      calc(-50% + var(--overview-portrait-offset-x)),
      var(--overview-portrait-offset-y)
    )
    scale(var(--overview-portrait-scale));
  transform-origin: center bottom;
}

.portrait-name {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 30px 14px 13px;
  background: linear-gradient(transparent, rgba(13, 16, 20, 0.86));
  color: rgba(255, 255, 255, 0.94);
  font-size: 21px;
  line-height: 1.1;
  font-weight: 800;
  text-align: center;
}

.portrait-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  color: rgba(255, 255, 255, 0.62);
  font-size: 16px;
}

.portrait-upload-button input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}

.overview-table {
  width: var(--overview-table-width);
  table-layout: fixed;
  border-collapse: collapse;
}

.table-capture-area {
  background:
    radial-gradient(circle at 80% 8%, rgba(157, 178, 191, 0.16), transparent 34%),
    linear-gradient(145deg, #3d4247, #2c3035);
}

.overview-table th {
  height: 60px;
  padding: 0 14px;
  color: #ffffff;
  font-size: 24px;
  line-height: 1.1;
  font-weight: 900;
  text-align: center;
  background: rgba(0, 0, 0, 0.16);
}

.overview-table td {
  height: var(--overview-row-height);
  padding: 16px 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  text-align: center;
  vertical-align: middle;
}

.skill-icon-column {
  width: var(--overview-skill-icon-width);
}

.row-title-column {
  width: var(--overview-row-title-width);
}

.material-column {
  width: var(--overview-material-width);
}

.cost-column {
  width: var(--overview-cost-width);
}

.rank-column {
  width: var(--overview-rank-width);
}

.skill-icon-cell {
  padding-right: 6px;
  padding-left: 6px;
  text-align: center;
}

.skill-icon-cell > div {
  margin: 0 auto;
}

.skill-icon-placeholder {
  width: 58px;
  height: 58px;
}

/* 技能图标：与原先组件 58px（含 2px 蓝色边框）尺寸保持一致 */
.skill-icon-image {
  display: block;
  width: 58px;
  height: 58px;
  margin: 0 auto;
  box-sizing: border-box;
  border: 2px solid rgb(33, 150, 243);
  border-radius: 4px;
}

@media screen and (max-width: 600px) {
  .skill-icon-image {
    width: 40px;
    height: 40px;
    border-width: 1px;
  }
}

.elite2-icon {
  display: block;
  width: 58px;
  height: auto;
  margin: 0 auto;
}

.row-title-cell {
  color: rgba(255, 255, 255, 0.9);
}

.row-title {
  font-size: 24px;
  font-weight: 800;
  line-height: 1.15;
}

.row-subtitle {
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.66);
  font-size: 16px;
  line-height: 1.3;
}

.material-cell {
  padding-right: 14px;
  padding-left: 14px;
  overflow: visible;
  text-align: left;
}

.material-list {
  display: flex;
  flex-direction: column;
  gap: var(--overview-material-gap-y);
  overflow: visible;
}

.material-line {
  display: flex;
  flex-wrap: wrap;
  gap: var(--overview-material-gap-y) var(--overview-material-gap-x);
  align-items: center;
  justify-content: flex-start;
}

.material-entry {
  display: flex;
  width: 44px;
  min-width: 44px;
  height: 44px;
  min-height: 44px;
  align-items: center;
  justify-content: center;
}

.other-materials,
.no-t5-text {
  margin-top: 8px;
  color: #ffffff;
  font-size: 16px;
  line-height: 1.2;
  font-weight: 800;
}

.no-t5-text {
  margin-top: 0;
  color: rgba(255, 255, 255, 0.72);
}

.number-cell {
  color: #ffffff;
  font-size: 28px;
  line-height: 1;
  font-weight: 500;
  text-align: center;
}

.image-theme-light {
  color: #202832;
  background: linear-gradient(145deg, #f6f8fa, #e4e9ee);
  border-color: #c6d0da;
}

.image-theme-light .preview-header {
  border-bottom-color: #c6d0da;
}

.image-theme-light .operator-meta,
.image-theme-light .brand-mark,
.image-theme-light .row-subtitle,
.image-theme-light .no-t5-text {
  color: #566574;
}

.image-theme-light .portrait-column {
  border-right-color: #c6d0da;
  background: repeating-linear-gradient(135deg, #e2e8ee 0 1px, #f1f4f7 1px 9px);
}

.image-theme-light .portrait-placeholder {
  color: #566574;
}

.image-theme-light .table-capture-area {
  background: linear-gradient(145deg, #f6f8fa, #e4e9ee);
}

.image-theme-light .overview-table th {
  color: #202832;
  background: #d6dfe7;
}

.image-theme-light .overview-table td {
  border-top-color: #c6d0da;
}

.image-theme-light .row-title-cell,
.image-theme-light .other-materials,
.image-theme-light .number-cell {
  color: #202832;
}

.image-theme-light .elite2-icon {
  background: #586a79;
  border-radius: 4px;
}

.empty-preview {
  display: flex;
  width: min(920px, 100%);
  min-height: 360px;
  align-items: center;
  justify-content: center;
  border: 1px dashed rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.18);
  color: rgba(255, 255, 255, 0.72);
  font-size: 20px;
}

.control-panel {
  align-self: start;
}

.control-content {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  margin: 0;
  padding: 18px;
  border: 0;
}

.control-label {
  color: rgba(255, 255, 255, 0.78);
  font-size: 14px;
  font-weight: 700;
}

.operator-input {
  width: 100%;
  height: 42px;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  outline: none;
  background: #14181e;
  color: #ffffff;
  font-size: 16px;
}

.operator-input:focus {
  border-color: #7fb7ff;
  box-shadow: 0 0 0 3px rgba(127, 183, 255, 0.18);
}

.status-line {
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(114, 178, 255, 0.12);
  color: #dbeafe;
  font-size: 14px;
  line-height: 1.4;
}

.status-line.warning {
  background: rgba(255, 193, 7, 0.14);
  color: #ffe7a3;
}

.refresh-button,
.screenshot-button {
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  background: #313946;
  color: #ffffff;
  cursor: pointer;
  font-size: 14px;
}

.portrait-control-section {
  display: grid;
  gap: 9px;
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.12);
}

.portrait-control-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: rgba(255, 255, 255, 0.88);
  font-size: 14px;
  font-weight: 800;
}

.portrait-auto-button {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #9ecbff;
  cursor: pointer;
  font-size: 13px;
}

.portrait-auto-button:hover {
  color: #ffffff;
}

.portrait-upload-button {
  display: flex;
  height: 38px;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(127, 183, 255, 0.34);
  border-radius: 6px;
  background: #1f5f99;
  color: #ffffff;
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
}

.portrait-upload-button:hover {
  background: #256da9;
}

.portrait-status {
  color: rgba(255, 255, 255, 0.58);
  font-size: 12px;
  line-height: 1.4;
  word-break: break-all;
}

.portrait-status.warning {
  color: #ffe7a3;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.82);
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
  user-select: none;
}

.switch-row input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.switch-track {
  display: inline-flex;
  width: 42px;
  height: 24px;
  padding: 3px;
  align-items: center;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  background: #14181e;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.switch-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.74);
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.switch-row input:checked + .switch-track {
  border-color: #7fb7ff;
  background: #1f5f99;
}

.switch-row input:checked + .switch-track .switch-thumb {
  transform: translateX(18px);
  background: #ffffff;
}

.control-note {
  color: rgba(255, 255, 255, 0.58);
  font-size: 13px;
  line-height: 1.5;
}

.layout-control-section {
  display: grid;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.layout-control-header,
.layout-control-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.layout-control-header {
  color: rgba(255, 255, 255, 0.9);
  font-size: 14px;
  font-weight: 800;
}

.layout-reset-button {
  padding: 4px 7px;
  border: 0;
  background: transparent;
  color: #9ecbff;
  cursor: pointer;
  font-size: 13px;
}

.layout-reset-button:hover {
  color: #ffffff;
}

.layout-control-label {
  color: rgba(255, 255, 255, 0.7);
  font-size: 13px;
}

.layout-stepper {
  display: grid;
  grid-template-columns: 30px 72px 30px;
  height: 30px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  background: #14181e;
}

.layout-stepper button {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: #313946;
  color: #ffffff;
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
}

.layout-stepper button:hover:not(:disabled) {
  background: #3c4757;
}

.layout-stepper button:disabled {
  cursor: not-allowed;
  opacity: 0.38;
}

.layout-stepper output {
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.9);
  font-variant-numeric: tabular-nums;
  font-size: 13px;
}

.refresh-button,
.screenshot-button {
  height: 38px;
  font-weight: 700;
}

.screenshot-button {
  border-color: rgba(127, 183, 255, 0.34);
  background: #1f5f99;
}

.screenshot-button:hover:not(:disabled) {
  background: #256da9;
}

.refresh-button:disabled,
.screenshot-button:disabled {
  cursor: not-allowed;
  opacity: 0.66;
}

@media (max-width: 1100px) {
  .yield-overview-maker {
    grid-template-columns: 1fr;
  }

  .control-panel {
    order: -1;
  }
}
</style>
