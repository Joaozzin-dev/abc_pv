
import { useEffect, useRef, useState } from 'react'
import { BackHandler, View, Text, StyleSheet, Platform, Linking } from 'react-native'
import { Pressable } from './lib/Press'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from './store/useStore'
import { setSoundEnabled } from './lib/sounds'
import { ROUTES, TABS, DEFAULT_ROUTE, isRoute, isFullscreen, canOpen, screenFromUrl } from './routes'
import { onAuthChanged } from './lib/Authservice'
import { sfx } from './lib/sounds'
import { startSocial, stopSocial, recordPhaseTime } from './lib/social'
import { installFeedback } from './lib/feedback'
import { setReduceMotion } from './lib/motion'
import { buzz } from './lib/haptics'
import ExitDialog from './components/ExitDialog'
import ScreenTransition from './components/ScreenTransition'
import { setCurrentTheme, themeSignature } from './lib/themedRN'
import { C } from './lib/colors'
import { startCloudSync, flushCloudSync, clearLocalUserData } from './lib/cloud'
import { startTracking, stopTracking, trackScreen, track, phaseStart, phaseEnd, phaseOpen } from './lib/analytics'

const setAccount = (account) => useStore.setState({ account })

installFeedback()

import { useTheme, loadSettings } from './screens/ProfileScreen'
import LoginScreen, { authApi } from './screens/login'
import LoadingScreen, { useAppBootstrap } from './screens/LoadingScreen'

const BOOT_TASKS = [
  { label: 'Ajustando suas preferências', optional: true, run: loadSettings },
  {
    label: 'Carregando seu progresso',
    weight: 2,
    optional: true,
    run: async () => {
      await useStore.persist?.rehydrate?.()
    },
  },
  {
    label: 'Verificando sua conta',
    weight: 2,
    optional: true,
    run: async () => {
      const account = await authApi.restoreSession()
      setAccount(account || null)
    },
  },
]

export default function Root() {
  const screen = useStore((s) => s.screen) || DEFAULT_ROUTE
  const setScreen = useStore((s) => s.setScreen)
  const finishPhase = useStore((s) => s.finishPhase)
  const soundEnabled = useStore((s) => s.soundEnabled)
  const account = useStore((s) => s.account)
  const progress = useStore((s) => s.progress)
  const valeId = useStore((s) => s.valeId)
  const insets = useSafeAreaInsets()
  const t = useTheme()
  setCurrentTheme(t)

  const boot = useAppBootstrap(BOOT_TASKS)
  const [booted, setBooted] = useState(false)
  const [exitAsk, setExitAsk] = useState(false)
  const bootedRef = useRef(false)
  bootedRef.current = booted
  const uid = account?.uid

  useEffect(() => {
    if (typeof setSoundEnabled === 'function') setSoundEnabled(soundEnabled !== false)
  }, [soundEnabled])

  useEffect(() => {
    const ask = () => {
      buzz.warning()
      setExitAsk(true)
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const st = useStore.getState()
      const cur = st.screen || DEFAULT_ROUTE
      if (!bootedRef.current || !st.account || cur === DEFAULT_ROUTE) {
        ask()
        return true
      }
      if (phaseOpen(cur)) phaseEnd(cur, 'close')
      st.setScreen?.(DEFAULT_ROUTE)
      return true
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    setReduceMotion(!!t.reduce)
  }, [t.reduce])

  useEffect(() => {
    if (!booted) return
    const ok = isRoute(screen) ? canOpen(screen, progress, valeId) : ['splash', 'login', 'terms', 'map'].includes(screen)
    if (!ok) setScreen?.(DEFAULT_ROUTE)
  }, [booted, screen, progress, valeId])

  useEffect(() => {
    if (!booted || !uid) return
    let alive = true
    let stop
    startCloudSync(account).then((s) => {
      if (!alive) return s()
      stop = () => {
        s()
        stopSocial()
      }
      startSocial()
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [booted, uid])

  useEffect(() => {
    if (!booted || !uid) return
    startTracking(account)
    return () => {
      stopTracking()
    }
  }, [booted, uid])

  const [prevScreen, setPrevScreen] = useState(null)
  useEffect(() => {
    if (!booted || !uid) return
    if (prevScreen && prevScreen !== screen && phaseOpen(prevScreen)) phaseEnd(prevScreen, 'left')
    trackScreen(screen)
    if ((ROUTES[screen]?.phase || screen === 'vale') && !phaseOpen(screen)) phaseStart(screen)
    setPrevScreen(screen)
  }, [booted, uid, screen])

  useEffect(() => {
    if (!booted) return
    return onAuthChanged((user) => {
      if (!user && useStore.getState().account) setAccount(null)
    })
  }, [booted])

  useEffect(() => {
    if (!booted || !uid) return
    const go = (url) => {
      const id = screenFromUrl(url)
      if (id && canOpen(id, useStore.getState().progress, useStore.getState().valeId)) setScreen?.(id)
    }
    Linking.getInitialURL().then(go).catch(() => {})
    const sub = Linking.addEventListener('url', ({ url }) => go(url))
    return () => sub.remove()
  }, [booted, uid])

  const exitDialog = (
    <ExitDialog visible={exitAsk} onStay={() => setExitAsk(false)} onExit={() => BackHandler.exitApp()} />
  )

  if (!booted) {
    return (
      <View style={styles.root}>
      <LoadingScreen
        status={boot.label}
        progress={boot.progress}
        ready={boot.ready}
        error={boot.error}
        onRetry={boot.retry}
        onFinish={() => {
          setScreen?.(DEFAULT_ROUTE)
          setBooted(true)
        }}
      />
      {exitDialog}
      </View>
    )
  }

  if (!account) {
    return (
      <View style={styles.root}>
        <LoginScreen
          onAuthenticated={(res) => {
            if (res?.account) setAccount(res.account)
            setScreen?.(DEFAULT_ROUTE)
          }}
        />
        {exitDialog}
      </View>
    )
  }

  const c = t.c
  const route = ROUTES[screen] || ROUTES[DEFAULT_ROUTE]
  const Screen = route.Component
  const showTabs = !isFullscreen(screen)

  const backToJourney = () => {
    phaseEnd(screen, 'close')
    setScreen(DEFAULT_ROUTE)
  }

  async function signOut() {
    try {
      await flushCloudSync()
    } catch (_) {}
    try {
      await stopTracking('logout')
    } catch (_) {}
    try {
      await authApi.signOut()
    } catch (_) {}
    clearLocalUserData()
    setScreen?.(DEFAULT_ROUTE)
  }

  const props = {}
  if (route.phase) {
    props.onClose = backToJourney
    props.onFinish = (r) => {
      const ms = phaseEnd(screen, 'finish', { mistakes: r?.mistakes, stars: r?.stars })
      finishPhase?.(screen, r || {})
      if ((r?.stars || 0) >= 1) recordPhaseTime(screen, ms)

      setScreen(DEFAULT_ROUTE)
    }
  }
  if (route.needs?.includes('onSignOut')) props.onSignOut = signOut
  if (screen === 'trail' || screen === 'activity') props.onClose = backToJourney

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.body}>
        <ScreenTransition screenKey={`${screen}:${themeSignature(t)}`}>
          <Screen key={`${screen}:${themeSignature(t)}`} {...props} />
        </ScreenTransition>
      </View>

      {showTabs && (
        <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: c.card, borderTopColor: c.line, borderTopWidth: t.bw }]}>
          {TABS.map((tab) => {
            const active = screen === tab.id
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  track('tab_press', { tab: tab.id })
                  if (tab.id !== 'ranking') sfx?.tap?.()
                  setScreen?.(tab.id)
                }}
                style={[styles.tab, { minHeight: t.touch }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
              >
                <Ionicons name={active ? tab.icon : `${tab.icon}-outline`} size={t.fs(22)} color={active ? c.violetInk : c.muted} />
                <Text style={[styles.tabLabel, { fontSize: t.fs(11), color: active ? c.violetInk : c.muted }]}>{tab.label}</Text>
              </Pressable>
            )
          })}
        </View>
      )}
      {exitDialog}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 8,
    ...Platform.select({
      ios: { shadowColor: C.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: -2 } },
      android: { elevation: 8 },
    }),
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabLabel: { fontWeight: '800' },
})