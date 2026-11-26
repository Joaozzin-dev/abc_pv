
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createGuardedStorage } from '../lib/guardedStorage.js'
import { normalizeLearnerState } from '../activities/adaptive/evidenceModel.js'

export const useStore = create(
  persist(
    (set, get) => ({
      screen: 'jornada',
      setScreen: (screen) => set({ screen }),

      activityId: null,
      setActivityId: (activityId) => set({ activityId }),

      learnerAdaptive: null,
      setLearnerAdaptive: (learnerAdaptive) => set({ learnerAdaptive }),
      adaptiveAttemptKeys: {},
      markAdaptiveAttemptKey: (key) =>
        set({ adaptiveAttemptKeys: { ...get().adaptiveAttemptKeys, [key]: true } }),


      valeId: 'vale1',
      setValeId: (valeId) => set({ valeId }),

      progress: {},
      setProgress: (progress) => set({ progress }),
      patchProgress: (partial) =>
        set({ progress: { ...get().progress, ...partial } }),

      finishPhase: (faseId, { stars = 1, mistakes = 0 } = {}) => {
        const prev = get().progress[faseId]
        const next = { done: true, stars, mistakes, doneAt: new Date().toISOString() }
        const better =
          !prev ||
          stars > (prev.stars || 0) ||
          (stars === prev.stars && mistakes < (prev.mistakes || 99))
        set({
          progress: {
            ...get().progress,
            [faseId]: better ? next : { ...prev, done: true },
          },
        })
      },

      displayName: 'Dev júnior',
      setDisplayName: (displayName) => set({ displayName }),

      avatarId: 'dev',
      setAvatarId: (avatarId) => set({ avatarId }),

      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled: !!soundEnabled }),

      user: null,
      setUser: (user) => set({ user }),
    }),
    {
      name: 'loja-tonho-store',
      storage: createJSONStorage(() => createGuardedStorage(AsyncStorage)),
      onRehydrateStorage: () => (state, error) => {
        if (error || !state) return
        useStore.setState({ learnerAdaptive: normalizeLearnerState(state.learnerAdaptive) })
      },
      partialize: (s) => ({
        screen: s.screen === 'vale' || String(s.screen).startsWith('fase') ? 'jornada' : s.screen,
        progress: s.progress,
        displayName: s.displayName,
        avatarId: s.avatarId,
        soundEnabled: s.soundEnabled,
        valeId: s.valeId,
        learnerAdaptive: s.learnerAdaptive,
      }),
    }
  )
)

export default useStore
