const OPERATOR_ZOOT_MATCHER_API_BASE = 'https://prts.maa.plus'

const DEFAULT_LIMIT = 50
const DEFAULT_MAX_PAGES = 6
const DEFAULT_TIMEOUT_MS = 15000

function buildOperatorZootMatcherUrl(path, query = {}) {
    const url = new URL(path, OPERATOR_ZOOT_MATCHER_API_BASE)

    for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null || value === '') {
            continue
        }

        url.searchParams.set(key, String(value))
    }

    return url.toString()
}

async function fetchOperatorZootMatcherJson(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
            headers: {
                Accept: 'application/json',
                ...(options.headers || {}),
            },
        })

        if (!response.ok) {
            throw Object.assign(new Error(`ZOOT request failed with status ${response.status}`), { status: response.status })
        }

        const result = await response.json()

        if (result?.status_code !== 200) {
            throw Object.assign(new Error('ZOOT returned an unexpected response'), { status: result?.status_code })
        }

        return result.data
    } catch (error) {
        if (error?.name === 'AbortError') {
            throw new Error('连接 ZOOT 作业站超时，请稍后重试')
        }

        throw error
    } finally {
        clearTimeout(timeoutId)
    }
}

async function queryOperatorZootMatcherJobPage({ keyword, queryMode, page, limit = DEFAULT_LIMIT }) {
    const keywordQuery = queryMode === 'document'
        ? { document: keyword }
        : { levelKeyword: keyword }

    return fetchOperatorZootMatcherJson(
        buildOperatorZootMatcherUrl('/copilot/query', {
            limit,
            page,
            ...keywordQuery,
            order_by: 'hot',
            desc: true,
        }),
    )
}

async function searchOperatorZootMatcherJobs(searchKeyword, options = {}) {
    const keyword = searchKeyword?.trim()
    const queryMode = options.queryMode === 'document' ? 'document' : 'level'
    const limit = options.limit ?? DEFAULT_LIMIT
    const startPage = Math.max(1, Math.floor(Number(options.startPage) || 1))
    const pageCount = Math.max(1, Math.floor(Number(options.pageCount ?? options.maxPages) || DEFAULT_MAX_PAGES))
    const endPage = startPage + pageCount - 1

    if (!keyword) {
        return {
            jobs: [],
            total: 0,
            fetchedPages: 0,
            nextPage: startPage,
            truncated: false,
        }
    }

    const jobs = []
    let page = startPage
    let hasNext = true
    let total = 0

    while (hasNext && page <= endPage) {
        const data = await queryOperatorZootMatcherJobPage({
            keyword,
            queryMode,
            page,
            limit,
        })

        jobs.push(...(data?.data || []))
        total = data?.total ?? total
        hasNext = Boolean(data?.has_next)
        page += 1
    }

    return {
        jobs,
        total,
        fetchedPages: page - startPage,
        nextPage: page,
        truncated: hasNext,
    }
}

async function listOperatorZootMatcherStageInfo() {
    return fetchOperatorZootMatcherJson(buildOperatorZootMatcherUrl('/arknights/level'))
}

function buildOperatorZootMatcherJobApiUrl(id) {
    return buildOperatorZootMatcherUrl(`/copilot/get/${id}`)
}

export {
    OPERATOR_ZOOT_MATCHER_API_BASE,
    buildOperatorZootMatcherJobApiUrl,
    listOperatorZootMatcherStageInfo,
    searchOperatorZootMatcherJobs,
}

// 只使用匹配器内主动登录取得的会话，不读取其他站点的登录信息。
export async function authorizeZoot({ email, password, refreshToken }) {
    const phase = refreshToken ? 'refresh' : 'login'
    try {
        const login = await fetchOperatorZootMatcherJson(buildOperatorZootMatcherUrl(`/user/${phase}`), {
            method: 'POST',
            redirect: 'error',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : { email: email.trim(), password }),
        })
        if (typeof login?.token !== 'string' || !login.token.trim()) throw new Error()
        return login
    } catch (error) {
        throw Object.assign(new Error('ZOOT authorization failed'), { phase, status: error.status })
    }
}

// 查询和创建共享同一授权，禁止携带一图流的登录信息。
function postZootSet(path, body, token) {
    const accessToken = token.trim().replace(/^Bearer\s+/i, '')
    if (!/^[A-Za-z0-9._~+/-]+=*$/.test(accessToken) || /^Bearer$/i.test(accessToken)) {
        throw Object.assign(new Error('Invalid access token format'), { status: 'invalid-token' })
    }
    return fetchOperatorZootMatcherJson(buildOperatorZootMatcherUrl(path), {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(body),
    })
}

export async function createPrivateZootSet(request, token) {
    return postZootSet('/set/create', {
        name: request.name,
        description: request.description,
        copilot_ids: request.copilot_ids,
        status: 'PRIVATE',
    }, token)
}

export async function findOwnZootSet(ids, userId, token) {
    try {
        if (!userId) throw new Error('Missing user ID')
        const creator = String(userId)
        for (let page = 1; ; page++) {
            // 服务端只过滤「包含这些作业」，还需逐项核对数量和执行顺序。
            const result = await postZootSet('/set/query', {
                creator_id: creator, copilot_ids: ids, page, limit: 50, desc: true, only_following: false,
            }, token)
            if (!Array.isArray(result?.data) || typeof result.has_next !== 'boolean') throw new Error('Invalid page')
            for (const item of result.data) {
                if (String(item.creator_id) !== creator) continue
                if (!Array.isArray(item.copilot_ids)) throw new Error('Missing job IDs')
                if (item.copilot_ids.length !== ids.length || !ids.every((id, i) => id === item.copilot_ids[i])) continue
                if (!Number.isSafeInteger(item.id) || item.id <= 0) throw new Error('Invalid set ID')
                return item.id
            }
            if (!result.has_next) return null
            if (!result.data.length || page * 50 >= result.total) throw new Error('Inconsistent pagination')
        }
    } catch (error) {
        throw Object.assign(new Error('ZOOT set lookup failed'), { phase: 'lookup', status: error.status })
    }
}
