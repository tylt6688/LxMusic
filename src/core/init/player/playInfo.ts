import { AppState, Platform } from 'react-native'
import { getPlayInfo } from '@/utils/data'
import { getListMusics } from '@/core/list'
import { playList, play } from '@/core/player/player'
import {LIST_IDS} from "@/config/constant.ts"
import listAction from '@/store/list/action'

export default async (setting: LX.AppSetting) => {
  const info = await getPlayInfo()
  global.lx.restorePlayInfo = null
  if (!info?.listId || info.index < 0) return

  if (info.listId === LIST_IDS.TEMP && info.tempMeta) {
    listAction.setTempListMeta(info.tempMeta as any)
  }
  const list = await getListMusics(info.listId)
  if (!list[info.index]) return
  global.lx.restorePlayInfo = info

  await playList(info.listId, info.index)

  if (setting['player.startupAutoPlay']) {
    setTimeout(() => {
      // iOS 在后台初始化播放器时只恢复曲目信息。
      if (Platform.OS !== 'ios' || AppState.currentState === 'active') play()
    })
  }
}
