/* eslint-disable @typescript-eslint/no-misused-promises */
import TrackPlayer, { Event as TPEvent } from 'react-native-track-player'
import { Platform } from 'react-native'
import { pause, play, playNext, playPrev } from '@/core/player/player'
import { getPlaybackRequestVersion, isPlaybackRequested } from '@/core/player/playStatus'
import { markTimeoutExitInteraction } from '@/core/player/timeoutExit'
import { onHeadphonesDisconnected } from '@/utils/nativeModules/utils'
import { initUnifiedPlayerController } from './controller'
import { exitApp } from '@/core/common'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'

let isInitialized = false
let shouldResumeAfterDuck = false
let interrupted: { version: number, music: LX.Player.PlayMusic } | null = null

const handleIOSInterruption = (paused?: boolean, permanent?: boolean) => {
  // RNTrackPlayer 在中断结束且系统未建议恢复时同时发送 paused 和 permanent。
  if (permanent || paused !== true) {
    const pending = interrupted
    interrupted = null
    if (
      paused === false && !permanent && pending &&
      pending.version === getPlaybackRequestVersion() &&
      pending.music === playerState.playMusicInfo.musicInfo && !global.lx.isPlayedStop
    ) {
      play()
    }
    return
  }

  // 恢复上次歌曲信息也会建立音频会话。只有原本请求播放的歌曲才可恢复。
  const music = playerState.playMusicInfo.musicInfo
  if (!music || !isPlaybackRequested() || !playerState.isPlay || global.lx.isPlayedStop) return
  void pause()
  interrupted = { version: getPlaybackRequestVersion(), music }
}

const registerPlaybackService = async() => {
  if (isInitialized) return

  console.log('reg services...')
  initUnifiedPlayerController()
  TrackPlayer.addEventListener(TPEvent.RemotePlay, () => {
    // console.log('remote-play')
    markTimeoutExitInteraction()
    play()
  })

  TrackPlayer.addEventListener(TPEvent.RemotePause, () => {
    // console.log('remote-pause')
    markTimeoutExitInteraction()
    // 用户主动暂停时清除“被中断后自动恢复”意图，避免恢复事件到达后误播
    shouldResumeAfterDuck = false
    void pause()
  })

  // iOS 由 UtilsModule 的 remote-command 处理切歌，重复监听会一次跳过两首。
  if (Platform.OS !== 'ios') {
    TrackPlayer.addEventListener(TPEvent.RemoteNext, () => {
      markTimeoutExitInteraction()
      void playNext()
    })
    TrackPlayer.addEventListener(TPEvent.RemotePrevious, () => {
      markTimeoutExitInteraction()
      void playPrev()
    })
  }

  TrackPlayer.addEventListener(TPEvent.RemoteStop, () => {
    // console.log('remote-stop')
    interrupted = null
    shouldResumeAfterDuck = false
    global.lx.isPlayedStop = false
    exitApp('Remote Stop')
  })

  onHeadphonesDisconnected(() => {
    // 拔掉耳机后，即使中断稍后结束也不能从扬声器继续播放。
    interrupted = null
    if (isPlaybackRequested()) void pause()
  })

  TrackPlayer.addEventListener(TPEvent.RemoteDuck, ({ permanent, paused }) => {
    // iOS 的混音开关由 setupPlayer 配置，收到中断本身不能作为播放指令。
    if (Platform.OS === 'ios') return handleIOSInterruption(paused, permanent)
    if (!settingState.setting['player.isHandleAudioFocus']) {
      if (paused) void play()
      return
    }

    if (permanent) {
      if (shouldResumeAfterDuck) {
        shouldResumeAfterDuck = false
        void play()
      }
      return
    }

    if (paused) {
      shouldResumeAfterDuck = true
      void pause()
      return
    }

    if (shouldResumeAfterDuck) {
      shouldResumeAfterDuck = false
      void play()
    }
  })

  TrackPlayer.addEventListener(TPEvent.RemoteSeek, async({ position }) => {
    markTimeoutExitInteraction()
    global.app_event.setProgress(position as number)
  })
  isInitialized = true
}


export default () => {
  if (global.lx.playerStatus.isRegisteredService) return
  console.log('handle registerPlaybackService...')
  TrackPlayer.registerPlaybackService(() => registerPlaybackService)
  global.lx.playerStatus.isRegisteredService = true
}
