import tclService from "/src/api/user-center/tclClient.js";

// TCL OAuth 游戏数据接口路径：读写游戏账号与干员数据
const OAUTH_AK_ACCOUNTS_PATH = "/oauth2/ak-accounts";
const OAUTH_AK_ACCOUNTS_OPERATORS_PATH = "/oauth2/ak-accounts/operators";
// 默认数据来源路径
const OAUTH_AK_ACCOUNTS_DEFAULT_UPDATE_PATH = "/oauth2/ak-accounts/default/update";
const OAUTH_AK_ACCOUNTS_NOTE_UPDATE_PATH = "/oauth2/ak-accounts/note/update";
const OAUTH_AK_ACCOUNTS_ITEMS_PATH = "/oauth2/ak-accounts/items";
const OAUTH_AK_ACCOUNTS_OPERATOR_SAVE_PATH = "/oauth2/ak-accounts/operators/save";
const OAUTH_AK_ACCOUNTS_PROFILES_PATH = "/oauth2/ak-accounts/profiles";

// TCL 干员养成数据统计结果查询路径：只读统计结果表，无需登录、无需授权范围
const AK_OPERATOR_STATISTICS_RESULT_PATH = "/open/ak-operator-statistics/result";

/**
 * 保存游戏角色信息与干员数据（TCL OAuth 游戏数据接口）
 *
 * <p>需要 TCL access_token 具备 gama-data.write 授权范围；按 source 选择保存目标。
 * 同一游戏账号 2 秒内只接受一次保存请求。失败提示由 tclService 响应拦截器统一弹出。</p>
 *
 * @param {Object} data 保存参数
 * @param {string} data.source 上传来源
 * @param {{akUid: string, nickName?: string, channelName?: string, channelMasterId?: string}} [data.playerInfo] 森空岛账号及绑定信息
 * @param {Object} [data.subaccountInfo] 个人存档目标，包含 subaccountUid
 * @param {Array} data.operators 干员数组，不能为空
 * @returns {Promise<{createdCount: number, updatedCount: number, unchangedCount: number}>} 新增/更新/未变更条数统计
 */
async function saveAkAccountOperators(data) {
  return tclService.post(OAUTH_AK_ACCOUNTS_OPERATOR_SAVE_PATH, data);
}

/**
 * 查询当前用户已绑定的游戏账号列表（TCL OAuth 游戏数据接口）
 *
 * <p>需要 TCL access_token 具备 gama-data.read 授权范围。TCL 侧把用户设置的默认来源
 * （defaultFlag=true）排在最前，其余按最近一次变更时间倒序，前端取首条即为默认展示的数据来源。
 * 失败提示由 tclService 响应拦截器统一弹出。</p>
 *
 * @returns {Promise<Array<{
 *   akUid: string, source: string, defaultFlag: boolean, createTime: string, updateTime: string,
 *   nickName: string, channelName: string, channelMasterId: string, note: string|null
 * }>>} 数据条目列表，默认来源在前。个人存档的昵称、区服和渠道 ID 为空串。
 */
async function listAkAccounts() {
  return tclService.get(OAUTH_AK_ACCOUNTS_PATH);
}

/**
 * 设置默认数据来源（TCL OAuth 游戏数据接口）
 *
 * <p>需要 TCL access_token 具备 gama-data.write 授权范围。每个用户只保留一条默认偏好，重复设置直接覆盖；
 * 设置成功后该条目在账号列表中 defaultFlag=true 并排在最前。
 * 失败提示由 tclService 响应拦截器统一弹出。</p>
 *
 * @param {Object} data 默认来源参数
 * @param {string} data.akUid 数据条目 UID：森空岛账号传游戏 UID，个人存档传完整存档 UID
 * @param {string} data.source 账号列表返回的数据来源
 * @returns {Promise<null>} 成功时 data 为 null
 */
async function setDefaultAkAccount(data) {
  return tclService.post(OAUTH_AK_ACCOUNTS_DEFAULT_UPDATE_PATH, data);
}

/**
 * 修改当前用户的账号或个人存档备注，传空字符串清空备注。
 * @param {{akUid: string, source: string, note: string}} data 账号列表中的 UID、来源和新备注
 * @returns {Promise<{akUid: string, source: string, note: string|null}>}
 */
async function updateAkAccountNote({akUid, source, note}) {
  return tclService.post(OAUTH_AK_ACCOUNTS_NOTE_UPDATE_PATH, {akUid, source, note});
}

/**
 * 按账号或个人存档全量拉取干员数据（TCL OAuth 游戏数据接口）
 *
 * <p>需要 TCL access_token 具备 gama-data.read 授权范围，且该 akUid 在当前用户名下；
 * 该条目无数据时 items 为空数组。必须显式传入账号列表返回的 source。
 * 失败提示由 tclService 响应拦截器统一弹出。</p>
 *
 * @param {string} akUid 游戏账号 UID 或完整存档 UID
 * @param {string} source 账号列表返回的数据来源
 * @returns {Promise<{akUid: string, items: Array<Object>}>} 该账号的干员全量数据
 */
async function getAkAccountOperators(akUid, source) {
  if (!source) {
    throw new Error('读取干员数据时必须指定数据来源 source');
  }
  return tclService.get(OAUTH_AK_ACCOUNTS_OPERATORS_PATH, {params: {akUid, source}});
}

/**
 * 按游戏账号 UID 全量拉取物品存量快照（TCL OAuth 游戏数据接口）
 *
 * <p>需要 TCL access_token 具备 gama-data.read 授权范围，且该 akUid 在当前用户名下；
 * 物品没有手动/自动来源之分，akUid 必须是游戏账号 UID。
 * 该账号从未上报过物品时 items 为空数组，updateTime 为 null。
 * 失败提示由 tclService 响应拦截器统一弹出。</p>
 *
 * @param {string} akUid 游戏账号 UID
 * @returns {Promise<{akUid: string, items: Array<{itemId: string, count: number}>, updateTime: string|null}>} 物品存量快照
 */
async function getAkAccountItems(akUid) {
  return tclService.get(OAUTH_AK_ACCOUNTS_ITEMS_PATH, {params: {akUid}});
}

/**
 * 创建或获取个人存档。
 * @param {string} subaccountUid 完整存档 UID
 * @returns {Promise<{subaccountUid: string, source: string}>} 存档 UID 和实际建档平台
 */
async function createAkProfile(subaccountUid) {
  return tclService.post(OAUTH_AK_ACCOUNTS_PROFILES_PATH, {subaccountUid});
}

/**
 * 查询干员养成数据统计结果（TCL 干员数据统计接口）
 *
 * <p>只读统计结果表，无需登录、无需授权范围，故不携带业务参数；尚未跑过统计时返回空数组。
 * 各分布字段（elite / skill1~3 / modA、X、Y、D、B）为「取值 → 记录数」的对象，
 * 与旧接口 {@code Map<Integer, Integer>} 序列化后的形态一致，消费方无需额外转换。</p>
 *
 * @returns {Promise<Array<Object>>} 按干员编码升序排列的统计结果
 */
async function getAkOperatorStatisticsResult() {
  return tclService.get(AK_OPERATOR_STATISTICS_RESULT_PATH);
}

export {
  saveAkAccountOperators,
  listAkAccounts,
  setDefaultAkAccount,
  updateAkAccountNote,
  getAkAccountOperators,
  getAkAccountItems,
  createAkProfile,
  getAkOperatorStatisticsResult,
};
