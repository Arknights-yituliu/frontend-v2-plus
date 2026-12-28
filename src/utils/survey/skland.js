import hmacSHA256 from 'crypto-js/hmac-sha256'
import md5 from 'crypto-js/md5'

import { createMessage} from "/src/utils/message";
import toolAPI from '/src/api/backend/tool.js'
import {operatorTableV2} from "/src/utils/gameData.js";

import axios from "axios";

const SKLAND_DOMAIN = "https://zonai.skland.com";
const PLAYER_BINDING_URL = '/api/v1/game/player/binding'
const CULTIVATE_PLAYER_API = '/api/v1/game/cultivate/player'
// 「我的干员」从玩家信息读取练度、信赖和时装
const PLAYER_INFO_API = '/api/v1/game/player/info'


let equipDict = new Map()
if (equipDict.size < 100) {
    for (const charId in operatorTableV2) {
        const characterInfo = operatorTableV2[charId]
        if (characterInfo.equip) {
            for (const equip of characterInfo.equip) {
                equipDict.set(equip.uniEquipId, equip.typeName2)
            }
        }
    }
}


async function getPlayBindingV2(defaultAkUid, params, cred, token) {


    let uid = '0'
    let nickName = ""

    let channelName = '默认'
    let channelMasterId = -1

    const url = `${SKLAND_DOMAIN}${PLAYER_BINDING_URL}`

    const headers = getHeaders(PLAYER_BINDING_URL, params, cred, token)

    let bindingData = {
        bindingList: [],
        uid: uid,
        nickName: nickName,
        channelName: '官服',
        channelMasterId: 1
    }


    await axios.get(url,
        {
            headers: headers
        }
    ).then(response => {

        response = response.data
        // console.log(response)
        if (response.code !== 0) {
            createMessage({type:'error',text:"森空岛CRED错误或失效"})
        } else {
            const list = response.data.list

            let akBindingList = []

            for (const item of list) {
                if (item.appCode === 'arknights') {
                    akBindingList = item.bindingList
                    break
                }
            }

            for (const binding of akBindingList) {
                if (defaultAkUid !== '0') {
                    if (binding.uid === defaultAkUid) {
                        uid = binding.uid;
                        nickName = binding.nickName;
                        channelName = binding.channelName
                        channelMasterId = binding.channelMasterId
                        break;
                    }
                }

                if (binding.isOfficial) {
                    uid = binding.uid;
                    nickName = binding.nickName;
                    channelName = binding.channelName
                    channelMasterId = binding.channelMasterId
                    break;
                }
            }

            if (typeof uid === "undefined") {
                const binding = list[0].bindingList[0]
                uid = binding.uid;
                nickName = binding.nickName;
                channelName = binding.channelName
                channelMasterId = binding.channelMasterId
            }

            bindingData.bindingList = akBindingList;
            bindingData.nickName = nickName;
            bindingData.uid = uid;
            bindingData.channelName = channelName
            bindingData.channelMasterId = channelMasterId
        }
    }).catch(error => {
        const log = {
            message: JSON.stringify(error.response),
            apiPath: PLAYER_BINDING_URL,
            logType: 'error'
        }

        console.log(error)
        createMessage({type:'error',text:'森空岛：' + error.response.data.message})
        return void 0
    })

    return bindingData;
}


/**
 * 获取cred和secret
 * @param text 用户输入的字符串
 * @return {{cred: *, secret: *}}  cred和secret
 */
function getCredAndSecret(text) {

    if (!text.includes(',')) {
        createMessage({type:'error',text:'输入格式不正确,应是一个中间包含逗号的一串字母'})
    }
    text = text.replace(/\s+/g, '')
        .replace(/["']/g, '')

    const textArr = text.split(',')
    const cred = textArr[0]
    const secret = textArr[1]
    return {cred, secret}

}



async function getSklandData(path, akUid, cred, token) {
    const params = `uid=${akUid}`
    const headers = getHeaders(path, params, cred, token)
    const {data: result} = await axios.get(`${SKLAND_DOMAIN}${path}?${params}`, {headers})
    if (result.code !== 0 || !result.data) {
        throw new Error(result.message || result.msg || '读取森空岛数据失败')
    }
    return result.data
}

// 隐藏的账号一图流仍按计算器格式读取干员。
export async function getWarehouseInfo(akUid, cred, token) {
    const warehouse = await getSklandData(CULTIVATE_PLAYER_API, akUid, cred, token)
    return {
        uid: akUid,
        operatorDataList: formattingOperatorData(warehouse.characters),
        itemList: formatItems(warehouse.items),
    }
}

function formatItems(items) {
    return items.map(item => ({itemId: item.id, quantity: item.count}))
}

// 「我的干员」只从计算器读取物品，干员和时装共用一次 player/info 请求。
async function getOperatorSyncData(binding, cred, token) {
    const {uid, nickName, channelName, channelMasterId} = binding
    const [player, warehouse] = await Promise.all([
        getSklandData(PLAYER_INFO_API, uid, cred, token),
        getSklandData(CULTIVATE_PLAYER_API, uid, cred, token),
    ])
    if (!Array.isArray(player.chars) || !player.chars.length ||
        !player.chars.every(char => char?.charId && Number.isFinite(char.favorPercent))) {
        throw new Error('未获取到完整的森空岛干员或信赖数据')
    }

    // 转为原有练度字段，沿用潜能、星级和模组类型的映射规则。
    const characters = player.chars.map(char => ({
        id: char.charId,
        level: char.level,
        evolvePhase: char.evolvePhase,
        potentialRank: char.potentialRank,
        mainSkillLevel: char.mainSkillLvl,
        favorPercent: char.favorPercent,
        skills: char.skills?.map(skill => ({level: skill.specializeLevel})),
        // 初始模组和未解锁模组也会返回 level 1，只有已解锁的非初始模组计入练度。
        equips: char.equip?.filter(equip => !equip.id.startsWith('uniequip_001_') && equip.locked === false)
            .map(equip => ({...equip, typeName2: player.equipmentInfoMap?.[equip.id]?.typeName2})),
    }))

    return {
        uid, nickName, channelName, channelMasterId,
        operatorDataList: formattingOperatorData(characters),
        skins: normalizeSklandSkins(player.skins),
        itemList: formatItems(warehouse.items),
    }
}


/**
 * 归一化森空岛 player/info 返回的时装集合
 *
 * <p>森空岛原始结构为 [{id, ts}]；同时兼容已归一化的 [{skinId, gainTs}] 与以 skinId 为键的对象形态。
 * 这里只做字段改名与结构展开，去重与合法性校验统一由 buildSkinEntries 处理。</p>
 *
 * @param {Array|Object} rawSkins player/info 的 data.skins
 * @returns {Array<{skinId: string, gainTs: number|undefined}>} 时装条目
 */
export function normalizeSklandSkins(rawSkins) {
    const entries = []

    if (Array.isArray(rawSkins)) {
        for (const skin of rawSkins) {
            if (!skin || typeof skin !== 'object') {
                continue
            }
            entries.push({skinId: skin.id ?? skin.skinId, gainTs: skin.ts ?? skin.gainTs})
        }
    } else if (rawSkins && typeof rawSkins === 'object') {
        for (const skinId in rawSkins) {
            const skin = rawSkins[skinId] || {}
            entries.push({skinId: skin.id ?? skinId, gainTs: skin.ts ?? skin.gainTs})
        }
    }

    return entries
}


function formattingOperatorData(characterList) {

    let operatorList = []

    for (const character of characterList) {

        const {id, level, evolvePhase, mainSkillLevel, skills, equips, potentialRank} = character
        const potential = Math.ceil(potentialRank + 1)

        // 干员星级格式统一化修复: v2 数据 rarity 已改为 1-6 星级，去掉 +1 转换
        // 兜底：本地干员表未收录该干员（新干员/数据未同步）时不丢弃，星级默认 0
        let rarity = 0;
        if (operatorTableV2[id]) {
            rarity = operatorTableV2[id].rarity
        }


        let operator = {
            own: true,
            charId: id,
            level: level,
            elite: evolvePhase,
            potential: potential,
            mainSkill: mainSkillLevel,
            favorPercent: character.favorPercent,
            rarity: rarity,
            skill1: 0,
            skill2: 0,
            skill3: 0,
            modX: 0,
            modY: 0,
            modD: 0,
            modA: 0,
            modB:0
        }

        if (skills) {
            for (let i = 0; i < skills.length; i++) {
                if (skills[i]) {
                    operator[`skill${i + 1}`] = skills[i].level
                }
            }
        }

        if (equips) {
            for (const equip of equips) {
                const equipType = equipDict.get(equip.id) ?? equip.typeName2
                if (!['X', 'Y', 'D', 'A', 'B'].includes(equipType)) continue
                operator[`mod${equipType}`] = equip.level
            }
        }


        operatorList.push(operator)
    }


    return operatorList
}


function getSign(path, params, token) {
    let timestamp = Math.floor((new Date().getTime() - 300) / 1000).toString();

    const headers = {
        platform: '3',
        timestamp: timestamp,
        dId: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/118.0',
        vName: '1.2.0'
    }
    params = params ? params : ''
    let text = path + params + timestamp + JSON.stringify(headers);

    const sign = md5(hmacSHA256(text, token).toString()).toString()

    return {timestamp, sign}
}

export function getHeaders(url, params, cred, token) {
    const {timestamp, sign} = getSign(url, params, token);

    return {
        "platform": '3',
        "timestamp": timestamp,
        "dId": 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/118.0',
        "vName": '1.2.0',
        "cred": cred,
        "sign": sign
    }
}

export default {
    getPlayBindingV2,

    getWarehouseInfo,
    getOperatorSyncData,
    normalizeSklandSkins
}
