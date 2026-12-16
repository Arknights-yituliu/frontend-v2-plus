<script setup>
// 我的干员页面：展示账号干员练度，支持筛选 / 排序 / Excel 导出 / MAA 培养计划复制，
// 以及森空岛凭证、官网 Token、森空岛扫码三种导入方式。
// ===== 业务接口：干员数据 / 森空岛凭证 / 导入保存 / 手动版 =====
import {createMessage} from "/src/utils/message.js";
import sklandCredentialAPI from "/src/api/backend/sklandCredential.js"
import {
  saveAkAccountOperators,
  listAkAccounts,
  setDefaultAkAccount,
  updateAkAccountNote,
  getAkAccountOperators,
  createAkProfile
} from "/src/api/user-center/gameData.js"
import {
  buildTclOperatorSavePayload,
  toOperatorDataList,
  buildCustomOperatorSavePayload
} from "/src/utils/survey/tclOperatorData.js"
// ===== Vue API、图鉴数据与通用工具 =====
import {onBeforeUnmount, onMounted, ref, computed, watch} from "vue";
import {operatorTableV2} from "/src/utils/gameData.js";
import PROFESSION_DICT from "/src/static/json/operator/profession_dict.json";
import {exportExcel} from '/src/utils/exportExcel.js'
import {dateFormat} from "/src/utils/dateUtil.js";

// ===== 页面样式 =====
import "/src/assets/css/survey/operator.scss";
import "/src/assets/css/survey/operator.phone.scss";
import {operatorFilterCondition, filterOperatorList} from "/src/utils/survey/operatorFilter.js";

// ===== 页面内组件 =====
import OperatorStatisticalTable from "/src/components/survey/OperatorStatisticalTable.vue";
import deepClone from "/src/utils/deepClone.js";
import OperatorBar from "/src/components/survey/OperatorBar.vue";
import OperatorEditBar from "/src/components/survey/OperatorEditBar.vue";
import ImportCommonQuestions from "/src/components/survey/ImportCommonQuestions.vue";
import { getOperatorAvatarUrl, getSkillIconUrl, getEquipIconUrl } from "/src/utils/arknightsResource.js";
import {formatNumber} from "/src/utils/format.js";
import operatorProgressionStatisticsDataCache from "@/plugins/indexedDB/operatorProgressionStatisticsData.js";
import SklandAPI from '/src/utils/survey/skland.js';
import { copyTextToClipboard } from "/src/utils/copyText.js";
import { getUserInfo, userInfo } from "/src/api/user-center/userSession.js";
import { useRoute, useRouter } from "vue-router";
import Login from "/src/pages/account/login.vue";
import QRCode from 'qrcode';

// 职业 / 分支 ID → 中文名映射，导出与详情展示复用
const operatorClassLabelMap = new Map()
for (const profession of PROFESSION_DICT || []) {
  operatorClassLabelMap.set(profession.value, profession.label)
  for (const branch of profession.children || []) {
    operatorClassLabelMap.set(branch.value, branch.label)
  }
}

// 折叠面板（导入 / 筛选 / 列表等区块）的展开状态
const sectionPanels = ref([])
// 路由实例：用于处理 ?openImport=1 直达导入流程
const route = useRoute()
const router = useRouter()

// 森空岛导入相关
const SKLAND_LINK = 'https://www.skland.com/index'
const CONSOLE_CODE = "copy(localStorage.getItem('SK_OAUTH_CRED_KEY')+','+localStorage.getItem('SK_TOKEN_CACHE_KEY')),console.log('已复制到粘贴板')"
const SKLAND_ACCOUNT_SESSION_STORAGE_KEY = 'skland_account_data'

// 官网导入相关
const OFFICIAL_SITE_LINK = 'https://ak.hypergryph.com/user/home'
const HG_ACCOUNT_INFO_URL = 'https://web-api.hypergryph.com/account/info/hg'

// 弹窗与导入流程的共享状态（三种导入方式共用）
const sklandImportDialog = ref(false)
const loginDialog = ref(false)
const sklandInputText = ref('')
const sklandLoading = ref(false)
const sklandImportStep = ref(1) // 当前导入步骤
const sklandCred = ref('')
const sklandToken = ref('')
const playBindingList = ref([])
// 导入方式：先选择并查看说明，再进入正式流程
const selectedImportMethod = ref('')
const importFlowStarted = ref(false)
const sklandImportTab = ref('skland')
const importViewHeight = ref('auto')
// 导入视图高度过渡用的动画帧句柄
let importViewAnimationFrame = 0
// 官网导入：用户粘贴的 account/info/hg 返回内容
const officialTokenText = ref('')
// 官网导入步骤：1-登录官网 / 2-获取 Token / 3-输入凭证
const officialImportStep = ref(1)

// 森空岛扫码登录：二维码、扫码状态与轮询
const sklandQrScanId = ref('') // 扫码会话 ID
const sklandQrImage = ref('') // 渲染出的二维码 data URL
const sklandQrStatusText = ref('') // 扫码状态提示文案
let sklandQrPollTimer = null // 轮询定时器

// 三种导入方式的说明卡片配置：标题、可获取内容、风险提示
const importMethods = [
  {
    key: 'skland',
    title: '使用森空岛凭证',
    avatar: '/avatar/skland-credential.webp',
    subtitle: '直接使用森空岛凭证，获取绑定账号的干员数据。',
    subtitleNote: 'PC端操作方便，移动端略为艰难，安全性较高',
    purpose: [
      '可以获取森空岛账号绑定的明日方舟账号列表',
      '可以获取账号 UID、昵称、区服等信息',
      '可以获取干员持有情况、等级、精英化、潜能、技能等级、模组等级',
      '可以获取仓库物资数量',
    ],
    purposeNote: '这里明日方舟一图流仅一次性使用该token，以获取干员相关数据。',
    warning: [
      '凭证属于敏感信息，泄露后可能被用于读取上述数据。请勿分享给他人或粘贴到无关页面。',
    ],
  },
  {
    key: 'official',
    title: '使用官网 Token',
    avatar: '/avatar/official-token.png',
    subtitle: '通过官网 Token 获取森空岛凭证，再获取绑定账号的干员数据。',
    subtitleNote: 'PC端/移动端都比较方便，务必注意Token安全',
    purpose: [
      '森空岛Token已经够厉害了，但这玩意可以生成森空岛Token。',
    ],
    warning: [
      '官网Token 属于极度敏感信息，泄露后可能被用于生成包括但不限于森空岛凭证在内的很多信息，分享官网Token给他人的危险程度不亚于公开你的账号密码！',
      '无论何时何地，使用官网Token前，请务必确认您已1000%信任该工具，使用该途径则视为您已知晓相关风险。',
      '使用时请确保环境安全，尤其小心会读取剪贴板的程序/APP，复制Token后请尽快使用！',
    ],
  },
  {
    key: 'qr',
    title: '森空岛扫码登录',
    avatar: '/avatar/skland-credential.webp',
    subtitle: '使用森空岛 APP 扫码登录，自动获取凭证并导入干员数据。',
    subtitleNote: 'PC端/移动端都方便，无需复制粘贴凭证，推荐使用',
    purpose: [
      '可以获取森空岛账号绑定的明日方舟账号列表',
      '可以获取账号 UID、昵称、区服等信息',
      '可以获取干员持有情况、等级、精英化、潜能、技能等级、模组等级',
      '可以获取仓库物资数量',
    ],
    purposeNote: '这里明日方舟一图流仅一次性使用该token，以获取干员相关数据。',
    warning: [
      '请使用手机上的森空岛 APP 扫描二维码并在 APP 内确认授权。',
      '二维码约 2 分钟有效，过期后点击"重新生成"即可刷新。',
    ],
  },
]

// 检查用户是否登录
const isUserLoggedIn = computed(() => {
  return !!userInfo.value.token || hasStoredUserToken()
})

// 在新标签页打开官网 / 森空岛页面
function openLinkOnNewPage(url) {
  window.open(url)
}

// 复制文本到剪贴板（用于一键复制控制台取凭证脚本）
function copyText(text) {
  copyTextToClipboard(text)
}

// 解析粘贴的森空岛凭证：去空白去引号后按逗号拆成 cred / token
function getCredAndSecret(text) {
  text = text.replace(/\s+/g, '').replace(/["']/g, '')
  const textArr = text.split(',')
  const cred = textArr[0]
  const token = textArr[1]
  return { cred, token }
}

// 打开导入弹窗，并重置全部导入状态（含扫码轮询）
function openSklandImportDialog() {
  if (manualDirtyCount.value > 0) {
    createMessage({type: 'warn', text: '存在未上传的修改，请先保存到个人存档再导入'})
    return
  }
  sklandImportDialog.value = true
  playBindingList.value = []
  sklandInputText.value = ''
  sklandImportStep.value = 1 // 重置步骤
  sklandImportTab.value = 'skland'
  selectedImportMethod.value = ''
  importFlowStarted.value = false
  officialTokenText.value = ''
  officialImportStep.value = 1 // 重置官网导入步骤
  // 重置扫码登录状态并停止轮询
  stopSklandQrPolling()
  sklandQrScanId.value = ''
  sklandQrImage.value = ''
  sklandQrStatusText.value = ''
}

// 点击说明卡片切换选中态（再次点击取消）
function selectImportMethod(method) {
  selectedImportMethod.value = selectedImportMethod.value === method ? '' : method
}

// 从说明卡片进入正式导入流程；扫码方式立即申请二维码
function startImportFlow(method) {
  selectedImportMethod.value = method
  importFlowStarted.value = true
  sklandImportTab.value = method
  // 扫码方式：进入流程后自动申请二维码
  if (method === 'qr') {
    createSklandQrCode()
  }
}

// 从导入流程返回导入方式选择
function returnToImportMethodSelection() {
  importFlowStarted.value = false
  playBindingList.value = []
}

// 取消导入视图的高度过渡动画
function cancelImportViewAnimationFrame() {
  if (!importViewAnimationFrame) {
    return
  }

  cancelAnimationFrame(importViewAnimationFrame)
  importViewAnimationFrame = 0
}

// 离开当前步骤前记录当前高度，作为过渡起点
function beforeImportViewLeave(element) {
  cancelImportViewAnimationFrame()
  importViewHeight.value = `${element.offsetHeight}px`
}

// 进入新步骤后按新内容高度做过渡
function enterImportView(element) {
  cancelImportViewAnimationFrame()
  importViewAnimationFrame = requestAnimationFrame(() => {
    importViewHeight.value = `${element.offsetHeight}px`
    importViewAnimationFrame = 0
  })
}

// 过渡完成后恢复 auto 高度，避免后续内容变化被锁死
function afterImportViewEnter() {
  importViewHeight.value = 'auto'
}

// 关闭导入弹窗（二次确认），同时停止扫码轮询
function requestCloseImportDialog() {
  if (!sklandImportDialog.value) {
    return
  }

  if (window.confirm('确认关闭导入窗口吗？')) {
    sklandImportDialog.value = false
    stopSklandQrPolling()
  }
}

// 支持 ?openImport=1 直达：展开导入区、打开弹窗，并清理 query 防止重复触发
function openImportFlowFromRoute() {
  if (route.query.openImport !== '1') {
    return
  }

  if (!sectionPanels.value.includes('importExport')) {
    sectionPanels.value = [...sectionPanels.value, 'importExport']
  }

  openSklandImportDialog()

  const nextQuery = {...route.query}
  delete nextQuery.openImport
  router.replace({query: nextQuery})
}

// 同步前要求已登录一图流账号，未登录则弹出登录框
function ensureSklandSyncLogin() {
  if (!hasStoredUserToken()) {
    loginDialog.value = true
    return false
  }

  return true
}

// 登录成功：关闭登录弹窗
function handleLoginSuccess() {
  loginDialog.value = false
}

// 登录弹窗内的跳转（注册 / 找回密码等）
function handleLoginNavigate(routeName) {
  loginDialog.value = false
  router.push({name: routeName})
}

// 森空岛凭证导入：校验凭证并拉取该凭证绑定的明日方舟账号列表
async function getPlayerBindingBySkland() {
  if (!ensureSklandSyncLogin()) {
    return
  }

  if (!sklandInputText.value) {
    createMessage({ type: 'error', text: '请输入森空岛凭证' })
    return
  }
  
  sklandLoading.value = true
  try {
    const { cred, token } = getCredAndSecret(sklandInputText.value)
    sklandCred.value = cred
    sklandToken.value = token
    
    const playBinding = await SklandAPI.getPlayBindingV2('', '', cred, token)
    playBindingList.value = playBinding.bindingList
    
    if (playBinding.bindingList.length === 0) {
      createMessage({ type: 'warn', text: '未找到绑定的明日方舟账号' })
    }
  } catch (error) {
    console.error(error)
    createMessage({ type: 'error', text: '获取账号信息失败' })
  } finally {
    sklandLoading.value = false
  }
}

/**
 * 官网导入：解析第三步粘贴的 JSON（account/info/hg 返回内容）提取 token，
 * 调用后端 /survey/hg/player-binding 换取森空岛 cred/secret，
 * 再自动拉取绑定的明日方舟账号列表
 */
async function getPlayerBindingByOfficialToken() {
  if (!ensureSklandSyncLogin()) {
    return
  }

  if (!officialTokenText.value.trim()) {
    createMessage({ type: 'error', text: '请输入 account/info/hg 返回的内容' })
    return
  }

  // 解析粘贴的 JSON，token 位于 data.content 字段
  let hgToken = ''
  try {
    const parsed = JSON.parse(officialTokenText.value)
    hgToken = parsed?.data?.content || ''
  } catch (e) {
    createMessage({ type: 'error', text: '内容格式不正确，请复制 account/info/hg 返回的完整 JSON' })
    return
  }

  if (!hgToken) {
    createMessage({ type: 'error', text: '未找到 token 字段，请检查复制的内容' })
    return
  }

  // 清除剪贴板中残留的官网 token，避免敏感信息留在系统剪贴板
  copyText('已清除剪贴板内的hgtoken')
  sklandLoading.value = true
  try {
    // 后端用官网 token 换取森空岛凭证，返回 { cred, secret }
    const result = await sklandCredentialAPI.getCredByHgToken({ token: hgToken })
    const { cred, token } = result.data
    sklandCred.value = cred
    sklandToken.value = token
    // 用换取的凭证自动拉取账号列表
    const playBinding = await SklandAPI.getPlayBindingV2('', '', cred, token)
    playBindingList.value = playBinding.bindingList

    if (playBinding.bindingList.length === 0) {
      createMessage({ type: 'warn', text: '未找到绑定的明日方舟账号' })
    }
  } catch (error) {
    console.error(error)
    createMessage({ type: 'error', text: '获取账号信息失败' })
  } finally {
    sklandLoading.value = false
  }
}

/**
 * 森空岛扫码登录：申请二维码并渲染，随后开始轮询扫码状态
 */
async function createSklandQrCode() {
  sklandLoading.value = true
  sklandQrStatusText.value = '正在生成二维码…'
  playBindingList.value = []
  try {
    const res = await sklandCredentialAPI.createSklandQrCode()
    const { scanId, qrContent } = res.data
    sklandQrScanId.value = scanId
    // 用 qrContent（deep link）渲染二维码图片
    sklandQrImage.value = await QRCode.toDataURL(qrContent, {width: 220, margin: 1})
    sklandQrStatusText.value = '请使用森空岛 APP 扫描二维码'
    startSklandQrPolling()
  } catch (error) {
    console.error(error)
    sklandQrStatusText.value = ''
    createMessage({type: 'error', text: '生成二维码失败，请稍后重试'})
  } finally {
    sklandLoading.value = false
  }
}

/**
 * 重新生成二维码：停止旧轮询后重新申请
 */
function refreshSklandQrCode() {
  stopSklandQrPolling()
  sklandQrImage.value = ''
  createSklandQrCode()
}

/**
 * 停止扫码状态轮询
 */
function stopSklandQrPolling() {
  if (sklandQrPollTimer) {
    clearInterval(sklandQrPollTimer)
    sklandQrPollTimer = null
  }
}

/**
 * 开始轮询扫码状态（约 2 秒一次，二维码约 2 分钟有效）
 */
function startSklandQrPolling() {
  stopSklandQrPolling()
  sklandQrPollTimer = setInterval(async () => {
    try {
      const res = await sklandCredentialAPI.checkSklandQrStatus(sklandQrScanId.value)
      const data = res.data
      if (data.status === 0) {
        // 用户已确认：停止轮询，用凭证拉取账号列表
        stopSklandQrPolling()
        sklandCred.value = data.cred
        sklandToken.value = data.token
        sklandQrStatusText.value = '扫码成功，正在获取账号列表…'
        const playBinding = await SklandAPI.getPlayBindingV2('', '', data.cred, data.token)
        playBindingList.value = playBinding.bindingList
        sklandQrStatusText.value = playBinding.bindingList.length > 0
            ? '请选择要导入的账号：'
            : '未找到绑定的明日方舟账号'
        if (playBinding.bindingList.length === 0) {
          createMessage({type: 'warn', text: '未找到绑定的明日方舟账号'})
        }
      } else if (data.status === 102) {
        // 二维码过期：停止轮询，提示重新生成
        stopSklandQrPolling()
        sklandQrStatusText.value = '二维码已过期，请点击"重新生成"'
        createMessage({type: 'warn', text: '二维码已过期，请重新生成'})
      }
      // status 100/101：未扫码/已扫码待确认，继续轮询
    } catch (error) {
      console.error(error)
      // 单次轮询失败不中断，等待下次；如请求已过期则停止
      if (!sklandQrScanId.value) {
        stopSklandQrPolling()
      }
    }
  }, 2000)
}

/**
 * 根据选中的绑定账号同步干员数据到一图流
 * @param {Object} binding 森空岛绑定账号信息（uid/nickName/channelName 等）
 */
async function getPlayerDataAndSync(binding) {
  const { uid, nickName, channelName, channelMasterId } = binding

  if (!ensureSklandSyncLogin()) {
    return
  }
  
  sklandLoading.value = true
  createMessage({ type: 'info', text: '正在同步干员数据，请稍候...' })
  
  try {
    // 拉取账号仓库（含干员）数据，并补上昵称 / 区服等账号标识
    // 时装只在 player/info 里，与仓库并行获取；获取失败时跳过 skins 字段，不影响干员上报
    const [warehouseData, skins] = await Promise.all([
      SklandAPI.getWarehouseInfo(uid, sklandCred.value, sklandToken.value),
      SklandAPI.getPlayerSkins(uid, sklandCred.value, sklandToken.value),
    ])
    warehouseData.channelName = channelName
    warehouseData.channelMasterId = channelMasterId
    warehouseData.nickName = nickName
    // 全量对齐语义：player/info 返回的就是完整时装集合，直接整份上报
    if (skins && skins.length > 0) {
      warehouseData.skins = skins
    }
    // 缓存本次导入的账号快照，供账号总览等页面复用
    sessionStorage.setItem(SKLAND_ACCOUNT_SESSION_STORAGE_KEY, JSON.stringify({
      ...warehouseData,
      nickName,
      channelName,
      channelMasterId,
      importedAt: new Date().toISOString(),
    }))

    // 转成一图流后端的保存结构后提交
    const payload = buildTclOperatorSavePayload(warehouseData)
    if (payload.operators.length === 0) {
      createMessage({ type: 'warn', text: '未获取到干员数据，无法同步' })
      return
    }

    await saveAkAccountOperators(payload)
    createMessage({ type: 'success', text: '干员数据已同步到我的干员！' })
    getOperatorData()
    sklandImportDialog.value = false
    
  } catch (error) {
    console.error(error)
    createMessage({ type: 'error', text: '同步干员数据失败' })
  } finally {
    sklandLoading.value = false
  }
}



//后端返回的用户干员信息
let operatorList = ref([])  //干员列表
//前端筛选后的干员信息
let displayOperatorList = ref([])  //干员列表

// 用户历史导入（已绑定）的游戏账号列表，默认账号在前
const akAccountList = ref([])
const currentAccountKey = ref('')
const switchingAccountKey = ref('')
const loadingOperatorData = ref(false)

function accountKey(account) {
  return `${account.source}:${account.akUid}`
}

const noteDialog = ref(false)
const noteAccount = ref(null)
const noteDraft = ref('')
const noteSaving = ref(false)
const noteLimit = 255
const canSaveNote = computed(() => noteAccount.value && noteDraft.value.length <= noteLimit &&
    noteDraft.value !== (noteAccount.value.note ?? ''))

function openNoteDialog(account) {
  noteAccount.value = account
  noteDraft.value = account.note ?? ''
  noteDialog.value = true
}

async function saveAccountNote() {
  if (noteSaving.value || !canSaveNote.value) return
  const {akUid, source} = noteAccount.value
  noteSaving.value = true
  try {
    const result = await updateAkAccountNote({akUid, source, note: noteDraft.value})
    noteAccount.value.note = result.note
    noteDialog.value = false
    createMessage({type: 'success', text: result.note ? '备注已保存' : '备注已清除'})
  } catch (error) {
    // 接口拦截器已提示错误，保留草稿以便重试。
    console.error(error)
  } finally {
    noteSaving.value = false
  }
}

// 干员练度大数据：charId → 各等级 / 技能 / 模组的全服达成率
let operatorProgressionStatisticsMap = new Map()

// 练度推荐阈值：技能专三 / 模组 / 精一 / 精二，null 表示该维度未启用
const recommendThreshold = ref(null)
const recommendEquipThreshold = ref(null)
const recommendElite1Threshold = ref(null)
const recommendEliteThreshold = ref(null)
// 阈值选项：以百分比为主，0.325 为保留的特殊分位值
const recommendThresholdOptions = [90, 80, 70, 60, 50, 40, 30, 20, 10, 0.325]
const recommendEliteThresholdOptions = [90, 80, 70, 60, 50, 40, 30, 20, 10, 0.325]
// 是否隐藏已达成推荐目标的干员
const hideCompletedRecommendedOperators = ref(false)
// 筛选面板中展示的筛选维度及顺序
const displayOperatorFilterModules = ['profession', 'rarity', 'date', 'itemObtainApproach', 'own']

// 本地是否已保存一图流登录 token
function hasStoredUserToken() {
  const token = localStorage.getItem("USER_TOKEN")
  return Boolean(token && token !== 'null' && token !== 'undefined')
}

// 按当前筛选条件重新计算展示列表
function refreshDisplayOperatorList() {
  displayOperatorList.value = filterOperatorList(operatorList.value)
}

// 切换模式时默认筛选六星。卡片模式下仅切换账号时，保留用户选择的星级和其他筛选。
function applyAccountFilters({reset = false} = {}) {
  if (reset || listMode.value) {
    for (const [key, group] of Object.entries(operatorFilterCondition.value)) {
      for (const condition of group.conditions) {
        condition.action = key === 'rarity' && condition.value === 6
      }
    }
  }
  // 列表模式同时展示未招募干员，方便修改持有状态。
  for (const condition of operatorFilterCondition.value.own.conditions) {
    condition.action = !listMode.value && condition.value === true
  }
  refreshDisplayOperatorList()
}

// 以干员图鉴为基准合并用户数据：未持有干员补 0 并标记 own=false
function createOperatorList(list = []) {
  const operatorMap = {}
  for (const item of list) {
    operatorMap[item.charId] = item
  }

  // 以图鉴为遍历基准，保证所有干员都出现在列表中
  const tmpList = []
  for (const charId in operatorTableV2) {
    const sourceOperator = operatorTableV2[charId]
    // 深拷贝图鉴数据作为模板，避免改动 operatorTableV2 原对象
    let formatData = deepClone(sourceOperator)

    // 用户数据缺失时补一套零值，视为未招募
    let item = {}
    if (operatorMap[charId]) {
      item = operatorMap[charId]
    } else {
      item = {
        elite: 0,
        level: 0,
        potential: 0,
        mainSkill: 0,
        skill1: 0,
        skill2: 0,
        skill3: 0,
        modX: 0,
        modY: 0,
        modD: 0,
        modA: 0,
        modB: 0,
        own: false
      }
    }

    // 把用户练度字段覆盖到图鉴模板上（后端可能缺字段，统一兜底为 0）
    formatData.elite = item.elite
    formatData.level = item.level
    formatData.potential = item.potential
    formatData.mainSkill = item.mainSkill
    formatData.skill1 = item.skill1
    formatData.skill2 = item.skill2
    formatData.skill3 = item.skill3
    formatData.modX = item.modX ?? 0
    formatData.modY = item.modY ?? 0
    formatData.modD = item.modD ?? 0
    formatData.own = item.own
    formatData.modA = item.modA ?? 0
    formatData.modB = item.modB ?? 0

    tmpList.push(formatData)
  }

  return tmpList
}

// 仅保留有条件的筛选维度，供筛选面板渲染
const displayOperatorFilterCondition = computed(() => {
  return displayOperatorFilterModules
      .map((module) => ({module, conditions: operatorFilterCondition.value[module]}))
      .filter((item) => item.conditions)
})

// 读取干员练度大数据（IndexedDB 缓存），用于练度推荐与详情对比
async function getCharStatisticsResult() {
  const data = await operatorProgressionStatisticsDataCache.getData();
  let {result} = data

  for (const item of result) {
      operatorProgressionStatisticsMap.set(item.charId,item)
  }
}

// 首屏即预加载，供推荐计算与详情弹窗使用
getCharStatisticsResult()

// 技能专精推荐：专三达成率 ≥ 阈值 → 记录需要专三的技能下标
const operatorRecommendedSkillSourceMap = computed(() => {
  const recommendedMap = new Map()
  const threshold = recommendThreshold.value

  if (!threshold) {
    return recommendedMap
  }

  for (const operator of displayOperatorList.value) {
    const result = operatorProgressionStatisticsMap.get(operator.charId)

    if (!result || !Array.isArray(operator.skills)) {
      continue
    }

    // rank3 达成率换算为百分比后与阈值比较
    const recommendedSkillIndexes = operator.skills.reduce((indexes, _, index) => {
      const ranks = result[`skill${index + 1}`]
      if (!ranks) {
        return indexes
      }

      const masteryRank3Rate = (ranks.rank3 || 0) * 100
      if (masteryRank3Rate >= threshold) {
        indexes.push(index)
      }

      return indexes
    }, [])

    if (recommendedSkillIndexes.length > 0) {
      recommendedMap.set(operator.charId, recommendedSkillIndexes)
    }
  }

  return recommendedMap
})

// 模组推荐：模组各级解锁率之和 ≥ 阈值 → 记录建议解锁的模组下标
const operatorRecommendedEquipSourceMap = computed(() => {
  const recommendedMap = new Map()
  const threshold = recommendEquipThreshold.value

  if (!threshold) {
    return recommendedMap
  }

  for (const operator of displayOperatorList.value) {
    const result = operatorProgressionStatisticsMap.get(operator.charId)

    if (!result || !Array.isArray(operator.equip)) {
      continue
    }

    const recommendedEquipIndexes = operator.equip.reduce((indexes, equip, index) => {
      const ranks = result[`mod${equip.typeName2}`]
      if (!ranks) {
        return indexes
      }

      // 一 / 二 / 三级解锁率合计，作为模组解锁热度
      const unlockRate = ((ranks.rank1 || 0) + (ranks.rank2 || 0) + (ranks.rank3 || 0)) * 100
      if (unlockRate >= threshold) {
        indexes.push(index)
      }

      return indexes
    }, [])

    if (recommendedEquipIndexes.length > 0) {
      recommendedMap.set(operator.charId, recommendedEquipIndexes)
    }
  }

  return recommendedMap
})
// 精二推荐：精二达成率 ≥ 阈值 → 记录 charId
const operatorRecommendedEliteSourceSet = computed(() => {
  const recommendedSet = new Set()
  const threshold = recommendEliteThreshold.value

  if (!threshold) {
    return recommendedSet
  }

  for (const operator of displayOperatorList.value) {
    const result = operatorProgressionStatisticsMap.get(operator.charId)
    const eliteRate = (result?.elite?.rank2 || 0) * 100

    if (eliteRate >= threshold) {
      recommendedSet.add(operator.charId)
    }
  }

  return recommendedSet
})

// 精一推荐：精一（含精二）达成率 ≥ 阈值 → 记录 charId
const operatorRecommendedElite1SourceSet = computed(() => {
  const recommendedSet = new Set()
  const threshold = recommendElite1Threshold.value

  if (!threshold) {
    return recommendedSet
  }

  for (const operator of displayOperatorList.value) {
    const result = operatorProgressionStatisticsMap.get(operator.charId)
    const eliteRate = ((result?.elite?.rank1 || 0) + (result?.elite?.rank2 || 0)) * 100

    if (eliteRate >= threshold) {
      recommendedSet.add(operator.charId)
    }
  }

  return recommendedSet
})

// 是否启用了任一练度推荐阈值（决定推荐列与相关筛选是否生效）
const hasActiveRecommendFilter = computed(() => {
  return Boolean(
      recommendThreshold.value ||
      recommendEquipThreshold.value ||
      recommendElite1Threshold.value ||
      recommendEliteThreshold.value
  )
})

// 技能推荐是否已达标：被推荐的技能全部专三
function hasCompletedSkillRecommendation(operator) {
  const recommendedSkillIndexes = operatorRecommendedSkillSourceMap.value.get(operator.charId) || []
  if (recommendedSkillIndexes.length > 0) {
    return recommendedSkillIndexes.every((index) => operator[`skill${index + 1}`] === 3)
  }

  return true
}

// 模组推荐是否已达标：被推荐的模组均已解锁（等级 > 0）
function hasCompletedEquipRecommendation(operator) {
  const recommendedEquipIndexes = operatorRecommendedEquipSourceMap.value.get(operator.charId) || []

  if (recommendedEquipIndexes.length > 0) {
    return recommendedEquipIndexes.every((index) => {
      const equip = operator.equip?.[index]
      if (!equip) {
        return false
      }

      return (operator[`mod${equip.typeName2}`] || 0) > 0
    })
  }

  return true
}

// 精一推荐是否已达标
function hasCompletedElite1Recommendation(operator) {
  if (!operatorRecommendedElite1SourceSet.value.has(operator.charId)) {
    return true
  }

  return operator.elite >= 1
}

// 精二推荐是否已达标
function hasCompletedEliteRecommendation(operator) {
  if (!operatorRecommendedEliteSourceSet.value.has(operator.charId)) {
    return true
  }

  return operator.elite === 2
}

// 在全部启用的推荐维度下是否已达标（供「隐藏已达标干员」使用）
function isOperatorRecommendationCompleted(operator) {
  const activeConditions = []

  if (recommendThreshold.value) {
    activeConditions.push(hasCompletedSkillRecommendation(operator))
  }

  if (recommendEquipThreshold.value) {
    activeConditions.push(hasCompletedEquipRecommendation(operator))
  }

  if (recommendElite1Threshold.value) {
    activeConditions.push(hasCompletedElite1Recommendation(operator))
  }

  if (recommendEliteThreshold.value) {
    activeConditions.push(hasCompletedEliteRecommendation(operator))
  }

  return activeConditions.length > 0 && activeConditions.every(Boolean)
}

// MAA Operator Progression (OperProgress) does not support any of Amiya's three forms
const MAA_UNSUPPORTED_CHAR_IDS = new Set(['char_002_amiya', 'char_1001_amiya2', 'char_1037_amiya3'])

/**
 * Converts the unmet highlighted targets of owned operators in the current filter into MAA Operator Progression plans.
 * Mastery targets carry their Elite 2 and skill level 7 prerequisites; modules are outside MAA's scope and only counted.
 */
function buildMaaOperProgressPlans() {
  const plans = []
  let ignoredEquipCount = 0
  let ignoredAmiyaCount = 0

  for (const operator of visibleOperatorList.value) {
    if (!operator.own) {
      continue
    }

    // 需要补到专三的技能位置（0 表示该技能无需专三）
    const skillMastery = [0, 0, 0]
    for (const index of operatorRecommendedSkillSourceMap.value.get(operator.charId) || []) {
      if ((operator[`skill${index + 1}`] || 0) < 3) {
        skillMastery[index] = 3
      }
    }
    const needMastery = skillMastery.some((level) => level > 0)

    // 有专三需求时至少要精二，否则按推荐档位设定精英化目标
    let eliteTarget = needMastery ? 2 : 0
    if (operatorRecommendedEliteSourceSet.value.has(operator.charId)) {
      eliteTarget = 2
    } else if (operatorRecommendedElite1SourceSet.value.has(operator.charId)) {
      eliteTarget = Math.max(eliteTarget, 1)
    }

    for (const index of operatorRecommendedEquipSourceMap.value.get(operator.charId) || []) {
      if (!(operator[`mod${operator.equip[index].typeName2}`] > 0)) {
        ignoredEquipCount++
      }
    }

    // MAA 计划字段：role 为职业英文名（首字母大写、其余小写）
    const plan = {role: operator.profession.charAt(0) + operator.profession.slice(1).toLowerCase(), name: operator.name}
    if (eliteTarget > operator.elite) {
      plan.elite = eliteTarget
    }
    // 专三的前提是技能等级先到 7 级
    if (needMastery && (operator.mainSkill || 0) < 7) {
      plan.skill_level = 7
    }
    if (needMastery) {
      plan.skill_mastery = skillMastery
    }
    if (Object.keys(plan).length === 2) {
      continue
    }

    if (MAA_UNSUPPORTED_CHAR_IDS.has(operator.charId)) {
      ignoredAmiyaCount++
      continue
    }
    plans.push(plan)
  }

  return {plans, ignoredEquipCount, ignoredAmiyaCount}
}

// 复制 MAA 干员培养计划：跳过模组与阿米娅，并在提示中说明忽略数量
function copyMaaOperProgressPlans() {
  const {plans, ignoredEquipCount, ignoredAmiyaCount} = buildMaaOperProgressPlans()
  const ignored = [
    ignoredEquipCount > 0 ? `${ignoredEquipCount} 条干员模组培养条目` : '',
    ignoredAmiyaCount > 0 ? `${ignoredAmiyaCount} 条阿米娅培养条目` : '',
  ].filter(Boolean).join('、')
  const ignoredText = ignored ? `（因 MAA 暂不支持，已忽略 ${ignored}）` : ''

  if (plans.length === 0) {
    createMessage({type: 'warn', text: `当前筛选中没有需要培养的已招募干员${ignoredText}`})
    return
  }

  // 拼接成 MAA「干员培养」可读取的 JSON 数组格式
  const text = `[\n${plans.map((plan) => `  ${JSON.stringify(plan)}`).join(',\n')}\n]`
  copyTextToClipboard(text, (success) => {
    createMessage(success
      ? {type: 'success', text: `已复制 ${plans.length} 名干员的培养计划，请在 MAA「干员培养」中点击「从剪贴板读取」${ignoredText}`}
      : {type: 'error', text: '复制失败，请检查浏览器剪贴板权限'})
  })
}

// 最终渲染列表：筛选结果 + 可选的「隐藏已达标推荐干员」
const visibleOperatorList = computed(() => {
  let operatorList = displayOperatorList.value

  if (hideCompletedRecommendedOperators.value && hasActiveRecommendFilter.value) {
    operatorList = operatorList.filter((operator) => !isOperatorRecommendationCompleted(operator))
  }

  return operatorList
})

// 练度对比弹窗：明细数据、显示开关、当前查看的干员
let operatorsStatisticsDetail = ref({})

let operatorsStatisticsDetailDialog = ref(false)

let operatorsStatisticsDetailOperator = ref({})

// 弹窗表头：等级一 / 二 / 三对应各技能、模组等级的达成率
const detailHeader = [
  {title: '', sortable: false, align: 'center'},
  {title: '等级一', sortable: false, align: 'center'},
  {title: '等级二', sortable: false, align: 'center'},
  {title: '等级三', sortable: false, align: 'center'}
]



// 打开练度对比弹窗：汇总该干员技能 / 模组的全服达成率，并高亮本人已达等级
function openOperatorsStatisticsDetail(operator) {

  const {charId,elite,skill1,skill2,skill3,modX,modY,modD,modA} = operator

  if(!operatorProgressionStatisticsMap.get(charId)){
    return
  }

  operatorsStatisticsDetailOperator.value = operator

  const result = operatorProgressionStatisticsMap.get(charId)
  const skillList = Array.isArray(result.skills) ? result.skills : []
  const equipList = Array.isArray(result.equip) ? result.equip : []
  // 汇总成弹窗表格行：先技能、后模组
  const data = []

  const playerSkillRankList = [skill1,skill2,skill3]

  // 技能达成率：等级一 / 二 / 三 分别对应专精 1 / 2 / 3
  for (let index = 0; index < skillList.length; index++) {
    const info = skillList[index]
    const playerSkillRank = playerSkillRankList[index]

    const ranks = result[`skill${index + 1}`]
    if(!info || !ranks){
      continue
    }
    const item = {
      //v2 数据中技能字段为 skills(元素含 skillName/skillIcon)
      label: info.skillName,
      type: 'skill',
      iconId: info.skillIcon,
      ranks: [
        {
          highlight: playerSkillRank === 1,
          rate:formatNumber(ranks.rank1 * 100)
        },
        {
          highlight: playerSkillRank === 2,
          rate:formatNumber(ranks.rank2 * 100)
        },
        {
          highlight: playerSkillRank === 3,
          rate:formatNumber(ranks.rank3 * 100)
        }
      ]
    }
    data.push(item)
  }



  // 模组达成率：按模组类型（X / Y / D / A / B）取对应统计
  for (const info of equipList) {
    const playerEquipRank = operator[`mod${info.typeName2}`]
    const ranks = result[`mod${info.typeName2}`]
    if(!info || !ranks){
      continue
    }
    const item = {
      label: info.uniEquipName,
      type: 'equip',
      iconId: info.typeIcon,
      ranks: [
        {
          highlight: playerEquipRank === 1,
          rate:formatNumber(ranks.rank1 * 100)
        },
        {
          highlight: playerEquipRank === 2,
          rate:formatNumber(ranks.rank2 * 100)
        },
        {
          highlight: playerEquipRank === 3,
          rate:formatNumber(ranks.rank3 * 100)
        }
      ]
    }
    data.push(item)
  }

  operatorsStatisticsDetail.value = data
  operatorsStatisticsDetailDialog.value = true

}


// 本人已达到的等级回传给模板，用于高亮样式
function playProgressionHighlight(highlight){
  if(highlight){
    return 'highlight'
  }
}

/**
 * 拉取当前用户历史导入（已绑定）的游戏账号列表向页面展示
 */
async function loadAkAccountList() {
  akAccountList.value = hasStoredUserToken() ? (await listAkAccounts()) || [] : []
  return akAccountList.value
}

/**
 * 格式化账号接口返回的日期，展示为「YYYY-MM-DD HH:mm」
 * @param {string} rawTime 创建或更新时间
 * @returns {string} 展示用日期文本，无法解析时原样返回
 */
function formatAkAccountDate(rawTime) {
  const date = new Date(rawTime)
  if (Number.isNaN(date.getTime())) {
    return String(rawTime)
  }
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * 切换到指定历史导入账号：拉取该账号的干员数据并刷新列表，同时把该账号设为默认数据来源
 * @param {Object} account 游戏账号
 */
async function switchAkAccount(account) {
  if (!account?.akUid || accountKey(account) === currentAccountKey.value ||
      switchingAccountKey.value || loadingOperatorData.value || manualSaving.value) {
    return
  }

  // 存在未上传的修改时先阻止切换，避免未保存的改动丢失
  if (manualDirtyCount.value > 0) {
    createMessage({type: 'warn', text: '存在未上传的修改，请先上传后再切换账号'})
    return
  }

  switchingAccountKey.value = accountKey(account)
  try {
    const operatorPayload = await getAkAccountOperators(account.akUid, account.source)
    const list = toOperatorDataList(operatorPayload?.items)
    operatorList.value = createOperatorList(list)
    currentAccountKey.value = accountKey(account)
    applyAccountFilters()
    createMessage({type: 'success', text: `已切换至账号 ${account.akUid}，共 ${list.length} 条数据`})

    // 切换成功后保存默认数据来源，下次进入页面优先读取它
    // 设置失败不影响本次切换，错误提示由 tclService 响应拦截器统一弹出
    if (account.source) {
      try {
        await setDefaultAkAccount({akUid: account.akUid, source: account.source})
        for (const item of akAccountList.value) {
          item.defaultFlag = accountKey(item) === accountKey(account)
        }
      } catch (error) {
        console.error(error)
      }
    }
  } catch (error) {
    console.error(error)
  } finally {
    switchingAccountKey.value = ''
  }
}

/**
 * 找回填写过的角色信息
 */
async function getOperatorData() {
  if (loadingOperatorData.value) return
  loadingOperatorData.value = true
  try {
    const accounts = await loadAkAccountList()
    const account = accounts.find((item) => item.defaultFlag) ?? accounts[0]
    const payload = account ? await getAkAccountOperators(account.akUid, account.source) : undefined
    const list = toOperatorDataList(payload?.items)
    currentAccountKey.value = account ? accountKey(account) : ''
    sectionPanels.value = list.length > 0 ? [] : ['importExport']
    operatorList.value = createOperatorList(list)
    applyAccountFilters()
    if (account) createMessage({type: 'success', text: `导入了 ${list.length} 条数据`})
  } catch {
    sectionPanels.value = ['importExport']
  } finally {
    loadingOperatorData.value = false
  }
}

/**
 * 筛选干员
 * @param func 筛选函数
 * @param index 传入筛选条件索引
 */
function addFilterConditionAndFilterOperator (func, index){
  func(index)
  refreshDisplayOperatorList()
}

// ===== 列表模式（手动修改版干员数据）=====
// 是否处于列表模式：列表视图可直接修改干员的全部练度字段与是否持有
const listMode = ref(false)
// 列表模式下可选的等级范围
const operatorLevelOptions = Array.from({length: 91}, (_, index) => index)
// 列表模式下精英化 / 技能专精 / 模组等级的可选范围
const operatorEliteOptions = [0, 1, 2]
const operatorMasteryOptions = [0, 1, 2, 3]
const operatorModuleOptions = [0, 1, 2, 3]
// 手动版数据的保存中状态
const manualSaving = ref(false)
const customUploadDialog = ref(false)
const createProfileOption = 'new'
const uploadProfileUid = ref(createProfileOption)
const uploadProfileSuffix = ref('')
const personalProfiles = computed(() => akAccountList.value.filter((account) => account.source !== 'skland'))
const selectedUploadProfile = computed(() => personalProfiles.value.find((account) => account.akUid === uploadProfileUid.value))
const uploadProfileOptions = computed(() => [
  ...personalProfiles.value.map(({akUid, note}) => ({title: note ? `${akUid} · ${note}` : akUid, value: akUid})),
  {title: '创建或获取个人存档', value: createProfileOption},
])
const validUploadProfile = computed(() =>
  uploadProfileUid.value === createProfileOption
    ? /^[0-9]$/.test(uploadProfileSuffix.value)
    : Boolean(selectedUploadProfile.value),
)
// 本次编辑中发生变更、待保存的干员 charId 集合
const manualDirtyCharIds = ref(new Set())
// 列表模式图标下拉菜单：{ operator, field, options, top, left }
const operatorIconMenu = ref(null)
// 待保存的干员数量
const manualDirtyCount = computed(() => manualDirtyCharIds.value.size)

// 各练度字段的取值范围：[最小值, 最大值]，超出范围时按范围裁剪
const OPERATOR_EDIT_VALUE_RANGES = {
  elite: [0, 2],
  level: [0, 90],
  potential: [0, 6],
  mainSkill: [0, 7],
  skill1: [0, 3],
  skill2: [0, 3],
  skill3: [0, 3],
  modX: [0, 3],
  modY: [0, 3],
  modD: [0, 3],
  modA: [0, 3],
  modB: [0, 3],
}

/**
 * 归一化手动编辑的数值：转为整数并按字段范围裁剪
 * @param {string} field 干员字段名
 * @param {*} value 输入值
 * @returns {number} 合法数值
 */
function normalizeOperatorEditValue(field, value) {
  const [min, max] = OPERATOR_EDIT_VALUE_RANGES[field] || [0, 255]
  const number = Math.round(Number(value) || 0)
  return Math.min(Math.max(number, min), max)
}

/**
 * 取消持有时清零全部练度字段，避免出现「未持有但等级很高」的数据
 * @param {Object} operator 干员记录
 */
function resetOperatorProgression(operator) {
  operator.elite = 0
  operator.level = 0
  operator.potential = 0
  operator.mainSkill = 0
  operator.skill1 = 0
  operator.skill2 = 0
  operator.skill3 = 0
  operator.modX = 0
  operator.modY = 0
  operator.modD = 0
  operator.modA = 0
  operator.modB = 0
}

/**
 * 处理列表中的练度 / 持有变更：更新字段并标记为待保存
 * @param {Object} operator 干员记录
 * @param {string} field 字段名
 * @param {*} value 新值
 */
function handleOperatorFieldUpdate(operator, field, value) {
  if (!listMode.value || !operator || loadingOperatorData.value || switchingAccountKey.value || manualSaving.value) {
    return
  }

  if (field === 'own') {
    operator.own = Boolean(value)
    if (!operator.own) {
      resetOperatorProgression(operator)
    }
  } else {
    operator[field] = normalizeOperatorEditValue(field, value)
  }

  // Set 为响应式集合，add 后待保存数量会同步更新
  manualDirtyCharIds.value.add(operator.charId)
}

/**
 * 构建列表模式图标下拉菜单的可选项
 * @param {string} field 待修改字段
 * @returns {Array<{label: string, value: *}>} 菜单选项
 */
function getOperatorIconMenuOptions(field) {
  if (field === 'elite') {
    return ['精零', '精一', '精二'].map((label, index) => ({label, value: index}))
  }

  if (field === 'level') {
    return operatorLevelOptions.map((value) => ({label: `等级 ${value}`, value}))
  }

  if (field.startsWith('skill')) {
    return operatorMasteryOptions.map((value) => ({label: `专精 ${value}`, value}))
  }

  if (field.startsWith('mod')) {
    return operatorModuleOptions.map((value) => ({label: `模组 ${value}`, value}))
  }

  return []
}

/**
 * 打开图标下拉菜单：根据被点击图标的位置计算菜单坐标
 * @param {MouseEvent|KeyboardEvent} event 点击 / 回车事件
 * @param {Object} operator 干员记录
 * @param {string} field 待修改字段
 */
function openOperatorIconMenu(event, operator, field) {
  if (!listMode.value || !operator) {
    return
  }

  const options = getOperatorIconMenuOptions(field)
  if (!options.length) {
    return
  }

  const rect = event.currentTarget.getBoundingClientRect()
  const menuHeight = Math.min(options.length * 34 + 8, 280)
  const openAbove = rect.bottom + 4 + menuHeight > window.innerHeight
  operatorIconMenu.value = {
    operator,
    field,
    options,
    top: openAbove ? Math.max(4, rect.top - menuHeight - 4) : rect.bottom + 4,
    left: Math.min(rect.left, Math.max(4, window.innerWidth - 152)),
  }
}

/**
 * 关闭图标下拉菜单
 */
function closeOperatorIconMenu() {
  operatorIconMenu.value = null
}

/**
 * 判断菜单选项是否为当前字段值
 * @param {{label: string, value: *}} option 菜单选项
 * @returns {boolean} 是否为当前值
 */
function isOperatorIconMenuOptionActive(option) {
  const menu = operatorIconMenu.value
  if (!menu) {
    return false
  }

  const current = menu.field === 'own' ? Boolean(menu.operator.own) : Number(menu.operator[menu.field] ?? 0)
  return current === option.value
}

/**
 * 应用菜单选项：写入字段并关闭菜单
 * @param {*} value 选中的值
 */
function applyOperatorIconMenuOption(value) {
  const menu = operatorIconMenu.value
  if (!menu) {
    return
  }

  const isSameValue = isOperatorIconMenuOptionActive({value})
  if (!isSameValue) {
    handleOperatorFieldUpdate(menu.operator, menu.field, value)
  }
  closeOperatorIconMenu()
}

/**
 * 在卡片视图与列表视图之间切换：列表视图可直接修改干员等级与是否持有
 */
function toggleOperatorViewMode() {
  if (!listMode.value && !hasStoredUserToken()) {
    loginDialog.value = true
    return
  }

  listMode.value = !listMode.value
  applyAccountFilters({reset: true})
}

function openCustomUploadDialog() {
  if (!hasStoredUserToken()) {
    loginDialog.value = true
    return
  }
  const profile = personalProfiles.value.find((account) => accountKey(account) === currentAccountKey.value)
  uploadProfileUid.value = profile?.akUid ?? createProfileOption
  uploadProfileSuffix.value = ''
  customUploadDialog.value = true
}

/** 将当前列表完整保存到选定的个人存档。 */
async function saveManualOperatorData() {
  if (manualSaving.value || operatorList.value.length === 0 || !validUploadProfile.value) return
  if (!hasStoredUserToken()) {
    loginDialog.value = true
    return
  }

  const operators = operatorList.value
  manualSaving.value = true
  try {
    const subaccountUid = uploadProfileUid.value
    if (subaccountUid === createProfileOption) {
      const {uid} = await getUserInfo()
      if (!/^[1-9][0-9]*$/.test(String(uid))) {
        createMessage({type: 'error', text: '无法获取酸橙云 UID，请重新登录'})
        return
      }
      const profile = await createAkProfile(`${uid}_${uploadProfileSuffix.value}`)
      await loadAkAccountList()
      const target = personalProfiles.value.find((account) => account.akUid === profile.subaccountUid)
      if (!target) {
        createMessage({type: 'error', text: '未能从账号列表读取目标存档，请重试'})
        return
      }
      uploadProfileUid.value = target.akUid
      return
    }
    const target = selectedUploadProfile.value
    const result = await saveAkAccountOperators(buildCustomOperatorSavePayload(operators, subaccountUid, target.source))
    // 服务端返回新增 / 更新 / 未变更条数，三项之和为本次提交的干员数
    const {createdCount = 0, updatedCount = 0, unchangedCount = 0} = result || {}
    // 当前练度已保存到目标存档，保留原来的默认账号偏好。
    currentAccountKey.value = accountKey(target)
    manualDirtyCharIds.value.clear()
    customUploadDialog.value = false
    createMessage({
      type: 'success',
      text: `已上传到个人存档 ${subaccountUid}：新增 ${createdCount} 条，更新 ${updatedCount} 条，未变更 ${unchangedCount} 条`
    })
    await loadAkAccountList()
  } catch (error) {
    console.error(error)
  } finally {
    manualSaving.value = false
  }
}

/**
 * 点击干员卡片：打开练度统计弹窗
 * @param {Object} operator 干员记录
 */
function handleOperatorCardClick(operator) {
  openOperatorsStatisticsDetail(operator)
}


/**
 * 根据按钮点击状态返回按钮样式
 * @param action 状态
 * @returns {string} 按钮样式
 */
function btnAction(action) {
  if (!action) {
    return "tonal"
  }
}

// 切换技能专精阈值，再次点击同一值取消
function toggleRecommendThreshold(threshold) {
  recommendThreshold.value = recommendThreshold.value === threshold ? null : threshold
}

// 切换模组阈值，再次点击同一值取消
function toggleRecommendEquipThreshold(threshold) {
  recommendEquipThreshold.value = recommendEquipThreshold.value === threshold ? null : threshold
}

// 切换精一阈值；精一与精二互斥，开启一个会关闭另一个
function toggleRecommendElite1Threshold(threshold) {
  const nextThreshold = recommendElite1Threshold.value === threshold ? null : threshold
  recommendElite1Threshold.value = nextThreshold
  if (nextThreshold !== null) {
    recommendEliteThreshold.value = null
  }
}

// 切换精二阈值；与精一互斥
function toggleRecommendEliteThreshold(threshold) {
  const nextThreshold = recommendEliteThreshold.value === threshold ? null : threshold
  recommendEliteThreshold.value = nextThreshold
  if (nextThreshold !== null) {
    recommendElite1Threshold.value = null
  }
}


// 导出设置：范围（全部 / 已持有 / 当前筛选）与可选扩展列
const operatorExportSettingsDialog = ref(false)
const operatorExportScope = ref('all')
const operatorExportScopeOptions = [
  {title: '导出所有干员', value: 'all'},
  {title: '导出已持有干员', value: 'owned'},
  {title: '导出当前筛选的干员', value: 'filtered'},
]
// 模组类型 → 字段名 / 展示名映射（导出与页面展示共用）
const operatorExportModules = [
  {type: 'X', field: 'modX', label: 'χ'},
  {type: 'Y', field: 'modY', label: 'γ'},
  {type: 'D', field: 'modD', label: 'Δ'},
  {type: 'A', field: 'modA', label: 'α'},
  {type: 'B', field: 'modB', label: 'β'},
]
// 导出列分组：基础信息、练度、技能、模组；每组含必选列与可选扩展列
const operatorExportColumnGroups = [
  {
    // 基础信息组：名称 / 星级 / 职业必选，干员 ID、分支、实装日期、获得方式为可选扩展列
    key: 'profile',
    fields: [
      {key: 'name', title: '干员名称', value: (operator) => operator.name},
      {key: 'rarity', title: '星级', value: (operator) => operator.rarity},
      {key: 'profession', title: '职业', value: (operator) => operatorClassLabelMap.get(operator.profession) || operator.profession || ''},
    ],
    optionalOptions: [
      {key: 'charId', title: '干员 ID', fields: [{key: 'charId', title: '干员 ID', value: (operator) => operator.charId}]},
      {key: 'subProfessionId', title: '分支', fields: [{key: 'subProfessionId', title: '分支', value: (operator) => operatorClassLabelMap.get(operator.subProfessionId) || operator.subProfessionId || ''}]},
      {key: 'date', title: '实装日期', fields: [{key: 'date', title: '实装日期', value: (operator) => operator.date ? dateFormat(operator.date) : ''}]},
      {key: 'itemObtainApproach', title: '获得方式', fields: [{key: 'itemObtainApproach', title: '获得方式', value: (operator) => operator.itemObtainApproach || ''}]},
    ],
  },
  {
    // 练度组：是否已招募 / 等级 / 精英化 / 潜能 / 通用技能等级（均为必选列）
    key: 'progress',
    fields: [
      {key: 'own', title: '是否已招募', value: (operator) => operator.own ? '是' : '否'},
      {key: 'level', title: '等级', value: (operator) => operator.level},
      {key: 'elite', title: '精英化等级', value: (operator) => operator.elite},
      {key: 'potential', title: '潜能等级', value: (operator) => operator.potential ?? 0},
      {key: 'mainSkill', title: '通用技能等级', value: (operator) => operator.mainSkill ?? 0},
    ],
    optionalOptions: [],
  },
  {
    // 技能组：三个技能的技能名与专精等级，全部为可选扩展列
    key: 'skills',
    fields: [],
    optionalOptions: [{
      key: 'skills',
      title: '技能信息',
      fields: [1, 2, 3].flatMap((skillIndex) => [
        {
          key: `skill${skillIndex}Name`,
          title: `${skillIndex}技能名称`,
          value: (operator) => operator.skills?.[skillIndex - 1]?.skillName || '',
        },
        {
          key: `skill${skillIndex}Level`,
          title: `${skillIndex}技能专精等级`,
          value: (operator) => operator[`skill${skillIndex}`] ?? 0,
        },
      ]),
    }],
  },
  {
    // 模组组：各类型模组的名称与等级，全部为可选扩展列
    key: 'modules',
    fields: [],
    optionalOptions: [{
      key: 'modules',
      title: '模组信息',
      fields: operatorExportModules.flatMap(({type, field, label}) => [
        {
          key: `${field}Name`,
          title: `${label}模组名称`,
          value: (operator) => operator.equip?.find((item) => item.typeName2 === type)?.uniEquipName || '',
        },
        {
          key: field,
          title: `${label}模组等级`,
          value: (operator) => operator[field] ?? 0,
        },
      ]),
    }],
  },
]
// 拍平所有可选扩展列，便于设置面板遍历勾选
const operatorExportOptionalOptions = operatorExportColumnGroups.flatMap((group) => group.optionalOptions)
// 生效中的导出设置，以及设置弹窗内的草稿
const selectedOperatorExportOptions = ref([])
const draftOperatorExportScope = ref(operatorExportScope.value)
const draftOperatorExportOptions = ref([])

// 打开导出设置：把生效配置复制到草稿，取消不影响已保存设置
function openOperatorExportSettings() {
  draftOperatorExportScope.value = operatorExportScope.value
  draftOperatorExportOptions.value = [...selectedOperatorExportOptions.value]
  operatorExportSettingsDialog.value = true
}

// 勾选 / 取消勾选某个可选导出列
function toggleOperatorExportOption(key) {
  draftOperatorExportOptions.value = draftOperatorExportOptions.value.includes(key)
    ? draftOperatorExportOptions.value.filter((option) => option !== key)
    : [...draftOperatorExportOptions.value, key]
}

// 重置为默认：导出全部干员、不带扩展列
function resetOperatorExportSettings() {
  draftOperatorExportScope.value = 'all'
  draftOperatorExportOptions.value = []
}

// 保存设置：草稿写回生效配置
function saveOperatorExportSettings() {
  operatorExportScope.value = draftOperatorExportScope.value
  selectedOperatorExportOptions.value = [...draftOperatorExportOptions.value]
  operatorExportSettingsDialog.value = false
}

// 根据勾选的扩展列 key 还原实际列定义，并按分组顺序输出
function getSelectedOperatorExportFields(selectedOptions) {
  const selectedKeys = new Set(selectedOptions)
  return operatorExportColumnGroups.flatMap((group) => [
    ...group.fields,
    ...group.optionalOptions
      .filter((option) => selectedKeys.has(option.key))
      .flatMap((option) => option.fields),
  ])
}

/**
 * 导出干员信息与练度表
 */
function exportOperatorExcel() {
  // 导出范围：全部干员 / 仅已持有 / 当前筛选结果
  let sourceList = operatorList.value
  if (operatorExportScope.value === 'owned') {
    sourceList = sourceList.filter((operator) => operator.own)
  } else if (operatorExportScope.value === 'filtered') {
    sourceList = visibleOperatorList.value
  }

  if (sourceList.length === 0) {
    createMessage({type: 'warn', text: '当前范围没有可导出的干员'})
    return
  }

  //按实装倒序排序，时间相同时按星级降序排序
  const selectedFields = getSelectedOperatorExportFields(selectedOperatorExportOptions.value)
  const sortedOperatorList = [...sourceList].sort((a, b) =>
    b.updateTime - a.updateTime || b.rarity - a.rarity
  )
  // 首行为表头，之后每行对应一名干员
  const list = [selectedFields.map((field) => field.title)]
  for (const operator of sortedOperatorList) {
    list.push(selectedFields.map((field) => field.value(operator)))
  }

  exportExcel('干员练度表', list)
}


// 各属性当前的排序方向（true 为降序），key 为干员属性名
let sortProperty = ref({})

/**
 * 干员数组operator_list根据干员属性排序
 * @param {string} property 干员属性
 */
function sortOperatorList(property) {

  // 同一列再次点击时切换升降序
  sortProperty.value[property] = !sortProperty.value[property]
  displayOperatorList.value.sort((a, b) => {
    if (sortProperty.value[property]) {
      return b[property] - a[property];
    } else {
      return a[property] - b[property];
    }
  });
}

// 按练度排序：精英化 → 等级 → 星级 → 实装时间
function sortOperatorListByLevel() {
  sortProperty.value.progressionLevel = !sortProperty.value.progressionLevel
  const direction = sortProperty.value.progressionLevel ? -1 : 1
  displayOperatorList.value.sort((a, b) => compareOperatorLevel(a, b) * direction)
}

// 练度比较器，返回值直接交给 sort 使用
function compareOperatorLevel(a, b) {
  const eliteDiff = getSortNumber(a.elite) - getSortNumber(b.elite)
  if (eliteDiff !== 0) return eliteDiff

  const levelDiff = getSortNumber(a.level) - getSortNumber(b.level)
  if (levelDiff !== 0) return levelDiff

  const rarityDiff = getSortNumber(a.rarity) - getSortNumber(b.rarity)
  if (rarityDiff !== 0) return rarityDiff

  return getSortNumber(a.updateTime) - getSortNumber(b.updateTime)
}

// 排序时把 null / undefined 归一为 0
function getSortNumber(value) {
  return Number(value) || 0
}


// 挂载：拉取干员数据，并处理 ?openImport=1 直达导入
onMounted(() => {
  getOperatorData()
  openImportFlowFromRoute()
});

// query 变化时重新处理直达导入（例如从其他页面再次跳入）
watch(() => route.query.openImport, () => {
  openImportFlowFromRoute()
})

// 卸载：清理动画帧与扫码轮询，避免内存泄漏
onBeforeUnmount(() => {
  cancelImportViewAnimationFrame()
  stopSklandQrPolling()
})
</script>


<template>
  <div class="survey-operator-page">
    <v-expansion-panels v-model="sectionPanels" multiple class="operator-page-sections">
      <v-expansion-panel class="operator-section-card" value="importExport">
        <v-expansion-panel-title>
          <span class="operator-section-title">
            <v-icon class="operator-section-title-icon">mdi-cloud-sync</v-icon>
            干员导入/导出
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div class="operator-import-actions">
            <v-btn class="operator-import-action" color="primary" @click="openSklandImportDialog()">
              <v-icon class="operator-import-action-icon">mdi-cloud-download</v-icon>
              <span class="operator-import-action-copy">
                <span class="operator-import-action-title">导入干员数据</span>
                <span class="operator-import-action-desc">支持官网 Token（桌面端/移动端）和森空岛凭证</span>
              </span>
            </v-btn>
            <div class="operator-export-button-group">
              <v-btn
                class="operator-import-action operator-export-main-button"
                color="primary"
                variant="outlined"
                @click="exportOperatorExcel()"
              >
                <v-icon class="operator-import-action-icon">mdi-file-excel</v-icon>
                <span class="operator-import-action-copy">
                  <span class="operator-import-action-title">导出为 Excel</span>
                  <span class="operator-import-action-desc">下载当前干员数据表格</span>
                </span>
              </v-btn>
              <v-btn
                class="operator-export-settings-button"
                icon="mdi-tune-variant"
                color="primary"
                variant="outlined"
                aria-label="导出设置"
                @click="openOperatorExportSettings()"
              />
            </div>
            <v-btn
              class="operator-import-action"
              color="primary"
              variant="outlined"
              :disabled="loadingOperatorData || Boolean(switchingAccountKey) || manualSaving"
              @click="toggleOperatorViewMode()"
            >
              <v-icon class="operator-import-action-icon">{{ listMode ? 'mdi-view-grid-outline' : 'mdi-view-list-outline' }}</v-icon>
              <span class="operator-import-action-copy">
                <span class="operator-import-action-title">{{ listMode ? '卡片模式' : '列表模式 · 手动编辑' }}</span>
                <span class="operator-import-action-desc">
                  {{ listMode ? '切换回卡片视图' : '切换为列表视图，可直接修改等级与是否持有' }}
                </span>
              </span>
            </v-btn>
            <v-btn
              class="operator-import-action"
              color="primary"
              variant="outlined"
              :loading="manualSaving"
              :disabled="operatorList.length === 0 || loadingOperatorData || Boolean(switchingAccountKey)"
              @click="openCustomUploadDialog"
            >
              <v-icon class="operator-import-action-icon">mdi-cloud-upload</v-icon>
              <span class="operator-import-action-copy">
                <span class="operator-import-action-title">上传到个人存档</span>
                <span class="operator-import-action-desc">
                  {{ manualDirtyCount > 0
                    ? `全量上传（当前待上传修改 ${manualDirtyCount} 名，共 ${operatorList.length} 名干员）`
                    : `全量上传当前 ${operatorList.length} 名干员` }}
                </span>
              </span>
            </v-btn>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>

      <!-- 切换导入账号：展示历史导入过的游戏账号，点击账号切换展示对应数据 -->
      <v-expansion-panel v-if="akAccountList.length > 0" class="operator-section-card" value="switchAkAccount">
        <v-expansion-panel-title>
          <span class="operator-section-title">
            <v-icon class="operator-section-title-icon">mdi-account-switch</v-icon>
            切换导入账号
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div class="operator-account-history-tip">
            <v-icon icon="mdi-information-outline" size="16"></v-icon>
            <span>切换后会将选中的账号设为默认账号；第三方 API 读取干员数据不传 akUid 时，默认返回该账号的数据。</span>
          </div>
          <div class="operator-account-history-actions">
            <div v-for="account in akAccountList" :key="accountKey(account)" class="operator-account-card">
              <v-btn
                  class="operator-import-action operator-account-history-action"
                  :color="accountKey(account) === currentAccountKey ? 'primary' : undefined"
                  :variant="accountKey(account) === currentAccountKey ? 'flat' : 'outlined'"
                  :loading="switchingAccountKey === accountKey(account)"
                  :disabled="loadingOperatorData || manualSaving"
                  @click="switchAkAccount(account)"
              >
                <v-icon class="operator-import-action-icon">mdi-account</v-icon>
                <span class="operator-import-action-copy">
                  <span class="operator-import-action-title">
                    {{ account.nickName || account.akUid }}
                    <span v-if="account.defaultFlag" class="operator-account-default">默认</span>
                  </span>
                  <span v-if="account.nickName" class="operator-import-action-desc">UID {{ account.akUid }}</span>
                  <span class="operator-import-action-desc">
                    {{ account.source === 'skland' ? '森空岛' : '个人存档' }}
                    <span v-if="account.channelName"> · {{ account.channelName }}</span>
                    <span v-if="account.channelMasterId"> · 渠道 ID {{ account.channelMasterId }}</span>
                  </span>
                  <span v-if="account.note" class="operator-account-note">备注 {{ account.note }}</span>
                  <span v-if="account.createTime" class="operator-import-action-desc">
                    创建于 {{ formatAkAccountDate(account.createTime) }}
                  </span>
                  <span v-if="account.updateTime" class="operator-import-action-desc">
                    更新于 {{ formatAkAccountDate(account.updateTime) }}
                  </span>
                  <span v-if="!account.createTime && !account.updateTime" class="operator-import-action-desc">暂无导入时间</span>
                </span>
              </v-btn>
              <v-btn
                  class="operator-account-edit-note"
                  icon="mdi-pencil-outline"
                  variant="text"
                  size="small"
                  :color="accountKey(account) === currentAccountKey ? 'on-primary' : undefined"
                  :aria-label="`编辑 ${account.akUid} 的备注`"
                  title="编辑备注"
                  :disabled="loadingOperatorData || manualSaving || Boolean(switchingAccountKey)"
                  @click="openNoteDialog(account)"
              />
            </div>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>

      <v-expansion-panel class="operator-section-card operator-statistics-section" value="statistics">
        <v-expansion-panel-title>
          <span class="operator-section-title">
            <v-icon class="operator-section-title-icon">mdi-chart-box-outline</v-icon>
            干员数据统计
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <OperatorStatisticalTable v-model="operatorList"></OperatorStatisticalTable>
        </v-expansion-panel-text>
      </v-expansion-panel>

      <v-expansion-panel class="operator-section-card" value="filter">
        <v-expansion-panel-title>
          <span class="operator-section-title">
            <v-icon class="operator-section-title-icon">mdi-filter-variant</v-icon>
            大数据养成推荐/干员筛选
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div class="operator-filter-card-content">
            <div class="operator-recommend-panel">
              <div class="operator-recommend-header">
                <div class="operator-recommend-label">
                  高亮专三率高于{{ recommendThreshold ? `${recommendThreshold}%` : "x%" }}的技能
                </div>
                <div class="operator-recommend-threshold-group" role="group" aria-label="高亮专三率筛选">
                  <v-btn
                      v-for="threshold in recommendThresholdOptions"
                      :key="threshold"
                      color="primary"
                      :variant="recommendThreshold === threshold ? 'flat' : 'text'"
                      :class="['operator-recommend-threshold-btn', { 'is-active': recommendThreshold === threshold }]"
                      @click="toggleRecommendThreshold(threshold)"
                  >
                    {{ threshold }}%
                  </v-btn>
                </div>
              </div>
              <div class="operator-recommend-header">
                <div class="operator-recommend-label">
                  高亮模组解锁率高于{{ recommendEquipThreshold ? `${recommendEquipThreshold}%` : "x%" }}的模组
                </div>
                <div class="operator-recommend-threshold-group operator-recommend-threshold-group-warning" role="group" aria-label="高亮模组解锁率筛选">
                  <v-btn
                      v-for="threshold in recommendThresholdOptions"
                      :key="`equip-${threshold}`"
                      color="warning"
                      :variant="recommendEquipThreshold === threshold ? 'flat' : 'text'"
                      :class="[
                        'operator-recommend-threshold-btn',
                        'operator-recommend-threshold-btn-warning',
                        { 'is-active': recommendEquipThreshold === threshold }
                      ]"
                      @click="toggleRecommendEquipThreshold(threshold)"
                  >
                    {{ threshold }}%
                  </v-btn>
                </div>
              </div>
              <div class="operator-recommend-header">
                <div class="operator-recommend-label">
                  高亮精一率高于{{ recommendElite1Threshold ? `${recommendElite1Threshold}%` : "x%" }}的干员
                </div>
                <div class="operator-recommend-threshold-group operator-recommend-threshold-group-elite" role="group" aria-label="高亮精一率筛选">
                  <v-btn
                      v-for="threshold in recommendEliteThresholdOptions"
                      :key="`elite1-${threshold}`"
                      color="#c99516"
                      :variant="recommendElite1Threshold === threshold ? 'flat' : 'text'"
                      :class="[
                        'operator-recommend-threshold-btn',
                        'operator-recommend-threshold-btn-elite',
                        { 'is-active': recommendElite1Threshold === threshold }
                      ]"
                      @click="toggleRecommendElite1Threshold(threshold)"
                  >
                    {{ threshold }}%
                  </v-btn>
                </div>
              </div>
              <div class="operator-recommend-header">
                <div class="operator-recommend-label">
                  高亮精二率高于{{ recommendEliteThreshold ? `${recommendEliteThreshold}%` : "x%" }}的干员
                </div>
                <div class="operator-recommend-threshold-group operator-recommend-threshold-group-elite" role="group" aria-label="高亮精二率筛选">
                  <v-btn
                      v-for="threshold in recommendEliteThresholdOptions"
                      :key="`elite-${threshold}`"
                      color="#c99516"
                      :variant="recommendEliteThreshold === threshold ? 'flat' : 'text'"
                      :class="[
                        'operator-recommend-threshold-btn',
                        'operator-recommend-threshold-btn-elite',
                        { 'is-active': recommendEliteThreshold === threshold }
                      ]"
                      @click="toggleRecommendEliteThreshold(threshold)"
                  >
                    {{ threshold }}%
                  </v-btn>
                </div>
              </div>
              <div class="operator-recommend-actions">
                <v-switch
                    v-model="hideCompletedRecommendedOperators"
                    class="operator-recommend-toggle"
                    color="primary"
                    density="compact"
                    hide-details
                    inset
                    label="隐藏已满足条件的干员"
                ></v-switch>
                <v-btn
                    color="primary"
                    variant="tonal"
                    prepend-icon="mdi-content-copy"
                    :disabled="!hasActiveRecommendFilter"
                    title="将当前筛选中已招募干员未达标的精英化与专精高亮复制为 MAA「干员培养」计划"
                    @click="copyMaaOperProgressPlans()"
                >
                  复制 MAA 培养计划
                </v-btn>
              </div>
            </div>
            <v-divider class="operator-filter-divider"></v-divider>
            <div class="operator-filter-panel">
              <div class="operator-filter-group" v-for="filterGroup in displayOperatorFilterCondition" :key="filterGroup.module">
                <v-btn variant="text" class="operator-filter-label">{{ filterGroup.conditions.label }}</v-btn>
                <v-btn color="primary" :variant="btnAction(condition.action)"
                       class="m-4" rounded="x-large"
                       v-for="(condition,index) in filterGroup.conditions.conditions" :key="index"
                       @click="addFilterConditionAndFilterOperator(filterGroup.conditions.actionFunc,index)">
                  {{ condition.label }}
                </v-btn>
              </div>
              <div class="operator-filter-group">
                <v-btn variant="text" class="operator-filter-label">排序</v-btn>
                <v-btn color="primary" variant="tonal"
                       @click="sortOperatorList('updateTime')"
                       class="m-4">
                  按实装顺序
                </v-btn>
                <v-btn color="primary" variant="tonal"
                       @click="sortOperatorListByLevel()"
                       class="m-4">
                  按等级排序
                </v-btn>
              </div>
            </div>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <p>点击干员卡片可查看当前干员的练度统计结果</p>

    <!--   干员表单-->
    <div v-if="!listMode" class="operator-form">
      <OperatorBar
          v-for="(operator, charId) in visibleOperatorList"
          :operator-info="operator"
          :recommended-skill-indexes="operatorRecommendedSkillSourceMap.get(operator.charId) || []"
          :recommended-equip-indexes="operatorRecommendedEquipSourceMap.get(operator.charId) || []"
          :is-elite-recommended="operatorRecommendedElite1SourceSet.has(operator.charId) || operatorRecommendedEliteSourceSet.has(operator.charId)"
          @click="handleOperatorCardClick(operator)"
      ></OperatorBar>
    </div>

    <!-- 列表模式：与干员卡片同构，名称下方开关控制持有，点击精英化 / 等级 / 技能 / 模组图标弹出下拉框修改 -->
    <div v-else class="operator-edit-list">
      <OperatorEditBar
        v-for="operator in visibleOperatorList"
        :key="operator.charId"
        :operator-info="operator"
        @open-menu="(event, field) => openOperatorIconMenu(event, operator, field)"
        @update-field="(field, value) => handleOperatorFieldUpdate(operator, field, value)"
      />

      <!-- 图标下拉菜单：fixed 定位，避免被卡片裁剪 -->
      <template v-if="operatorIconMenu">
        <div class="operator-icon-menu-backdrop" @click="closeOperatorIconMenu()"></div>
        <div
          class="operator-icon-menu"
          :style="{ top: `${operatorIconMenu.top}px`, left: `${operatorIconMenu.left}px` }"
        >
          <button
            v-for="option in operatorIconMenu.options"
            :key="String(option.value)"
            type="button"
            :class="['operator-icon-menu-item', { 'operator-icon-menu-item--active': isOperatorIconMenuOptionActive(option) }]"
            @click="applyOperatorIconMenuOption(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </template>
    </div>



    <v-dialog v-model="operatorExportSettingsDialog" max-width="600">
      <v-card>
        <v-card-text>
          <div class="text-subtitle-2 mb-3">导出范围</div>
          <v-btn-toggle
            v-model="draftOperatorExportScope"
            class="w-100 operator-export-scope"
            color="primary"
            mandatory
            border
            divided
            role="group"
            aria-label="导出范围"
          >
            <v-btn
              v-for="option in operatorExportScopeOptions"
              :key="option.value"
              :value="option.value"
              class="flex-grow-1 px-1"
            >
              <span class="text-wrap">{{ option.title }}</span>
            </v-btn>
          </v-btn-toggle>
        </v-card-text>
        <v-divider />
        <v-card-text>
          <div class="text-subtitle-2 mb-3">可选附加导出内容</div>
          <v-row dense role="group" aria-label="可选附加导出内容">
            <v-col
              v-for="option in operatorExportOptionalOptions"
              :key="option.key"
              cols="6"
              sm="4"
            >
              <v-btn
                block
                class="operator-export-option"
                :class="{'operator-export-option--selected': draftOperatorExportOptions.includes(option.key)}"
                :color="draftOperatorExportOptions.includes(option.key) ? 'primary' : undefined"
                variant="outlined"
                :aria-pressed="draftOperatorExportOptions.includes(option.key)"
                @click="toggleOperatorExportOption(option.key)"
              >
                <span class="operator-export-option-content">
                  <v-icon size="16" aria-hidden="true">
                    {{ draftOperatorExportOptions.includes(option.key) ? 'mdi-circle' : 'mdi-circle-outline' }}
                  </v-icon>
                  <span>{{ option.title }}</span>
                </span>
              </v-btn>
            </v-col>
          </v-row>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="resetOperatorExportSettings()">恢复默认设置</v-btn>
          <v-btn variant="text" @click="operatorExportSettingsDialog = false">取消</v-btn>
          <v-btn color="primary" variant="flat" @click="saveOperatorExportSettings()">保存</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="operatorsStatisticsDetailDialog" max-width="500">
      <v-card>
        <div class="operator-detail-dialog-title">
          <div class="operator-detail-dialog-avatar">
            <img :src="getOperatorAvatarUrl(operatorsStatisticsDetailOperator.charId)"
                 :alt="operatorsStatisticsDetailOperator.name" loading="lazy">
          </div>
          <div class="operator-detail-dialog-copy">
            <div class="operator-detail-dialog-name">{{ operatorsStatisticsDetailOperator.name }}</div>
            <div class="operator-detail-dialog-desc">表中数值为全服平均练度，蓝色高亮为博士当前练度</div>
          </div>
        </div>
        <v-card-text class="operator-detail-dialog-content">
          <v-data-table
              :headers="detailHeader"
              :items="operatorsStatisticsDetail"
              class="operator-detail-table"
              density="compact"
              hide-default-footer
              items-per-page="-1">
            <template v-slot:item="{ item }">
              <tr>
                <td class="operator-detail-item-cell">
                  <div class="operator-detail-item">
                    <div class="operator-detail-item-icon">
                      <img class="operator-detail-equip-icon" :src="getEquipIconUrl(item.iconId)"
                           alt="" loading="lazy" v-show="item.type==='equip'">
                      <div class="operator-detail-skill-icon" v-show="item.type==='skill'">
                        <img :src="getSkillIconUrl(item.iconId)" alt="" loading="lazy">
                      </div>
                    </div>
                    <div class="operator-detail-item-label">{{ item.label }}</div>
                  </div>
                </td>
                <td v-for="rank in item.ranks" class="operator-detail-rank-cell">
                  <div :class="playProgressionHighlight(rank.highlight)" class="operator-detail-rank-value">
                    {{rank.rate}}%
                  </div>
                </td>
              </tr>
            </template>
          </v-data-table>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="noteDialog" :persistent="noteSaving" max-width="460">
      <v-card title="编辑备注">
        <form @submit.prevent="saveAccountNote">
          <v-card-text>
            <p v-if="noteAccount" class="mb-3 text-body-2 text-break">
              {{ noteAccount.nickName || (noteAccount.source === 'skland' ? '森空岛' : '个人存档') }} · {{ noteAccount.akUid }}
            </p>
            <v-textarea
                v-model="noteDraft"
                label="账号备注"
                hint="留空保存可清除备注"
                persistent-hint
                :maxlength="noteLimit"
                :counter="noteLimit"
                :disabled="noteSaving"
                rows="3"
                autofocus
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn type="button" :disabled="noteSaving" @click="noteDialog = false">取消</v-btn>
            <v-btn type="submit" color="primary" :disabled="!canSaveNote" :loading="noteSaving">保存</v-btn>
          </v-card-actions>
        </form>
      </v-card>
    </v-dialog>

    <v-dialog v-model="customUploadDialog" :persistent="manualSaving" max-width="460">
      <v-card title="上传到个人存档">
        <form @submit.prevent="saveManualOperatorData">
          <v-card-text>
            <v-select
                v-model="uploadProfileUid"
                :items="uploadProfileOptions"
                :disabled="manualSaving"
                label="目标存档"
            />
            <v-text-field
                v-if="uploadProfileUid === createProfileOption"
                v-model="uploadProfileSuffix"
                :disabled="manualSaving"
                label="存档后缀（0–9）"
                inputmode="numeric"
                maxlength="1"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn :disabled="manualSaving" @click="customUploadDialog = false">取消</v-btn>
            <v-btn type="submit" color="primary" :disabled="!validUploadProfile" :loading="manualSaving">
              {{ uploadProfileUid === createProfileOption ? '创建或获取存档' : '确认上传' }}
            </v-btn>
          </v-card-actions>
        </form>
      </v-card>
    </v-dialog>

    <!-- 干员数据导入对话框（官网 Token / 森空岛凭证） -->
    <v-dialog v-model="sklandImportDialog" max-width="720" persistent>
      <v-card
          class="operator-import-dialog-card"
          elevation="0"
          @keydown.esc.stop.prevent="requestCloseImportDialog"
      >
        <div class="operator-import-dialog-header" role="heading" aria-level="2">
          <v-btn
              v-if="importFlowStarted"
              class="operator-import-dialog-back"
              icon
              variant="text"
              density="comfortable"
              aria-label="返回选择导入方式"
              title="返回选择导入方式"
              @click="returnToImportMethodSelection"
          >
            <v-icon>mdi-arrow-left</v-icon>
          </v-btn>
          <span class="operator-import-dialog-title">
            {{ importFlowStarted
                ? (importMethods.find((method) => method.key === selectedImportMethod)?.title || '导入干员数据')
                : '选择一个导入方式' }}
          </span>
          <v-btn
              class="operator-import-dialog-close"
              icon
              variant="text"
              density="comfortable"
              aria-label="关闭导入窗口"
              title="关闭导入窗口"
              @click="requestCloseImportDialog"
          >
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-card-text class="operator-import-dialog-content">
          <div
              class="operator-import-view-shell"
              :style="{ height: importViewHeight }"
          >
          <Transition
              name="operator-import-view"
              mode="out-in"
              @before-leave="beforeImportViewLeave"
              @enter="enterImportView"
              @after-enter="afterImportViewEnter"
          >
            <div v-if="!importFlowStarted" key="method-selection" class="operator-import-method-list">
              <div
                  v-for="method in importMethods"
                  :key="method.key"
                  class="operator-import-method-card"
                  :class="{ 'operator-import-method-card--selected': selectedImportMethod === method.key }"
              >
                <button
                    class="operator-import-method-header"
                    type="button"
                    :aria-expanded="selectedImportMethod === method.key"
                    :aria-controls="`operator-import-${method.key}-details`"
                    @click="selectImportMethod(method.key)"
                >
                  <span class="operator-import-method-copy">
                    <img
                        class="operator-import-method-avatar"
                        :class="{ 'operator-import-method-avatar--official': method.key === 'official' }"
                        :src="method.avatar"
                        :alt="method.title"
                    >
                    <span class="operator-import-method-text">
                      <span class="operator-import-method-title">{{ method.title }}</span>
                      <span class="operator-import-method-subtitle">{{ method.subtitle }}</span>
                      <span class="operator-import-method-subtitle-note">{{ method.subtitleNote }}</span>
                    </span>
                  </span>
                </button>

                <div
                    :id="`operator-import-${method.key}-details`"
                    class="operator-import-method-expansion"
                    :aria-hidden="selectedImportMethod !== method.key"
                >
                  <div class="operator-import-method-expansion-inner">
                    <div class="operator-import-method-notice operator-import-method-notice--purpose" role="note">
                      <strong>凭证用途</strong>
                      <ul class="operator-import-method-purpose-list">
                        <li v-for="item in method.purpose" :key="item">{{ item }}</li>
                      </ul>
                      <p v-if="method.purposeNote" class="operator-import-method-purpose-note">{{ method.purposeNote }}</p>
                    </div>

                    <div
                        class="operator-import-method-notice"
                        :class="{
                          'operator-import-method-notice--warning': method.key === 'skland',
                          'operator-import-method-notice--danger': method.key === 'official',
                        }"
                        role="note"
                    >
                      <strong>安全提示</strong>
                      <p v-for="paragraph in method.warning" :key="paragraph">{{ paragraph }}</p>
                    </div>

                    <div class="operator-import-method-actions">
                      <button
                          class="operator-import-method-action"
                          type="button"
                          @click="startImportFlow(method.key)"
                      >
                        <span>开始导入</span>
                        <v-icon size="16" aria-hidden="true">mdi-arrow-right</v-icon>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-else key="import-flow" class="operator-import-flow">
              <v-alert
                  v-if="!isUserLoggedIn"
                  :icon="false"
                  color="warning"
                  variant="tonal"
                  density="compact"
                  class="text-left"
              >
                <div class="d-flex align-center justify-space-between ga-3">
                  <span>当前未登录一图流账号，登录后才能获取账号列表，并将导入数据保存到“我的干员”。</span>
                  <v-btn
                      color="warning"
                      variant="flat"
                      size="small"
                      @click="loginDialog = true"
                  >
                    登录
                  </v-btn>
                </div>
              </v-alert>
              <v-window v-model="sklandImportTab">
              <v-window-item value="skland">
            <div class="operator-import-progress-comparison">
              <div class="operator-import-progress-variant">
                <v-stepper
                    v-model="sklandImportStep"
                    class="operator-import-progress-vuetify"
                    flat
                    editable
                    hide-actions
                >
                  <v-stepper-header>
                    <v-stepper-item title="登录森空岛" :value="1" :complete="sklandImportStep > 1"></v-stepper-item>
                    <v-divider></v-divider>
                    <v-stepper-item title="获取凭证" :value="2" :complete="sklandImportStep > 2"></v-stepper-item>
                    <v-divider></v-divider>
                    <v-stepper-item title="选择账号" :value="3" :complete="sklandImportStep > 3"></v-stepper-item>
                  </v-stepper-header>
                </v-stepper>
              </div>
            </div>
            <v-stepper
                v-model="sklandImportStep"
                class="operator-import-progress-content"
                :items="['登录森空岛', '获取凭证', '选择账号']"
                alt-labels
            >
              <template v-slot:item.1>
                  <v-card flat>
                    <v-card-text class="text-center">
                  <v-alert :icon="false" color="primary" variant="tonal" class="mb-4 text-left">
                    此导入方式仅适合电脑，Windows系统建议使用Microsoft Edge浏览器，macOS系统建议使用Safari浏览器
                  </v-alert>
                  <p class="mb-4">首先登录森空岛网页版</p>
                  <v-btn color="primary" @click="openLinkOnNewPage(SKLAND_LINK)">
                    <v-icon>mdi-open-in-new</v-icon>
                    打开森空岛官网
                  </v-btn>
                </v-card-text>
              </v-card>
            </template>
            
            <template v-slot:item.2>
              <v-card flat>
                <v-card-text>

                  <img src="/image/skland/step1.jpg" alt="步骤1" style="max-width: 100%; border-radius: 4px; box-shadow: 0 2px 8px rgba(0,0,0,0.15); margin-bottom: 12px;" />
                  <p>登录森空岛后，在森空岛首页按键盘F12调出开发者工具，在下方选择控制台(console)，输入以下命令：</p>
                  <v-alert :icon="false" color="primary" variant="tonal" class="my-4">
                    <code style="word-break: break-all;">{{ CONSOLE_CODE }}</code>
                  </v-alert>
                  <div class="text-center">
                    <v-btn color="primary" @click="copyText(CONSOLE_CODE)">
                      <v-icon>mdi-content-copy</v-icon>
                      点击复制命令
                    </v-btn>
                  </div>
                  <p class="mt-4 mb-4">输入后按Enter键执行，会自动复制凭证字符串到剪贴板</p>
                  <p class="mb-0 orange">如果遇到了无法粘贴的情况，可以输入“allow pasting”或者“允许粘贴”，然后回车即可</p>
                
                </v-card-text>
              </v-card>
            </template>
            
            <template v-slot:item.3>
              <v-card flat>
                <v-card-text>
                  <div class="operator-import-credential-row">
                    <v-text-field
                      v-model="sklandInputText"
                      label="粘贴凭证字符串"
                      variant="outlined"
                      density="compact"
                      hide-details
                      class="operator-import-credential-input"
                    ></v-text-field>
                    <v-btn
                      color="primary"
                      @click="getPlayerBindingBySkland"
                      :loading="sklandLoading"
                      class="operator-import-credential-action"
                    >
                      {{ sklandInputText.trim()
                          ? '粘贴好了，获取账号列表并导入！'
                          : '请把获取到的字符串粘贴在左侧' }}
                    </v-btn>
                  </div>
                  
                  <div v-if="playBindingList.length > 0" class="mt-4">
                    <p class="mb-2">选择要导入的账号：</p>
                    <v-btn 
                      v-for="(binding, index) in playBindingList" 
                      :key="index"
                      color="success"
                      variant="tonal"
                      block
                      class="mb-2 text-left"
                      style="height: auto; padding: 12px;"
                      @click="getPlayerDataAndSync(binding)"
                      :loading="sklandLoading"
                    >
                      <div style="width: 100%;">
                        <div class="font-weight-bold">{{ binding.nickName }}</div>
                        <div class="text-caption">区服：{{ binding.channelName }} | UID: {{ binding.uid }}</div>
                      </div>
                    </v-btn>
                  </div>
                </v-card-text>
              </v-card>
            </template>
            </v-stepper>
              </v-window-item>

              <!-- 官网导入：登录官网 -> 获取 Token -> 输入凭证 -->
              <v-window-item value="official">
              <div class="operator-import-progress-comparison">
                <div class="operator-import-progress-variant">
                  <v-stepper
                      v-model="officialImportStep"
                      class="operator-import-progress-vuetify"
                      flat
                      editable
                      hide-actions
                  >
                    <v-stepper-header>
                      <v-stepper-item title="登录官网" :value="1" :complete="officialImportStep > 1"></v-stepper-item>
                      <v-divider></v-divider>
                      <v-stepper-item title="获取 Token" :value="2" :complete="officialImportStep > 2"></v-stepper-item>
                      <v-divider></v-divider>
                      <v-stepper-item title="输入凭证" :value="3" :complete="officialImportStep > 3"></v-stepper-item>
                    </v-stepper-header>
                  </v-stepper>
                </div>
              </div>
              <v-stepper
                  v-model="officialImportStep"
                  class="operator-import-progress-content"
                  :items="['登录官网', '获取 Token', '输入凭证']"
                  alt-labels
              >
                <template v-slot:item.1>
                  <v-card flat>
                    <v-card-text class="text-center">
                      <p class="mb-4">首先打开并登录明日方舟官网</p>
                      <v-btn color="primary" @click="openLinkOnNewPage(OFFICIAL_SITE_LINK)">
                        <v-icon>mdi-open-in-new</v-icon>
                        打开明日方舟官网
                      </v-btn>
                    </v-card-text>
                  </v-card>
                </template>

                <template v-slot:item.2>
                  <v-card flat>
                    <v-card-text class="text-center">
                      <p class="mb-4">登录后访问以下地址，复制全部内容：</p>
                      <v-alert :icon="false" color="primary" variant="tonal" class="my-4">
                        <code style="word-break: break-all;">{{ HG_ACCOUNT_INFO_URL }}</code>
                      </v-alert>
                      <div class="text-center">
                        <v-btn color="primary" variant="outlined" @click="copyText(HG_ACCOUNT_INFO_URL)" class="mx-2">
                          <v-icon>mdi-content-copy</v-icon>
                          复制地址
                        </v-btn>
                        <v-btn color="primary" @click="openLinkOnNewPage(HG_ACCOUNT_INFO_URL)" class="mx-2">
                          <v-icon>mdi-open-in-new</v-icon>
                          直接访问
                        </v-btn>
                      </div>
                    </v-card-text>
                  </v-card>
                </template>

                <template v-slot:item.3>
                  <v-card flat>
                    <v-card-text>
                      <p class="mb-4">将获取到的凭证粘贴到下面的输入框中</p>
                      <div class="operator-import-credential-row operator-import-credential-row--column">
                        <v-text-field
                            v-model="officialTokenText"
                            label="粘贴返回内容"
                            type="password"
                            variant="outlined"
                            density="compact"
                            hide-details
                            class="operator-import-credential-input"
                        ></v-text-field>
                        <v-btn
                            color="primary"
                            @click="getPlayerBindingByOfficialToken"
                            :loading="sklandLoading"
                            class="operator-import-credential-action"
                        >
                          {{ officialTokenText.trim()
                              ? '粘贴好了，获取账号列表并导入！'
                              : '请先在上方输入框粘贴返回内容' }}
                        </v-btn>
                      </div>

                      <div v-if="playBindingList.length > 0" class="mt-4">
                        <p class="mb-2">选择要导入的账号：</p>
                        <v-btn
                            v-for="(binding, index) in playBindingList"
                            :key="index"
                            color="success"
                            variant="tonal"
                            block
                            class="mb-2 text-left"
                            style="height: auto; padding: 12px;"
                            @click="getPlayerDataAndSync(binding)"
                            :loading="sklandLoading"
                        >
                          <div style="width: 100%;">
                            <div class="font-weight-bold">{{ binding.nickName }}</div>
                            <div class="text-caption">区服：{{ binding.channelName }} | UID: {{ binding.uid }}</div>
                          </div>
                        </v-btn>
                      </div>
                    </v-card-text>
                  </v-card>
                </template>
              </v-stepper>
              </v-window-item>

              <!-- 森空岛扫码登录：申请二维码 -> 扫码确认 -> 选择账号 -->
              <v-window-item value="qr">
                <div class="operator-import-qr">
                  <template v-if="sklandQrImage">
                    <div class="text-center">
                      <img
                          :src="sklandQrImage"
                          alt="森空岛扫码登录二维码"
                          class="operator-import-qr-image"
                      >
                      <p class="operator-import-qr-status">{{ sklandQrStatusText }}</p>
                      <v-btn
                          color="primary"
                          variant="tonal"
                          :loading="sklandLoading"
                          @click="refreshSklandQrCode"
                      >
                        <v-icon>mdi-refresh</v-icon>
                        重新生成
                      </v-btn>
                    </div>
                  </template>
                  <template v-else>
                    <div class="text-center">
                      <v-icon size="56" color="primary" class="mb-2">mdi-qrcode-scan</v-icon>
                      <p class="mb-4">请使用森空岛 APP 扫描二维码完成登录</p>
                      <v-btn color="primary" :loading="sklandLoading" @click="createSklandQrCode">
                        <v-icon>mdi-qrcode</v-icon>
                        生成二维码
                      </v-btn>
                    </div>
                  </template>

                  <div v-if="playBindingList.length > 0" class="mt-4">
                    <p class="mb-2">选择要导入的账号：</p>
                    <v-btn
                        v-for="(binding, index) in playBindingList"
                        :key="index"
                        color="success"
                        variant="tonal"
                        block
                        class="mb-2 text-left"
                        style="height: auto; padding: 12px;"
                        @click="getPlayerDataAndSync(binding)"
                        :loading="sklandLoading"
                    >
                      <div style="width: 100%;">
                        <div class="font-weight-bold">{{ binding.nickName }}</div>
                        <div class="text-caption">区服：{{ binding.channelName }} | UID: {{ binding.uid }}</div>
                      </div>
                    </v-btn>
                  </div>
                </div>
              </v-window-item>
              </v-window>
              <!-- 常见问题：三种导入方式共用，置于最后一步下方 -->
              <ImportCommonQuestions class="mt-4" />
            </div>
          </Transition>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="loginDialog" max-width="400">
      <Login
          dialog
          @success="handleLoginSuccess"
          @navigate="handleLoginNavigate"
      ></Login>
    </v-dialog>

  </div>
</template>


