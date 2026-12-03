
import operator_update_time from '/public/json/operator_update_time.json'
import operator_table_v2 from '../../public/json/operator/character_table_simple.v2.json'
import {dateFormat} from "/src/utils/dateUtil.js";

function getEquipUpdateTime(){
    let equipUpdateTimeMap = new Map()
    for(const charId in operator_table_v2){
        const operatorInfo = operator_table_v2[charId];
        if(operatorInfo.equip){
            for(const equipItem of operatorInfo.equip){
                const {uniEquipName,uniEquipGetTime} = equipItem
                // console.log('时间戳',uniEquipGetTime,'名称',uniEquipName)
                equipUpdateTimeMap.set(uniEquipName,dateFormat(uniEquipGetTime*1000))
            }
        }
    }
    return equipUpdateTimeMap
}



function getOperatorTableV2(){
    for(const charId in operator_table_v2){
        const {name} = operator_table_v2[charId]

        let updateTimeStamp = new Date().getTime()
        let itemObtainApproach = '常驻干员'
        if(operator_update_time[charId]){
            const {updateTime,obtainApproach} =operator_update_time[charId]
            updateTimeStamp =  new Date(updateTime).getTime()
            itemObtainApproach = obtainApproach
        }

        operator_table_v2[charId].date = updateTimeStamp
        operator_table_v2[charId].updateTime = updateTimeStamp
        operator_table_v2[charId].itemObtainApproach = itemObtainApproach
    }
    return operator_table_v2;
}



const operatorTableV2 = getOperatorTableV2()

export { operatorTableV2,getEquipUpdateTime}