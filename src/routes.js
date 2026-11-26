
import JourneyScreen from './screens/JourneyScreen'
import RankingScreen from './screens/RankingScreen'
import ProfileScreen from './screens/ProfileScreen'
import ValeGate from './screens/ValeGate'
import Fase1 from './fases/fase1'
import Fase2 from './fases/fase2'
import Fase3 from './fases/fase3'
import Fase4 from './fases/fase4'
import ActivityScreen from './activities/ActivityScreen'
import TrailHubScreen from './activities/TrailHubScreen'
import { CHAPTERS, chapterStatus, isValeUnlocked } from './lib/unlocks'

export const ROUTES = {
  jornada: { Component: JourneyScreen, tab: { label: 'Jornada', icon: 'book' } },
  ranking: { Component: RankingScreen, tab: { label: 'Ranking', icon: 'trophy' } },
  perfil: { Component: ProfileScreen, tab: { label: 'Perfil', icon: 'person' }, needs: ['onSignOut'] },
  vale: { Component: ValeGate, fullscreen: true, guard: 'vale' },
  fase1: { Component: Fase1, fullscreen: true, phase: true, guard: 'phase' },
  fase1_hub: { Component: TrailHubScreen, fullscreen: true },
  fase1_legacy: { Component: Fase1, fullscreen: true, phase: true },
  fase2: { Component: Fase2, fullscreen: true, phase: true, guard: 'phase' },
  fase3: { Component: Fase3, fullscreen: true, phase: true, guard: 'phase' },
  fase4: { Component: Fase4, fullscreen: true, phase: true, guard: 'phase' },
  trail: { Component: TrailHubScreen, fullscreen: true },
  activity: { Component: ActivityScreen, fullscreen: true },
}

export const DEFAULT_ROUTE = 'jornada'
export const TABS = Object.entries(ROUTES)
  .filter(([, r]) => r.tab)
  .map(([id, r]) => ({ id, ...r.tab }))

export const isRoute = (id) => !!ROUTES[id]
export const isFullscreen = (id) => !!ROUTES[id]?.fullscreen || id === 'splash' || id === 'terms'

export function canOpen(id, progress, valeId) {
  const g = ROUTES[id]?.guard
  const prog = progress || {}
  if (g === 'phase') return chapterStatus(id, prog) !== 'locked'
  if (g === 'vale') {
    if (!valeId) return true
    if (isValeUnlocked(valeId, prog)) return true
    const allDone =
      Array.isArray(CHAPTERS) &&
      CHAPTERS.length > 0 &&
      CHAPTERS.every((c) => prog[c.id]?.done)
    return !!allDone
  }
  return true
}

export function screenFromUrl(url) {
  const seg = String(url || '').split('?')[0].split('#')[0].split('/').filter(Boolean).pop()
  return ROUTES[seg] ? seg : null
}