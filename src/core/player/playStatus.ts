import playerActions from '@/store/player/action'
import playerState from '@/store/player/state'

// 用户要不要继续播。缓冲、加载、引擎 Ready 都还算播放中，
// 按钮保持暂停。只有用户点了暂停或停止，才改回播放。
let playbackRequested = false
let playbackRequestVersion = 0

export const setPlaybackRequested = (requested: boolean) => {
  // 即使当前已被系统暂停，用户再次按暂停也要取消先前的恢复请求。
  playbackRequestVersion++
  playbackRequested = requested
}

export const isPlaybackRequested = () => playbackRequested
export const getPlaybackRequestVersion = () => playbackRequestVersion

export const setIsPlay = (val: boolean) => {
  if (playerState.isPlay == val) return
  playerActions.setIsPlay(val)
}

export const setIsProgressing = (val: boolean) => {
  if (playerState.isProgressing == val) return
  playerActions.setIsProgressing(val)
}

export const setStatusText = (val: string) => {
  if (playerState.statusText == val) return
  playerActions.setStatusText(val)
}
