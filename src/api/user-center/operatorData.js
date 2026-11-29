import {getAkAccountOperators, listAkAccounts} from "/src/api/user-center/gameData.js"
import {toOperatorDataList} from "/src/utils/survey/tclOperatorData.js"


export default {
    /**
     * 找回用户填写的干员数据
     *
     * <p>先查绑定账号列表，再按默认条目的 akUid 和 source 读取干员。返回值仍保持旧接口格式
     * {@code {code, msg, data}}，调用方无需改动。</p>
     *
     * @returns {Promise<{code: number, msg: string, data: Array<Object>}>} 干员数据列表
     */
    async getOperatorData() {
        const accounts = await listAkAccounts()
        const account = accounts?.find((item) => item.defaultFlag) ?? accounts?.[0]
        if (!account) {
            return {code: 200, msg: "操作成功", data: []}
        }

        const operatorList = await getAkAccountOperators(account.akUid, account.source)
        return {code: 200, msg: "操作成功", data: toOperatorDataList(operatorList?.items)}
    },

}
