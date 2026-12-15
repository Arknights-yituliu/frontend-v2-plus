import Dexie from 'dexie'
import { authorizeZoot, createPrivateZootSet, findOwnZootSet } from '../api/maa/operatorZootMatcher.js'

const db = new Dexie('operator-matcher-zoot')
db.version(1).stores({ sessions: 'id' })

// 访问令牌只驻留内存。用户勾选保持登录后，单独保存加密的续期信息。
// 同源脚本仍能调用浏览器密钥，不能将此视为防御 XSS 的边界。
export function createZootSession(table = db.sessions) {
  let current = null
  const account = () => current?.name || ''

  async function logout() {
    current = null
    await table.delete('current')
  }

  async function restore() {
    const record = await table.get('current')
    if (!record) {
      current = null
      return ''
    }
    try {
      const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, record.key, record.data)
      const saved = JSON.parse(new TextDecoder().decode(bytes))
      if (saved.refreshToken && saved.expires > Date.now()) {
        if (current?.refreshToken !== saved.refreshToken) current = saved
        return account()
      }
    } catch { /* 损坏或无法解密的会话需要重新登录 */ }
    await logout()
    return ''
  }

  async function remember(login) {
    const saved = {
      userId: login.user_info?.id,
      name: login.user_info?.user_name || current?.name || 'ZOOT',
      refreshToken: login.refresh_token,
      expires: Date.parse(login.refresh_token_valid_before),
    }
    current = { ...saved, token: login.token, validBefore: Date.parse(login.valid_before) }
    if (!saved.refreshToken || !(saved.expires > Date.now())) return false
    try {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const bytes = new TextEncoder().encode(JSON.stringify(saved))
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)
      await table.put({ id: 'current', key, iv, data })
      return true
    } catch { return false }
  }

  async function upload(request, credentials, keep) {
    let persisted = true
    try {
      let token = current?.token
      let userId = current?.userId
      if (!current) {
        const login = await authorizeZoot(credentials)
        token = login.token
        userId = login.user_info?.id
        if (keep) persisted = await remember(login)
      } else if (!token || !(current.validBefore > Date.now() + 30000)) {
        if (!current.refreshToken || !(current.expires > Date.now())) {
          throw Object.assign(new Error('Expired'), { phase: 'refresh', status: 401 })
        }
        const login = await authorizeZoot({ refreshToken: current.refreshToken })
        token = login.token
        userId = login.user_info?.id
        persisted = await remember(login)
      }
      const existing = await findOwnZootSet(request.copilot_ids, userId, token)
      if (existing) return { id: existing, persisted, reused: true }
      // 不自动重放创建请求，避免网络异常时重复创建。
      const id = await createPrivateZootSet(request, token)
      return { id, persisted, reused: false }
    } catch (error) {
      if (current && (error.status === 401 || (error.phase === 'refresh' && error.status === 403))) {
        await logout().catch(() => {})
        error.phase = 'expired'
      }
      throw error
    }
  }
  return { account, restore, upload, logout }
}
