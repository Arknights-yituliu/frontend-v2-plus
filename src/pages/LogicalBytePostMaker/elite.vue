<template>
  <div class="logical-byte-tool-page">
    <LogicalByteToolNav />

    <div class="logical-byte-container">
    <!-- 左栏：制图区 -->
    <div class="left-panel">
      <div class="panel-header">
        <h2>制图区</h2>
      </div>
      <div class="canvas-area">
        <!-- 图片预览区域 -->
        <div ref="imagePreviewRef" class="image-preview" :class="{ 'image-theme-dark': darkImageTheme }">
          <!-- 表头 -->
          <div class="image-section header-section">
            <div v-if="headerImageUrl" class="image-container">
              <img :src="headerImageUrl" alt="表头图片" @error="handleImageError('header')" />
            </div>
            <div v-else class="empty-placeholder">
              表头图片（请在右侧输入图片链接）
            </div>
          </div>

          <!-- 内容 -->
          <div class="image-section content-section">
            <div v-if="!hasVisibleSlots" class="empty-placeholder">
              内容区域（请在右侧配置槽位）
            </div>
            <div v-else class="tables-container">
              <div v-for="(slot, index) in slots" :key="slot.id">
                <div v-if="slot && slot.show" class="data-table">
                  <div class="table-content">
                    <!-- 左侧头像 -->
                    <div class="avatar-section">
                      <div v-if="slot.avatar" class="avatar-image">
                        <img :src="slot.avatar" alt="头像" />
                      </div>
                      <div v-else class="avatar-placeholder">
                        {{ slot.star }}★
                      </div>
                    </div>

                    <!-- 右侧数据表格 -->
                    <div class="data-grid">
                      <table>
                        <thead>
                          <tr>
                            <th class="header-cell character-name-cell">{{ slot.title || '' }}</th>
                            <th class="header-cell">精二</th>
                            <th class="header-cell">一技能专三</th>
                            <th class="header-cell">二技能专三</th>
                            <th class="header-cell">{{ String(slot.data?.[0]?.[3] ?? '').trim() || String(slot.data?.[1]?.[3] ?? '').trim() ? '三技能专三' : '' }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td class="data-cell row-header">理智消耗</td>
                            <td class="data-cell">{{ slot.data?.[0]?.[0] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[0]?.[1] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[0]?.[2] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[0]?.[3] ?? '' }}</td>
                          </tr>
                          <tr>
                            <td class="data-cell row-header">同星级排名</td>
                            <td class="data-cell">{{ slot.data?.[1]?.[0] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[1]?.[1] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[1]?.[2] || '' }}</td>
                            <td class="data-cell">{{ slot.data?.[1]?.[3] ?? '' }}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 页脚 -->
          <div class="image-section footer-section">
            <div class="footer-content">
              <div class="footer-text">
                <div class="footer-row">
                  <span class="footer-label">数据源：</span>
                  <span class="footer-value">明日方舟一图流 https://ark.yituliu.cn/</span>
                </div>
                <div class="footer-row">
                  <span class="footer-label"></span>
                  <span class="footer-value">企鹅物流数据统计 https://penguin-stats.cn/</span>
                </div>
                <div class="footer-row">
                  <span class="footer-label">数据整理：</span>
                  <span class="footer-value">逻辑元LogicalByte@Bilibili</span>
                </div>
              </div>
              <div class="footer-image">
                <!-- <img src="https://yituliu-dev-1307648010.cos.ap-beijing.myqcloud.com/image/website/QR/LogicalByteQR.png?q-sign-algorithm=sha1&q-ak=AKIDEpcgVogk4rlAG0uUqNmIbxGkHB2c-fZSPrhKJae_QsWKBmsS7zIM9HNMtc2mxSmU&q-sign-time=1773116074;1773119674&q-key-time=1773116074;1773119674&q-header-list=host&q-url-param-list=&q-signature=b9e546bf82f826a060854fcdc0a5a3063756d2fc&x-cos-security-token=XZiLyE60RcoeRbhoLkKT9Hkv7knzYMza8373400ba16a5183c4ec4f9b2dea3071TuKK-c_U9FCJX0kem7AsMITAqllPJwzA0HXlmHp6TKVKIE1cc5m83jQKrPLKM9yvzhyRz_PMaurjHeWcNZHDLhE2RSM-MX-ZwyvNmFPiFVVO7VC7-rH87SSB7s5xFjBWBT3BfGpjNoMZabi7foiFDeIC-bToPIWWg6MIQoBcfiZmnGeeQd9mpI1kXyOP2T_DvU_iZpME5KGrBe6oY3m8-5iBPEIz-MAqw9POKajK-DRk0WwoWk19A7GuyRaqO1bq0AVohPMiO6E4MGUblwqoLQ" alt="LogicalByte QR Code" /> -->
                <img src="/image/website/QR/LogicalByteQR.png" alt="LogicalByte QR Code" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 右栏：输入区 -->
    <div class="right-panel">
      <div class="panel-header">
        <h2>输入区</h2>
        <div class="panel-actions">
          <button
            type="button"
            class="theme-preview-btn"
            :disabled="isExportingPreview"
            :aria-pressed="darkImageTheme"
            title="切换图片主题"
            @click="darkImageTheme = !darkImageTheme"
          >图片：{{ darkImageTheme ? '暗色' : '亮色' }}</button>
          <button
            class="download-preview-btn"
            :disabled="isExportingPreview"
            title="下载制图区 PNG 图片"
            @click="downloadPreviewPng"
          >
            {{ isExportingPreview ? '生成中...' : '下载PNG' }}
          </button>
          <button @click="clearAllData" class="clear-all-btn" title="清除所有数据">
            🗑️ 清空
          </button>
        </div>
      </div>
      <!-- 链接区 -->
      <div class="link-section">
        <a href="https://ak.hypergryph.com/news" target="_blank" class="news-link">
          <span class="link-icon">🔗</span>
          <span class="link-text">明日方舟官网新闻</span>
          <span class="external-icon">↗</span>
        </a>
        <a href="https://torappu.prts.wiki/gamedata/latest/excel/character_table.json" target="_blank"
          class="news-link">
          <span class="link-icon">📄</span>
          <span class="link-text">角色数据JSON下载</span>
          <span class="external-icon">↗</span>
        </a>
      </div>
      <div class="input-area">
        <!-- JSON数据加载模块 -->
        <div class="json-load-module">
          <div class="json-module-header">
            <h3>角色数据</h3>
            <button @click="triggerJsonFileInput" class="json-upload-btn" :disabled="jsonLoading">
              <span v-if="jsonLoading">处理中...</span>
              <span v-else>📁 上传JSON文件</span>
            </button>
            <input ref="jsonFileInput" type="file" accept="application/json" @change="handleJsonFileSelect"
              style="display: none" />
          </div>
          <div class="json-status">
            <div v-if="characterData && Object.keys(characterData).length > 0" class="json-success">
              ✓ 数据已加载
            </div>
            <div v-else-if="jsonLoading" class="json-loading">
              正在处理JSON文件...
            </div>
            <div v-else class="json-empty">
              请上传角色数据的JSON文件
            </div>
          </div>
          <div v-if="lastJsonLoadTime" class="json-load-time">
            上次加载时间: {{ lastJsonLoadTime }}
          </div>
          <div v-if="jsonLoadError" class="json-error">
            ✗ 加载失败: {{ jsonLoadError }}<br>
            <small>请确保文件格式正确</small>
          </div>
          <div class="json-help">
            <p><strong>使用说明：</strong></p>
            <ol>
              <li>点击上方按钮选择JSON文件，或</li>
              <li>在上方链接区点击"角色数据JSON下载"获取数据源</li>
              <li>上传后在输入框输入角色名即可显示对应的字段名</li>
            </ol>
          </div>
          <button type="button" class="json-upload-btn clear-character-data-btn" :disabled="jsonLoading" @click="clearCharacterData">清除本地角色数据</button>
          <div class="json-module-header material-value-header">
            <h3>材料理智</h3>
          </div>
          <label class="calculation-toggle">
            <input v-model="useDefaultItemValues" type="checkbox" :disabled="itemValueLoading" @change="refreshItemValues" />
            <span>材料等效理智使用一图流默认算法</span>
          </label>
        </div>

        <!-- 表头图片输入 -->
        <div class="input-group">
          <label class="input-label">表头图片</label>
          <input ref="fileInput" v-model="headerImageUrl" type="text" class="input-field image-url-input"
            placeholder="输入图片链接，或点击后粘贴图片（Ctrl+V）" @click="triggerFileInput" @paste="handlePaste" />
          <div v-if="headerImageUrl" class="image-info">
            <span class="info-text">✓ 图片已加载</span>
            <button @click="clearHeaderImage" class="clear-btn">清除</button>
          </div>
          <div v-if="imageErrors.header" class="error-message">
            图片加载失败，请重试
          </div>
        </div>

        <!-- 数据文本解析 -->
        <div class="input-group">
          <label class="input-label">数据文本解析</label>
          <textarea v-model="dataText" type="text" class="input-field image-url-input"
            placeholder="输入数据文本，解析后显示在下方表格中" >
          </textarea>
        
           <button @click="saveData" class="json-upload-btn" >
           
              <span >保存数据</span>
            </button>

          <div>
            <div v-for="(item, index) in excelData" :key="index">
              {{ item }}
            </div>
          </div>
        </div>

        <!-- 槽位配置 -->
        <div class="input-group">
          <label class="input-label">数据表格</label>
          <div class="slot-controls">
            <label class="calculation-toggle">
              <input v-model="showCalculationDetails" type="checkbox" />
              <span>显示计算过程</span>
            </label>
            <div class="slot-actions">
              <button
                type="button"
                class="match-data-btn slot-match-data-btn"
                :disabled="itemValueLoading || !slots.some((slot, index) => canMatchSlotData(slot, index))"
                @click="matchAllSlots"
              >一键匹配数据</button>
              <button type="button" class="json-upload-btn slot-match-data-btn" @click="addSlot">添加槽位</button>
            </div>
          </div>

          <!-- 槽位配置 -->
          <div class="slots-container">
            <div v-for="(slot, index) in slots" :key="slot.id">
              <div v-if="slot" class="slot-config">
                <div class="slot-header">
                  <span class="slot-number">槽位 {{ index + 1 }}</span>
                  <input v-model="slot.show" type="checkbox" class="slot-show-checkbox" />
                  <span class="slot-show-label">显示</span>
                  <button
                    type="button"
                    class="match-data-btn slot-match-data-btn"
                    :disabled="itemValueLoading || !canMatchSlotData(slot, index)"
                    @click="matchSlotData(index)"
                  >
                    匹配数据
                  </button>
                  <button type="button" class="clear-all-btn slot-match-data-btn" @click="slots.splice(index, 1)">删除槽位</button>
                </div>

                <div v-if="slot.show" class="slot-content">
                  <!-- 标题和星级 -->
                  <div class="slot-basic-info">
                    <div class="slot-title-wrapper">
                      <input v-model="slot.title" type="text" class="input-field slot-title-input" placeholder="输入角色名搜索"
                        @input="handleSlotTitleInput(index)" />
                      <div class="title-search-result"
                        v-if="getSlotMatchedOperator(slot)">
                        当前干员：{{ getSlotMatchedOperator(slot).name }}（{{ getSlotMatchedOperator(slot).rarity }}星）
                        <span class="slot-operator-id">ID：{{ getSlotMatchedOperator(slot).charId }}</span>
                      </div>
                      <div class="title-search-result error" v-else-if="slot.title?.trim()">
                        未找到
                      </div>
                      <div v-if="hasAmbiguousSlotMatches(slot)" class="slot-candidate-list">
                        <button
                          v-for="candidate in getSlotOperatorCandidates(slot).slice(0, 8)"
                          :key="candidate.charId"
                          type="button"
                          class="slot-candidate-button"
                          :class="{ active: candidate.charId === getSlotMatchedOperatorId(slot) }"
                          @click="selectSlotCandidate(index, candidate.charId)"
                        >
                          {{ candidate.name }} · {{ candidate.rarity }}星
                        </button>
                      </div>
                    </div>
                    <select v-model="slot.star" class="slot-star-select">
                      <option value="4">4★</option>
                      <option value="5">5★</option>
                      <option value="6">6★</option>
                    </select>
                  </div>

                  <!-- 头像 -->
                  <div class="form-section">
                    <label class="form-label">头像图片</label>
                    <div class="avatar-paste-area" @click="triggerSlotAvatarFileInput(slot.id)" tabindex="0">
                      <div v-if="slot.avatar" class="avatar-preview">
                        <img :src="slot.avatar" alt="头像预览" />
                        <button @click.stop="clearSlotAvatar(slot)" class="clear-avatar-btn">×</button>
                      </div>
                      <div v-else class="paste-hint-small">
                        <span>📷</span>
                        <span>点击或粘贴图片</span>
                      </div>
                    </div>
                    <input :ref="el => setSlotAvatarFileInputRef(el, slot.id)" type="file" accept="image/*"
                      @change="handleSlotAvatarFileSelect($event, slot)" style="display: none" />
                  </div>

                  <!-- 数据输入 -->
                  <div class="form-section">
                    <label class="form-label">数据（2行 × 4列）</label>
                    <div class="data-rows-input">
                      <div class="data-row">
                        <span class="row-label">理智消耗</span>
                        <div class="row-cells">
                          <input v-for="(cell, cellIndex) in slot.data[0]" :key="'san-' + index + '-' + cellIndex"
                            v-model="slot.data[0][cellIndex]" type="text" class="input-field cell-field"
                            placeholder="" />
                        </div>
                      </div>
                      <div class="data-row">
                        <span class="row-label">同星级排名</span>
                        <div class="row-cells">
                          <input v-for="(cell, cellIndex) in slot.data[1]" :key="'rank-' + index + '-' + cellIndex"
                            v-model="slot.data[1][cellIndex]" type="text" class="input-field cell-field"
                            placeholder="" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- 计算过程 -->
                  <div v-if="showCalculationDetails" class="form-section">
                    <label class="form-label">计算过程</label>
                    <div v-if="getSlotCalculationDetails(slot).length > 0" class="calculation-table-wrapper">
                      <table class="calculation-table">
                        <thead>
                          <tr>
                            <th>项目</th>
                            <th>材料</th>
                            <th>单价</th>
                            <th>数量</th>
                            <th>小计</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr
                            v-for="detail in getSlotCalculationDetails(slot)"
                            :key="`${detail.category}-${detail.itemId}`"
                          >
                            <td>{{ detail.category }}</td>
                            <td>{{ detail.itemName }}</td>
                            <td>{{ detail.unitValueText }}</td>
                            <td>{{ detail.count }}</td>
                            <td>{{ detail.totalValueText }}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div v-else class="calculation-empty">
                      输入干员名并匹配数据后显示材料明细
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import LogicalByteToolNav from '/src/components/logicalByte/LogicalByteToolNav.vue'
import {operatorTableV2} from '/src/utils/gameData.js'
import fallbackItemInfo from '/src/static/json/material/item_info.json'
import { dateFormat } from '/src/utils/dateUtil.js'
import { getItemInfoList } from '/src/utils/item/itemValue.js'
import { defaultConfig, getStageConfig } from '/src/utils/user/userConfig.js'
import {
  clearLogicalByteCharacterData,
  loadLogicalByteCharacterData,
  isExcludedFromRanking,
  normalizeLogicalByteCharacterData,
  saveLogicalByteCharacterData,
  subscribeLogicalByteCharacterData,
} from '/src/utils/logicalByte/characterData.js'

const STORAGE_KEY = 'logicalByte_elite_settings_v1'
const LEGACY_STORAGE_KEY = 'logicalByte_data'
const LEGACY_MIGRATED_STORAGE_KEY = `${STORAGE_KEY}_legacy_migrated`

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

// 组件挂载状态
const isMounted = ref(false)

// 图片链接（使用 base64 或 blob URL）
const headerImageUrl = ref('')

// 文件输入引用
const fileInput = ref(null)
const imagePreviewRef = ref(null)
const isExportingPreview = ref(false)
const darkImageTheme = ref(true)

// 图片加载错误状态
const imageErrors = ref({
  header: false,
  content: false,
  footer: false
})

// 角色数据映射
const characterData = ref({})

// 材料价值数据
const itemInfoMap = ref(createItemInfoMap(fallbackItemInfo))
const itemValueLoading = ref(false)
const useDefaultItemValues = ref(true)
const showCalculationDetails = ref(false)

// JSON加载状态
const jsonLoading = ref(false)
const jsonLoadError = ref('')
const lastJsonLoadTime = ref('')
const excelData = ref([])
const dataText = ref('')
let stopCharacterDataSubscription = () => {}

const normalizedCharacterData = computed(() =>
  normalizeLogicalByteCharacterData(characterData.value, operatorTableV2)
)
const activeOperatorTable = computed(() => ({
  ...operatorTableV2,
  ...normalizedCharacterData.value.operatorTable,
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
  ...normalizedCharacterData.value.operatorCostTable,
}))

const rankingContext = computed(() =>
  buildRankingContext(itemInfoMap.value, activeOperatorCostTable.value)
)

// 保存JSON数据到本地
const saveJsonToStorage = (data) => {
  try {
    saveLogicalByteCharacterData(
      normalizeLogicalByteCharacterData(data, operatorTableV2)
    )
    console.log('角色数据已保存到本地存储')
  } catch (error) {
    console.error('保存JSON数据失败:', error)
  }
}

// 从本地加载JSON数据
const loadJsonFromStorage = () => {
  try {
    const saved = loadLogicalByteCharacterData()
    if (saved) {
      characterData.value = saved.data
      lastJsonLoadTime.value = saved.savedAt ? new Date(saved.savedAt).toLocaleString() : ''
      console.log('已从本地存储恢复角色数据')
      return true
    }
    characterData.value = {}
    lastJsonLoadTime.value = ''
  } catch (error) {
    console.error('从本地恢复JSON数据失败:', error)
  }
  return false
}

function clearCharacterData() {
  try {
    clearLogicalByteCharacterData()
    if (jsonFileInput.value) jsonFileInput.value.value = ''
    jsonLoadError.value = ''
    ElMessage.success('已清除本地角色数据，恢复使用内置数据')
  } catch (error) {
    console.error('清除本地角色数据失败:', error)
    ElMessage.error('清除本地角色数据失败')
  }
}

const loadStoredPageData = () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) return saved
  if (localStorage.getItem(LEGACY_MIGRATED_STORAGE_KEY) === '1') return null

  const legacySaved = localStorage.getItem(LEGACY_STORAGE_KEY)
  if (legacySaved) {
    localStorage.setItem(STORAGE_KEY, legacySaved)
    localStorage.setItem(LEGACY_MIGRATED_STORAGE_KEY, '1')
  }
  return legacySaved
}

// 加载角色数据
const loadCharacterData = async () => {
  jsonLoading.value = true
  jsonLoadError.value = ''

  const urls = [
    'https://cdn.jsdelivr.net/gh/Kengxxiao/ArknightsGameData@latest/cht/gamedata/excel/character_table.json',
    'https://cdn.jsdelivr.net/gh/Kengxxiao/ArknightsGameData@latest/en_US/gamedata/excel/character_table.json',
    'https://cdn.jsdelivr.net/gh/Kengxxiao/ArknightsGameData@latest/zh_CN/gamedata/excel/character_table.json'
  ]

  for (const url of urls) {
    try {
      console.log(`尝试从 ${url} 加载数据...`)
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        cache: 'no-cache'
      })

      if (!response.ok) {
        throw new Error(`加载失败: ${response.status} ${response.statusText}`)
      }

      // 检查响应内容类型
      const contentType = response.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`不是有效的JSON格式`)
      }

      const data = await response.json()
      characterData.value = data
      lastJsonLoadTime.value = new Date().toLocaleString()
      saveJsonToStorage(data)
      console.log('角色数据加载完成')
      jsonLoading.value = false
      return
    } catch (error) {
      console.warn(`从 ${url} 加载失败:`, error)
      if (url === urls[urls.length - 1]) {
        jsonLoadError.value = `${error.message}`
        console.error('所有数据源都加载失败')
      }
    }
  }
  jsonLoading.value = false
}

let nextSlotId = 0
const createSlot = () => ({
  id: `${Date.now()}-${nextSlotId++}`,
  show: true,
  star: 6,
  title: '',
  avatar: '',
  data: [['', '', '', ''], ['', '', '', '']],
  titleSearchResult: ''
})
const createDefaultSlots = () => Array.from({ length: 3 }, createSlot)
const slots = ref(createDefaultSlots())
const addSlot = () => slots.value.push(createSlot())

// 槽位头像文件输入引用数组
const slotAvatarFileInputs = ref({})

// JSON文件输入引用
const jsonFileInput = ref(null)

// 触发JSON文件选择
const triggerJsonFileInput = () => {
  jsonFileInput.value?.click()
}

// 处理JSON文件选择
const handleJsonFileSelect = async (event) => {
  const file = event.target.files[0]
  if (file && file.type === 'application/json') {
    await loadJsonFile(file)
  } else if (file) {
    jsonLoadError.value = '请选择JSON格式的文件'
  }
}

// 加载JSON文件
const loadJsonFile = async (file) => {
  jsonLoading.value = true
  jsonLoadError.value = ''

  try {
    const text = await file.text()
    const data = JSON.parse(text)
    characterData.value = data
    lastJsonLoadTime.value = new Date().toLocaleString()
    saveJsonToStorage(data)
    console.log('JSON文件加载完成')
  } catch (error) {
    jsonLoadError.value = `文件解析失败: ${error.message}`
    console.error('JSON文件加载失败:', error)
  } finally {
    jsonLoading.value = false
  }
}

// 搜索标题栏的角色名
const searchTitleCharacter = (slotIndex, name) => {
  if (!name) {
    slots.value[slotIndex].titleSearchResult = ''
    return
  }

  const characterName = name.trim()
  const operator = getOperatorCandidatesByName(characterName)
    .find(item => item.name === characterName || item.charId === characterName)

  if (operator) {
    slots.value[slotIndex].titleSearchResult = operator.charId
    slots.value[slotIndex].avatar = `https://torappu.prts.wiki/assets/char_avatar/${operator.charId}.png`
    return
  }

  // 未找到
  slots.value[slotIndex].titleSearchResult = '未找到'
}

// 检查是否有显示的槽位
const hasVisibleSlots = computed(() => {
  return slots.value && slots.value.some(slot => slot && slot.show)
})

// 从 localStorage 加载数据
const loadFromStorage = () => {
  try {
    const saved = loadStoredPageData()
    if (saved) {
      const data = JSON.parse(saved)
      if (data.headerImageUrl) {
        headerImageUrl.value = data.headerImageUrl
      }
      if (typeof data.dataText === 'string') {
        dataText.value = data.dataText
      }
      if (typeof data.showCalculationDetails === 'boolean') {
        showCalculationDetails.value = data.showCalculationDetails
      }
      if (typeof data.useDefaultItemValues === 'boolean') {
        useDefaultItemValues.value = data.useDefaultItemValues
      }
      if (typeof data.darkImageTheme === 'boolean') {
        darkImageTheme.value = data.darkImageTheme
      }
      if (Array.isArray(data.slots)) {
        slots.value = data.slots
      }
      console.log('数据已从本地存储恢复')
    }
  } catch (error) {
    console.error('恢复数据失败:', error)
  }
}

// 保存到 localStorage
const saveToStorage = () => {
  try {
    const data = {
      headerImageUrl: headerImageUrl.value || '',
      dataText: dataText.value || '',
      showCalculationDetails: showCalculationDetails.value,
      useDefaultItemValues: useDefaultItemValues.value,
      darkImageTheme: darkImageTheme.value,
      slots: slots.value || [],
      lastSaved: new Date().toISOString()
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    console.log('数据已自动保存')
  } catch (error) {
    console.error('保存数据失败:', error)
  }
}

// 监听数据变化并自动保存
const stopWatch = watch([headerImageUrl, dataText, showCalculationDetails, useDefaultItemValues, darkImageTheme, slots], () => {
  // 只在组件挂载时才保存
  if (isMounted.value) {
    try {
      saveToStorage()
    } catch (error) {
      console.error('自动保存失败:', error)
    }
  }
}, { deep: true })

// 组件卸载时停止监听和设置挂载状态
onUnmounted(() => {
  isMounted.value = false
  stopWatch()
  stopCharacterDataSubscription()
})

// 处理图片加载错误
const handleImageError = (section) => {   
  imageErrors.value[section] = true
}

// 触发文件选择
const triggerFileInput = () => {
  fileInput.value?.click()
}

// 处理文件选择
const handleFileSelect = (event) => {
  const file = event.target.files[0]
  if (file && file.type.startsWith('image/')) {
    loadImageFile(file)
  }
}

// 处理粘贴事件
const handlePaste = (event) => {
  const items = event.clipboardData?.items
  if (!items) return

  // 优先处理图片粘贴
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (item.type.startsWith('image/')) {
      event.preventDefault()
      const file = item.getAsFile()
      if (file) {
        loadImageFile(file)
      }
      return
    }
  }

  // 如果没有图片，尝试粘贴文本URL
  const text = event.clipboardData?.getData('text')
  if (text && isValidImageUrl(text)) {
    event.preventDefault()
    headerImageUrl.value = text.trim()
    imageErrors.value.header = false
  }
}

// 检查是否为有效的图片URL
const isValidImageUrl = (url) => {
  // 简单的URL验证（以http或https开头）
  return /^https?:\/\//i.test(url)
}

// 加载图片文件
const loadImageFile = (file) => {
  const reader = new FileReader()

  reader.onload = (e) => {
    // 只在组件挂载时才更新数据
    if (isMounted.value) {
      try {
        headerImageUrl.value = e.target.result
        imageErrors.value.header = false
      } catch (error) {
        console.error('加载图片失败:', error)
      }
    }
  }

  reader.onerror = () => {
    // 只在组件挂载时才更新数据
    if (isMounted.value) {
      try {
        imageErrors.value.header = true
      } catch (error) {
        console.error('设置图片错误状态失败:', error)
      }
    }
  }

  reader.readAsDataURL(file)
}

// 清除表头图片
const clearHeaderImage = () => {
  headerImageUrl.value = ''
  imageErrors.value.header = false
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

// 设置槽位头像文件输入引用
const setSlotAvatarFileInputRef = (el, id) => {
  if (el) {
    slotAvatarFileInputs.value[id] = el
  } else {
    delete slotAvatarFileInputs.value[id]
  }
}

// 触发槽位头像文件选择
const triggerSlotAvatarFileInput = (id) => {
  const input = slotAvatarFileInputs.value[id]
  input?.click()
}

// 处理槽位头像文件选择
const handleSlotAvatarFileSelect = (event, slot) => {
  const file = event.target.files[0]
  if (file && file.type.startsWith('image/')) {
    loadSlotAvatarFile(file, slot)
  }
}

// 加载槽位头像文件
const loadSlotAvatarFile = (file, slot) => {
  const reader = new FileReader()

  reader.onload = (e) => {
    // 只在组件挂载时才更新数据
    if (isMounted.value && slots.value.includes(slot)) {
      try {
        slot.avatar = e.target.result
      } catch (error) {
        console.error('加载头像失败:', error)
      }
    }
  }

  reader.onerror = () => {
    // 只在组件挂载时才更新数据
    if (isMounted.value) {
      try {
        alert('头像加载失败')
      } catch (error) {
        console.error('显示头像错误提示失败:', error)
      }
    }
  }

  reader.readAsDataURL(file)
}

// 清除槽位头像
const clearSlotAvatar = (slot) => {
  slot.avatar = ''
  const input = slotAvatarFileInputs.value[slot.id]
  if (input) {
    input.value = ''
  }
}

const waitForImages = async (target) => {
  const images = Array.from(target?.querySelectorAll('img') || [])
  await Promise.all(images.map(image => {
    if (image.complete && image.naturalWidth > 0) {
      return Promise.resolve()
    }

    return new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, { once: true })
      image.addEventListener('error', () => reject(new Error('导出前图片未加载成功')), { once: true })
    })
  }))
}

const getPreviewExportFileName = () => {
  const dateText = dateFormat(new Date(), 'yyyyMMdd').slice(2)
  return `${dateText}-精二性价比.png`
}

const downloadPreviewPng = async () => {
  if (!imagePreviewRef.value || isExportingPreview.value) {
    return
  }

  try {
    isExportingPreview.value = true
    await nextTick()
    await waitForImages(imagePreviewRef.value)

    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(imagePreviewRef.value, {
      backgroundColor: null,
      scale: 1,
      useCORS: true,
      allowTaint: false,
      logging: false,
    })

    const link = document.createElement('a')
    link.download = getPreviewExportFileName()
    link.href = canvas.toDataURL('image/png')
    link.click()
    ElMessage.success('PNG 已下载')
  } catch (error) {
    console.error('下载精二性价比 PNG 失败:', error)
    ElMessage.error(error?.message || '下载失败，可能是远程图片不支持跨域')
  } finally {
    isExportingPreview.value = false
  }
}

// 清除所有数据
const clearAllData = () => {
  if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
    headerImageUrl.value = ''
    slots.value = createDefaultSlots()
    localStorage.removeItem(STORAGE_KEY)
    localStorage.setItem(LEGACY_MIGRATED_STORAGE_KEY, '1')
    console.log('所有数据已清除')
  }
}


watch(dataText, (newVal) => {
  excelData.value = parseEliteText(newVal)
})


const QUERY_TYPE_TO_FIELD = {
  '精二': 'elite',
  '1技能专精': 'skill1',
  '2技能专精': 'skill2',
  '3技能专精': 'skill3'
}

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

function normalizeOperatorName(name) {
  return String(name || '').trim().replace(/\s+/g, '')
}

function isDefaultSlotTitle(title, index) {
  return normalizeOperatorName(title) === `槽位${index + 1}`
}

function canMatchSlotData(slot, index) {
  return Boolean(slot?.title?.trim()) && !isDefaultSlotTitle(slot.title, index)
}

function getDisplayRarity(charId) {
  const uploadedRarity = normalizedCharacterData.value.operatorTable[charId]?.displayRarity
  if (Number.isFinite(uploadedRarity) && uploadedRarity > 0) {
    return uploadedRarity
  }

  //干员星级格式统一化修复: v2 数据 rarity 已改为 1-6 星级，直接使用
  const rarity = operatorTableV2[charId]?.rarity
  if (Number.isFinite(rarity)) {
    return rarity
  }

  const zeroBasedRarity = activeOperatorTable.value[charId]?.rarity
  return Number.isFinite(zeroBasedRarity) ? zeroBasedRarity + 1 : 0
}

function getOperatorCandidatesByName(name) {
  const keyword = String(name || '').trim()
  const normalizedKeyword = normalizeOperatorName(keyword)
  if (!normalizedKeyword) {
    return []
  }

  return Object.entries(activeOperatorTable.value)
    .filter(([charId]) => activeOperatorCostTable.value[charId])
    .map(([charId, operator]) => ({
      charId,
      name: operator.name || operatorTableV2[charId]?.name || charId,
      rarity: getDisplayRarity(charId),
    }))
    .filter(operator => {
      const normalizedName = normalizeOperatorName(operator.name)
      return normalizedName.includes(normalizedKeyword) || operator.charId.includes(keyword)
    })
    .sort((a, b) => {
      const aExact = a.name === keyword || a.charId === keyword ? 0 : 1
      const bExact = b.name === keyword || b.charId === keyword ? 0 : 1
      return aExact - bExact || a.name.length - b.name.length
    })
}

function findOperatorByName(name) {
  return getOperatorCandidatesByName(name)[0] || null
}

function getSlotOperatorCandidates(slot) {
  return getOperatorCandidatesByName(slot?.title)
}

function getSlotMatchedOperatorId(slot) {
  if (!slot) {
    return ''
  }

  if (slot.titleSearchResult && activeOperatorCostTable.value[slot.titleSearchResult]) {
    return slot.titleSearchResult
  }

  const keyword = String(slot.title || '').trim()
  if (!keyword) {
    return ''
  }

  const candidates = getSlotOperatorCandidates(slot)
  const exactMatch = candidates.find(item => item.name === keyword || item.charId === keyword)
  return exactMatch?.charId || candidates[0]?.charId || ''
}

function getSlotMatchedOperator(slot) {
  const charId = getSlotMatchedOperatorId(slot)
  if (!charId) {
    return null
  }

  return {
    charId,
    name: activeOperatorTable.value[charId]?.name || operatorTableV2[charId]?.name || charId,
    rarity: getDisplayRarity(charId),
  }
}

function hasAmbiguousSlotMatches(slot) {
  return Boolean(slot?.title?.trim()) && getSlotOperatorCandidates(slot).length > 1
}

function handleSlotTitleInput(index) {
  const slot = slots.value[index]
  if (!slot) {
    return
  }

  slot.titleSearchResult = ''
}

function selectSlotCandidate(index, charId) {
  const slot = slots.value[index]
  if (!slot || !activeOperatorCostTable.value[charId]) {
    return
  }

  const operator = getSlotMatchedOperator({ titleSearchResult: charId })
  slot.titleSearchResult = charId
  slot.title = operator?.name || slot.title
  if (operator?.rarity) {
    slot.star = operator.rarity
  }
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

function getRank(list, cost) {
  const index = list.findIndex(item => item === cost)
  if (index === -1) {
    return '-'
  }

  return `${index + 1}/${list.length}`
}

function buildRankingContext(map, operatorCostTable) {
  const eliteCostsByRarity = new Map()
  const skillCostsByRarity = new Map()

  for (const [charId, operatorCost] of Object.entries(operatorCostTable)) {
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

function createEmptyMatchedData(name = '', charId = '', rarity = '') {
  return {
    name,
    charId,
    rarity,
    elite: {
      cost: '',
      rank: ''
    },
    skill1: {
      cost: '',
      rank: ''
    },
    skill2: {
      cost: '',
      rank: ''
    },
    skill3: {
      cost: '',
      rank: ''
    }
  }
}

function formatSlotCost(value) {
  return Number.isFinite(value) ? value.toFixed(1) : ''
}

function formatDetailValue(value) {
  if (!Number.isFinite(value)) {
    return ''
  }

  if (value === 0) {
    return '0'
  }

  const fixed = Math.abs(value) >= 1 ? value.toFixed(2) : value.toFixed(4)
  return fixed.replace(/\.?0+$/, '')
}

function getOperatorForSlot(slot) {
  return getSlotMatchedOperator(slot)
}

function buildCalculationRowsForCost(category, costObject = {}, map = itemInfoMap.value) {
  return Object.entries(costObject)
    .filter(([_, count]) => Number(count) > 0)
    .map(([itemId, count]) => {
      const item = map.get(itemId)
      const unitValue = getItemValue(item)
      const numericCount = Number(count || 0)

      return {
        category,
        itemId,
        itemName: item?.itemName || itemId,
        unitValue,
        unitValueText: formatDetailValue(unitValue),
        count: numericCount,
        totalValue: unitValue * numericCount,
        totalValueText: formatSlotCost(unitValue * numericCount),
        rarity: Number(item?.rarity || 0),
      }
    })
    .sort((a, b) => b.rarity - a.rarity || Number(b.itemId) - Number(a.itemId))
}

function getSlotCalculationDetails(slot) {
  const operator = getOperatorForSlot(slot)
  if (!operator) {
    return []
  }

  const operatorCost = activeOperatorCostTable.value[operator.charId]
  if (!operatorCost) {
    return []
  }

  const rows = []
  const elite2Cost = operatorCost.elite?.[2] || {}
  if (Object.keys(elite2Cost).length > 0) {
    rows.push(...buildCalculationRowsForCost('精二', getElite2MergedCost(operatorCost, operator.rarity)))
  }

  ;(operatorCost.skills || []).slice(0, 3).forEach((skillCostList, index) => {
    const mergedCost = mergeCostObjects(skillCostList)
    if (Object.keys(mergedCost).length === 0) {
      return
    }

    rows.push(...buildCalculationRowsForCost(`${index + 1}技能专三`, mergedCost))
  })

  return rows
}

function buildMatchedDataFromOperator(operator, context, map) {
  const operatorCost = activeOperatorCostTable.value[operator.charId]
  if (!operatorCost) {
    return null
  }

  const matchedData = createEmptyMatchedData(operator.name, operator.charId, operator.rarity)
  const elite2Cost = operatorCost.elite?.[2] || {}
  if (Object.keys(elite2Cost).length > 0) {
    const totalCost = getElite2RankingCost(operatorCost, operator.rarity, map)
    matchedData.elite = {
      cost: formatSlotCost(totalCost),
      rank: isExcludedFromRanking(operator.charId) ? '-' : getRank(context.eliteCostsByRarity.get(operator.rarity) || [], totalCost),
    }
  }

  ;(operatorCost.skills || []).slice(0, 3).forEach((skillCostList, index) => {
    const mergedCost = mergeCostObjects(skillCostList)
    if (Object.keys(mergedCost).length === 0) {
      return
    }

    const field = `skill${index + 1}`
    const totalCost = getMaterialCost(mergedCost, map)
    matchedData[field] = {
      cost: formatSlotCost(totalCost),
      rank: isExcludedFromRanking(operator.charId) ? '-' : getRank(context.skillCostsByRarity.get(operator.rarity) || [], totalCost),
    }
  })

  return matchedData
}

function getParsedEliteDataMap() {
  const parsedData = parseEliteText(dataText.value)
  excelData.value = parsedData

  const map = new Map()
  for (const item of parsedData) {
    const name = item.name?.trim()
    const normalizedName = normalizeOperatorName(name)
    const field = QUERY_TYPE_TO_FIELD[item.key]
    if (!normalizedName || !field) {
      continue
    }

    if (!map.has(normalizedName)) {
      map.set(normalizedName, createEmptyMatchedData(name))
    }

    map.get(normalizedName)[field] = {
      cost: item.cost ?? '',
      rank: item.rank || ''
    }
  }

  return map
}

function getCostValue(data, field) {
  return data?.[field]?.cost ?? ''
}

function getRankValue(data, field) {
  return data?.[field]?.rank || ''
}

function applyMatchedDataToSlot(index, data) {
  const slot = slots.value[index]
  if (!slot || !data) {
    return
  }

  slot.show = true
  slot.title = data.name || slot.title
  if (data.rarity) {
    slot.star = data.rarity
  }
  slot.data = [
    [
      getCostValue(data, 'elite'),
      getCostValue(data, 'skill1'),
      getCostValue(data, 'skill2'),
      getCostValue(data, 'skill3')
    ],
    [
      getRankValue(data, 'elite'),
      getRankValue(data, 'skill1'),
      getRankValue(data, 'skill2'),
      getRankValue(data, 'skill3')
    ]
  ]

  if (data.charId) {
    slot.titleSearchResult = data.charId
    slot.avatar = `https://torappu.prts.wiki/assets/char_avatar/${data.charId}.png`
  } else if (Object.keys(characterData.value || {}).length > 0) {
    searchTitleCharacter(index, slot.title)
  }
}

function matchSlotData(index, silent = false) {
  const slot = slots.value[index]
  const operatorName = slot?.title?.trim()
  if (!operatorName) {
    if (!silent) alert('请先输入干员名称')
    return false
  }

  const operator = getSlotMatchedOperator(slot)
  if (!operator) {
    if (!silent) ElMessage.warning(`未找到干员「${operatorName}」`)
    return false
  }

  const matchedData = buildMatchedDataFromOperator(operator, rankingContext.value, itemInfoMap.value)
  if (!matchedData) {
    if (!silent) ElMessage.warning(`未找到「${operatorName}」的养成数据`)
    return false
  }

  applyMatchedDataToSlot(index, matchedData)
  if (!silent) ElMessage.success(`已匹配 ${matchedData.name}`)
  return true
}

function matchAllSlots() {
  const failed = []
  let matched = 0
  slots.value.forEach((slot, index) => {
    if (!canMatchSlotData(slot, index)) return
    if (matchSlotData(index, true)) {
      matched++
    } else {
      failed.push(`槽位 ${index + 1}（${slot.title.trim()}）`)
    }
  })
  if (failed.length) {
    ElMessage.warning(`已匹配 ${matched} 个槽位，未匹配：${failed.join('、')}`)
  } else if (matched) {
    ElMessage.success(`已匹配 ${matched} 个槽位`)
  }
}

function saveData() {
  let slotIndex = 0
  for (const data of getParsedEliteDataMap().values()) {
    if (slotIndex >= slots.value.length) {
      addSlot()
    }

    applyMatchedDataToSlot(slotIndex, data)
    slotIndex++
  }
}

/**
 * 解析精英化查询文本，提取干员名称、查询内容、理智消耗和排名
 * @param {string} text - 包含干员查询结果的文本
 * @returns {Array<{name: string, key: string, cost: number, rank: string}>} 解析后的结构化数据
 */
function parseEliteText(text) {
  const results = []
  const lines = text.split('\n')

  let currentName = ''
  let currentKey = ''

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    // 匹配表头行：干员名    xxx    查询内容    xxx
    const headerMatch = trimmed.match(/干员名\s+(.+?)\s+查询内容\s+(.+)$/)
    if (headerMatch) {
      currentName = headerMatch[1].trim()
      currentKey = headerMatch[2].trim()
      continue
    }

    // 匹配数据行：理智消耗为xxx，在同稀有度的排名为xx/xx
    const dataMatch = trimmed.match(/理智消耗为([\d.]+)，在同稀有度的排名为(\d+\/\d+)/)
    if (dataMatch && currentName && currentKey) {
      results.push({
        name: currentName,
        key: currentKey,
        cost: parseFloat(dataMatch[1]),
        rank: dataMatch[2]
      })
    }
  }

  return results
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
  isMounted.value = true
  console.log('LogicalByte 页面已加载')
  loadFromStorage()
  refreshItemValues()
  // 尝试从本地恢复JSON数据，如果存在则不加载
  if (!loadJsonFromStorage()) {
    console.log('本地未找到JSON数据，请手动刷新加载')
  }
  stopCharacterDataSubscription = subscribeLogicalByteCharacterData(() => {
    loadJsonFromStorage()
  })
})





</script>

<style scoped>
.logical-byte-tool-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.logical-byte-container {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
  overflow: hidden;
}

/* 左栏：制图区 */
.left-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #ddd;
  background-color: #f5f5f5;
}

/* 右栏：输入区 */
.right-panel {
  flex: 0 0 400px;
  display: flex;
  flex-direction: column;
  background-color: #fff;
}

/* 面板头部 */
.panel-header {
  padding: 16px 20px;
  border-bottom: 1px solid #ddd;
  background-color: #fff;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.panel-header h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.download-preview-btn,
.theme-preview-btn,
.clear-all-btn {
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 4px;
}

.download-preview-btn {
  color: #fff;
  background-color: #409eff;
  border: 1px solid #409eff;
}

.download-preview-btn:hover:not(:disabled) {
  background-color: #337ecc;
  border-color: #337ecc;
}

.download-preview-btn:disabled {
  cursor: wait;
  opacity: 0.68;
}

.theme-preview-btn {
  color: #333;
  background-color: #fff;
  border: 1px solid #ddd;
}

.theme-preview-btn:hover:not(:disabled) {
  color: #409eff;
  border-color: #409eff;
}

.theme-preview-btn:disabled {
  cursor: wait;
  opacity: 0.68;
}

.clear-all-btn {
  color: #666;
  background-color: #fff;
  border: 1px solid #ddd;
}

.clear-all-btn:hover {
  background-color: #fee;
  border-color: #f56c6c;
  color: #f56c6c;
}

/* 制图区域 */
.canvas-area {
  flex: 1;
  min-width: 0;
  padding: 20px;
  overflow: auto;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
}

/* 图片预览容器 */
.image-preview {
  flex: 0 0 1080px;
  width: 1080px;
  margin: 0 auto;
  background-color: #fff;
  overflow: hidden;
}

/* 图片区块 */
.image-section {
  position: relative;
  border-bottom: 2px solid #e0e0e0;
}

.image-section:last-child {
  border-bottom: none;
}

/* 区块标签 */
.section-label {
  position: absolute;
  top: 8px;
  left: 8px;
  background-color: rgba(0, 0, 0, 0.6);
  color: #fff;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 500;
  z-index: 10;
}

/* 图片容器 */
.image-container {
  width: 100%;
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #fafafa;
}

.image-container img {
  max-width: 100%;
  height: auto;
  display: block;
}

/* 空白占位符 */
.empty-placeholder {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #fafafa;
  color: #999;
  font-size: 0.95rem;
  border: 2px dashed #ddd;
  margin: 0;
}

/* 表头区域特殊样式 */
.header-section {
  background-color: #f0f7ff;
}

.header-section .empty-placeholder {
  background-color: #f0f7ff;
}

/* 内容区域 */
.content-section {
  min-height: 200px;
  padding: 0;
}

.content-section .empty-placeholder {
  min-height: 200px;
}

/* 表格容器 */
.tables-container {
  padding: 0;
}

/* 数据表格 */
.data-table {
  margin-bottom: 0;
  background-color: #fff;
  overflow: hidden;
}

.table-content {
  display: flex;
  gap: 0;
  padding: 0;
}

/* 头像区域 */
.avatar-section {
  flex-shrink: 0;
  width: 180px;
  height: 180px;
}

.avatar-image {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #f0f0f0;
}

.avatar-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 0.9rem;
  background-color: #fafafa;
}

/* 数据表格区域 */
.data-grid {
  width: 900px;
  box-sizing: border-box;
  border-right: 2px solid #333;
  overflow: hidden;
  display: block;
}

.data-grid table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  display: table;
  table-layout: fixed;
}

.header-cell {
  padding: 0;
  border: 2px solid #333;
  color: #333;
  text-align: center;
  width: 180px;
  height: 60px;
  vertical-align: middle;
  font-size: 1.35rem;
  font-weight: 600;
  display: table-cell;
  background-color: #f8f9fa;
}

.character-name-cell {
  background-color: #e3f2fd;
  font-weight: 700;
  color: #1565c0;
}

.empty-header {
  background-color: #f8f9fa;
}

.row-header {
  background-color: #f0f4f8;
  font-weight: 600;
  color: #555;
  font-size: 1.35rem;
}

.data-cell {
  padding: 0;
  border: 2px solid #333;
  color: #333;
  text-align: center;
  width: 180px;
  height: 60px;
  vertical-align: middle;
  font-size: 1.65rem;
  font-weight: 600;
  display: table-cell;
  background-color: white;
}

.data-grid tbody {
  display: table-row-group;
}

.data-grid tr {
  display: table-row;
}

.data-grid tbody tr:hover {
  background-color: transparent;
}

/* 页脚区域 */
.footer-section {
  height: 168px;
  min-height: 168px;
}

.footer-section .empty-placeholder {
  min-height: 100px;
}

.footer-content {
  height: 168px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(135deg, #ff8a3d 0%, #ff6b35 100%);
  color: #fff;
  padding: 0 0 0 40px;
  gap: 32px;
}

.footer-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.footer-row {
  display: flex;
  align-items: baseline;
  font-size: 1.75rem;
  font-weight: bold;
}

.footer-label {
  min-width: 140px;
  flex-shrink: 0;
  color: #fff;
}

.footer-value {
  color: #fff;
  flex: 1;
}

.footer-image {
  width: 168px;
  height: 168px;
  flex-shrink: 0;
  background-color: rgba(255, 255, 255, 0.95);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.footer-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* 输入区域 */
.input-area {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

/* 链接区 */
.link-section {
  padding: 12px 20px;
  background-color: #f8f9fa;
  border-bottom: 1px solid #e0e0e0;
}

.news-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background-color: #fff;
  border: 1px solid #ddd;
  border-radius: 6px;
  text-decoration: none;
  color: #333;
  transition: all 0.2s;
}

.news-link:hover {
  background-color: #e3f2fd;
  border-color: #2196f3;
  transform: translateX(2px);
}

.link-icon {
  font-size: 1.1rem;
}

.link-text {
  flex: 1;
  font-size: 0.9rem;
  font-weight: 500;
}

.external-icon {
  font-size: 1rem;
  color: #666;
  opacity: 0.6;
}

.news-link:hover .external-icon {
  opacity: 1;
  color: #2196f3;
}

/* 输入组 */
.input-group {
  margin-bottom: 24px;
}

.input-label {
  display: block;
  margin-bottom: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  color: #333;
}

.calculation-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 6px 10px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background-color: #fff;
  color: #555;
  font-size: 0.85rem;
  cursor: pointer;
  user-select: none;
}

.calculation-toggle input {
  width: 15px;
  height: 15px;
  margin: 0;
  cursor: pointer;
}

/* 粘贴区域 */
.paste-area {
  width: 100%;
  padding: 30px 20px;
  border: 2px dashed #ddd;
  border-radius: 8px;
  background-color: #fafafa;
  cursor: pointer;
  transition: all 0.2s;
  box-sizing: border-box;
}

.paste-area:hover {
  border-color: #409eff;
  background-color: #f0f7ff;
}

.paste-area:focus {
  outline: none;
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.paste-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.paste-icon {
  font-size: 2rem;
}

.paste-text {
  text-align: left;
}

.paste-text>div:first-child {
  font-size: 0.95rem;
  color: #333;
  font-weight: 500;
  margin-bottom: 4px;
}

.paste-subtext {
  font-size: 0.8rem;
  color: #999;
}

/* 图片信息 */
.image-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding: 8px 12px;
  background-color: #f0f9ff;
  border: 1px solid #b3e0ff;
  border-radius: 4px;
}

.info-text {
  color: #0c7cd5;
  font-size: 0.85rem;
  font-weight: 500;
}

.clear-btn {
  padding: 4px 12px;
  background-color: #fff;
  border: 1px solid #ddd;
  border-radius: 4px;
  color: #666;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}

.clear-btn:hover {
  background-color: #fee;
  border-color: #f56c6c;
  color: #f56c6c;
}

/* JSON数据加载模块 */
.json-load-module {
  margin-bottom: 20px;
  padding: 16px;
  background-color: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
}

.json-module-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.json-module-header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #333;
}

.clear-character-data-btn {
  margin-top: 12px;
}

.material-value-header {
  margin-top: 16px;
}

.json-upload-btn {
  padding: 6px 12px;
  background-color: #409eff;
  border: none;
  border-radius: 4px;
  color: #fff;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 4px;
}

.json-upload-btn:hover:not(:disabled) {
  background-color: #66b1ff;
}

.json-upload-btn:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.json-status {
  margin-bottom: 8px;
  font-size: 0.9rem;
}

.json-success {
  color: #2e7d32;
  font-weight: 500;
}

.json-loading {
  color: #409eff;
  font-weight: 500;
}

.json-empty {
  color: #999;
}

.json-load-time {
  font-size: 0.8rem;
  color: #999;
  margin-bottom: 8px;
}

.json-error {
  padding: 8px;
  background-color: #fee;
  border: 1px solid #f56c6c;
  border-radius: 4px;
  color: #f56c6c;
  font-size: 0.85rem;
}

.json-help {
  margin-top: 12px;
  padding: 12px;
  background-color: #f0f7ff;
  border: 1px solid #b3d8ff;
  border-radius: 4px;
  font-size: 0.85rem;
}

.json-help p {
  margin: 0 0 8px 0;
  font-weight: 600;
  color: #0c7cd5;
}

.json-help ol {
  margin: 0;
  padding-left: 20px;
  color: #555;
}

.json-help li {
  margin-bottom: 4px;
}

.input-field {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.9rem;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.input-field:focus {
  outline: none;
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.input-field::placeholder {
  color: #aaa;
}

/* 错误提示 */
.error-message {
  margin-top: 6px;
  color: #f56c6c;
  font-size: 0.85rem;
}

/* 图片链接输入框 */
.image-url-input {
  cursor: text;
  background-color: #fafafa;
  position: relative;
}

.image-url-input:hover {
  background-color: #f0f7ff;
}

.image-url-input:focus {
  background-color: #f0f7ff;
}

/* 表格表单 */
.table-form {
  margin-top: 10px;
  padding: 16px;
  background-color: #fafafa;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
}

/* 表单区块 */
.form-section {
  margin-top: 16px;
}

.form-section:first-child {
  margin-top: 12px;
}

.form-label {
  display: block;
  margin-bottom: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #555;
}

/* 头像粘贴区 */
.avatar-paste-area {
  width: 100px;
  height: 100px;
  border: 2px dashed #ddd;
  border-radius: 8px;
  background-color: #fff;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  overflow: hidden;
}

.avatar-paste-area:hover {
  border-color: #409eff;
  background-color: #f0f7ff;
}

.avatar-paste-area:focus {
  outline: none;
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.avatar-preview {
  width: 100%;
  height: 100%;
  position: relative;
}

.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.clear-avatar-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 24px;
  height: 24px;
  padding: 0;
  background-color: rgba(0, 0, 0, 0.6);
  border: none;
  border-radius: 50%;
  color: #fff;
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
  transition: all 0.2s;
}

.clear-avatar-btn:hover {
  background-color: #f56c6c;
}

.paste-hint-small {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 0.8rem;
  color: #999;
}

.paste-hint-small span:first-child {
  font-size: 1.5rem;
}

/* 表头输入 */
.headers-input {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.header-field {
  padding: 8px;
  font-size: 0.85rem;
}

/* 数据行输入 */
.data-rows-input {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.calculation-table-wrapper {
  max-height: 260px;
  overflow: auto;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  background-color: #fff;
}

.calculation-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.78rem;
}

.calculation-table th,
.calculation-table td {
  padding: 6px 8px;
  border-bottom: 1px solid #eee;
  text-align: left;
  white-space: nowrap;
}

.calculation-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background-color: #f6f7f9;
  color: #555;
  font-weight: 600;
}

.calculation-table tr:last-child td {
  border-bottom: none;
}

.calculation-empty {
  padding: 10px 12px;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  background-color: #fafafa;
  color: #999;
  font-size: 0.82rem;
}

.data-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.row-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #666;
  width: 40px;
  flex-shrink: 0;
}

.row-cells {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.cell-field {
  padding: 8px;
  font-size: 0.85rem;
}

.input-with-result {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.search-result {
  padding: 4px 8px;
  background-color: #e8f5e9;
  border: 1px solid #c8e6c9;
  border-radius: 4px;
  font-size: 0.75rem;
  color: #2e7d32;
  font-weight: 500;
}

.search-result.error {
  background-color: #fee;
  border-color: #f56c6c;
  color: #f56c6c;
}

/* 槽位配置 */
.slot-controls {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.slot-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
}

.slots-container {
  margin-top: 10px;
}

.slot-config {
  margin-bottom: 16px;
  padding: 16px;
  background-color: #fafafa;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
}

.slot-config:last-child {
  margin-bottom: 0;
}

.slot-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #ddd;
}

.slot-number {
  font-size: 0.9rem;
  font-weight: 600;
  color: #333;
  flex: 1;
}

.slot-show-checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.slot-show-label {
  font-size: 0.85rem;
  color: #666;
}

.slot-content {
  margin-top: 12px;
}

.slot-basic-info {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.slot-title-wrapper {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slot-title-input {
  flex: 1;
}

.title-search-result {
  padding: 4px 8px;
  background-color: #e8f5e9;
  border: 1px solid #c8e6c9;
  border-radius: 4px;
  font-size: 0.75rem;
  color: #2e7d32;
  font-weight: 500;
}

.slot-operator-id {
  margin-left: 8px;
  font-family: Consolas, "Courier New", monospace;
  font-weight: 600;
}

.title-search-result.error {
  background-color: #fee;
  border-color: #f56c6c;
  color: #f56c6c;
}

.slot-candidate-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.slot-candidate-button {
  max-width: 100%;
  padding: 5px 8px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background-color: #fff;
  color: #555;
  font-size: 0.75rem;
  line-height: 1.2;
  cursor: pointer;
}

.slot-candidate-button:hover {
  border-color: #409eff;
  color: #409eff;
}

.slot-candidate-button.active {
  border-color: #409eff;
  background-color: #e8f3ff;
  color: #1677d2;
}

.slot-star-select {
  width: 80px;
  padding: 10px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.9rem;
  background-color: #fff;
  cursor: pointer;
  transition: border-color 0.2s;
}

.slot-star-select:focus {
  outline: none;
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.match-data-btn {
  flex: 0 0 auto;
  min-width: 78px;
  height: 42px;
  padding: 0 12px;
  background-color: #2e7d32;
  border: none;
  border-radius: 4px;
  color: #fff;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.match-data-btn:hover:not(:disabled) {
  background-color: #388e3c;
}

.match-data-btn:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.slot-match-data-btn {
  height: 32px;
  min-width: 74px;
  padding: 0 10px;
}

@media (max-width: 1100px) {
  .logical-byte-tool-page {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .logical-byte-container {
    flex-direction: column;
    overflow: visible;
  }

  .right-panel {
    order: -1;
    flex: none;
    width: 100%;
  }

  .left-panel {
    min-height: 70vh;
  }

  .input-area {
    overflow: visible;
  }
}

/* 图片主题由预览设置控制，也用于 PNG 导出。 */
.image-preview.image-theme-dark {
  background-color: #2d2d2d;
}

.image-preview.image-theme-dark .image-section {
  border-bottom-color: #444;
}

.image-preview.image-theme-dark .image-container {
  background-color: #1e1e1e;
}

.image-preview.image-theme-dark .empty-placeholder {
  background-color: #1e1e1e;
  border-color: #555;
  color: #888;
}

.image-preview.image-theme-dark .header-section {
  background-color: #1a2332;
}

.image-preview.image-theme-dark .header-section .empty-placeholder {
  background-color: #1a2332;
}

.image-preview.image-theme-dark .data-table {
  background-color: #2d2d2d;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.image-preview.image-theme-dark .table-title {
  background-color: #1e1e1e;
  color: #e0e0e0;
  border-bottom-color: #444;
}

.image-preview.image-theme-dark .avatar-placeholder {
  background-color: #1e1e1e;
  color: #888;
}

.image-preview.image-theme-dark .header-cell {
  border-color: #666;
  color: #aaa;
  background-color: #1e1e1e;
}

.image-preview.image-theme-dark .character-name-cell {
  background-color: #1a3a52;
  color: #64b5f6;
}

.image-preview.image-theme-dark .empty-header {
  background-color: #1e1e1e;
}

.image-preview.image-theme-dark .row-header {
  background-color: #1e1e1e;
  color: #aaa;
}

.image-preview.image-theme-dark .data-cell {
  border-color: #666;
  color: #e0e0e0;
  background-color: #2d2d2d;
}

.image-preview.image-theme-dark .data-grid tbody tr:hover {
  background-color: transparent;
}

.image-preview.image-theme-dark .data-grid {
  border-right-color: #666;
}

/* 暗色主题适配 */
@media (prefers-color-scheme: dark) {
  .left-panel {
    background-color: #1e1e1e;
    border-right-color: #444;
  }

  .right-panel {
    background-color: #2d2d2d;
  }

  .panel-header {
    background-color: #2d2d2d;
    border-bottom-color: #444;
    color: #e0e0e0;
  }

  .clear-all-btn {
    background-color: #2d2d2d;
    border-color: #555;
    color: #aaa;
  }

  .theme-preview-btn {
    background-color: #2d2d2d;
    border-color: #555;
    color: #e0e0e0;
  }

  .download-preview-btn {
    background-color: #337ecc;
    border-color: #337ecc;
  }

  .download-preview-btn:hover:not(:disabled) {
    background-color: #409eff;
    border-color: #409eff;
  }

  .clear-all-btn:hover {
    background-color: #3d1f1f;
    border-color: #f56c6c;
    color: #f56c6c;
  }

  .input-label {
    color: #e0e0e0;
  }

  .input-field {
    background-color: #1e1e1e;
    border-color: #555;
    color: #e0e0e0;
  }

  .input-field:focus {
    border-color: #409eff;
  }

  .input-field::placeholder {
    color: #666;
  }

  .image-url-input {
    background-color: #1e1e1e;
  }

  .image-url-input:hover {
    background-color: #1a3a52;
  }

  .image-url-input:focus {
    background-color: #1a3a52;
  }

  .link-section {
    background-color: #1e1e1e;
    border-bottom-color: #444;
  }

  .news-link {
    background-color: #2d2d2d;
    border-color: #555;
    color: #e0e0e0;
  }

  .news-link:hover {
    background-color: #1a3a52;
    border-color: #2196f3;
  }

  .external-icon {
    color: #aaa;
  }

  .news-link:hover .external-icon {
    color: #2196f3;
  }

  .paste-area {
    background-color: #1e1e1e;
    border-color: #555;
  }

  .paste-area:hover {
    border-color: #409eff;
    background-color: #1a3a52;
  }

  .paste-text>div:first-child {
    color: #e0e0e0;
  }

  .paste-subtext {
    color: #888;
  }

  .image-info {
    background-color: #1a3a52;
    border-color: #2196f3;
  }

  .info-text {
    color: #64b5f6;
  }

  .clear-btn {
    background-color: #2d2d2d;
    border-color: #555;
    color: #e0e0e0;
  }

  .clear-btn:hover {
    background-color: #3d1f1f;
    border-color: #f56c6c;
    color: #f56c6c;
  }

  .table-form {
    background-color: #1e1e1e;
    border-color: #555;
  }

  .form-label {
    color: #aaa;
  }

  .avatar-paste-area {
    background-color: #2d2d2d;
    border-color: #555;
  }

  .avatar-paste-area:hover {
    border-color: #409eff;
    background-color: #1a3a52;
  }

  .clear-avatar-btn {
    background-color: rgba(0, 0, 0, 0.8);
  }

  .paste-hint-small {
    color: #888;
  }

  .row-label {
    color: #aaa;
  }

  .add-table-btn {
    background-color: #409eff;
  }

  .search-result {
    background-color: #1a3a1a;
    border-color: #2e7d32;
    color: #81c784;
  }

  .search-result.error {
    background-color: #3d1f1f;
    border-color: #f56c6c;
    color: #ff6b6b;
  }

  .json-load-module {
    background-color: #1e1e1e;
    border-color: #555;
  }

  .json-module-header h3 {
    color: #e0e0e0;
  }

  .json-empty {
    color: #888;
  }

  .json-load-time {
    color: #666;
  }

  .json-help {
    background-color: #1a3a52;
    border-color: #2196f3;
  }

  .json-help p {
    color: #64b5f6;
  }

  .json-help ol {
    color: #aaa;
  }

  .add-table-btn:hover:not(:disabled) {
    background-color: #66b1ff;
  }

  .add-table-btn:disabled {
    background-color: #555;
  }

  .slot-config {
    background-color: #1e1e1e;
    border-color: #555;
  }

  .slot-number {
    color: #e0e0e0;
  }

  .slot-show-label {
    color: #aaa;
  }

  .slot-star-select {
    background-color: #2d2d2d;
    border-color: #555;
    color: #e0e0e0;
  }

  .slot-star-select:focus {
    border-color: #409eff;
  }

  .title-search-result {
    background-color: #1a3a1a;
    border-color: #2e7d32;
    color: #81c784;
  }

  .slot-operator-id {
    color: #b7e3b9;
  }

  .title-search-result.error {
    background-color: #3d1f1f;
    border-color: #f56c6c;
    color: #ff6b6b;
  }

  .slot-candidate-button {
    border-color: #555;
    background-color: #2d2d2d;
    color: #ddd;
  }

  .slot-candidate-button:hover,
  .slot-candidate-button.active {
    border-color: #409eff;
    background-color: #1f3d5a;
    color: #9fd0ff;
  }
}
</style>
