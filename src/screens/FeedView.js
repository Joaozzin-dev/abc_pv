
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Animated, AppState, FlatList, Image, Modal, RefreshControl, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { View, Text, Pressable, ScrollView, Ionicons } from '../lib/themedRN'
import { C } from '../lib/colors'
import { useStore } from '../store/useStore'
import { CHAPTERS, VALE } from '../lib/unlocks'
import { sfx } from '../lib/sounds'
import { ONLINE_MS, useFeed, usePublicProfile, canPublish, invalidateProfileCache } from '../lib/social'
import { institutionInfo } from '../lib/institutionBadge'
import { setProfilePublic, flushCloudSync } from '../lib/cloud'
import { useUps } from '../lib/ups'
import { CHARACTERS, useTheme } from './ProfileScreen'

const TILE = C.tile 
const STAGE = { fundamental: 'Ensino fundamental', medio: 'Ensino médio', tecnico: 'Ensino técnico', superior: 'Ensino superior' }

// Janela (em horas) mostrada na lista "Ativos agora". Mantenha igual a ACTIVE_WINDOW_MS em lib/social.
const ACTIVE_HOURS = 24

// Troque por 'Silkscreen_700Bold' (ou outra fonte pixel) depois de carregar a fonte. Com undefined usa a fonte padrão.
const PIXEL_FONT = undefined
const DISPLAY = PIXEL_FONT ? { fontFamily: PIXEL_FONT } : null


/* ------------------------------ utilidades ------------------------------ */
function fmtTime(ms) {
  if (!ms) return '—'
  const s = ms / 1000
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
function ago(ms, now = Date.now()) {
  const m = Math.max(0, Math.round((now - ms) / 60000))
  if (m < 1) return 'agora'
  if (m < 60) return `há ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `há ${h} h`
  return `há ${Math.floor(h / 24)} d`
}
function presence(seenMs, now = Date.now()) {
  if (now - seenMs < ONLINE_MS) return { online: true, label: 'Online agora', color: C.success, ink: C.successDark }
  return { online: false, label: `Ativo ${ago(seenMs, now)}`, color: C.orange, ink: C.orangeDark }
}

/** "Agora" que se atualiza sozinho a cada `step` ms, só com o app aberto. */
function useNow(step = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => AppState.currentState === 'active' && setNow(Date.now()), step)
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setNow(Date.now()))
    return () => {
      clearInterval(id)
      sub.remove()
    }
  }, [step])
  return now
}

const itemOf = (id) => [...CHAPTERS, ...VALE].find((x) => x.id === id)
function titleOf(id) {
  const it = itemOf(id)
  if (it) return it.short || it.title
  return id === 'vale1' ? 'Plantão noturno' : id === 'vale2' ? 'Código sem rede' : id
}
// sem avatarId = personagem padrão, o mesmo que o Perfil mostra para a própria pessoa
const charOf = (avatarId) => CHARACTERS?.find?.((c) => String(c.id) === String(avatarId)) || CHARACTERS?.[0]
const tintOf = (avatarId) => charOf(avatarId)?.bg || C.blueSoft

function describe(p) {
  const t = titleOf(p.itemId)
  const sub = itemOf(p.itemId)?.subtitle
  if (p.kind === 'stars3')
    return {
      glyph: 'star', color: C.orange, bg: C.orangeSoft,
      title: `3 estrelas em ${t}`, sub: sub || 'Missão perfeita!',
      bar: { fill: C.yellow, ink: C.orangeDark, text: p.timeMs ? fmtTime(p.timeMs) : '3 / 3', stars: 3 },
    }
  if (p.kind === 'record')
    return {
      glyph: 'bolt', color: C.violet, bg: C.violetSoft,
      title: `Novo recorde em ${t}`, sub: 'Bateu o próprio tempo',
      bar: { fill: C.violetLine, ink: C.violetDark, text: fmtTime(p.timeMs) },
    }
  return {
    glyph: 'trophy', color: C.success, bg: C.successSoft,
    title: `Recorde no ${t}`, sub: 'Speed run · Vale do Silêncio',
    bar: { fill: C.successLine, ink: C.successDark, text: `${p.score || 0} acertos · ${fmtTime(p.timeMs)}` },
  }
}

/* =====================================================================
 *  PIXEL ART
 * ===================================================================== */
const PX = 4 // tamanho de "1 pixel" da interface

// Retângulo com cantos "mordidos" (degrau de 1 pixel), feito com duas Views em cruz.
function Shape({ color, inset = 0, top = 0, px = PX }) {
  const a = { position: 'absolute', backgroundColor: color }
  return (
    <>
      <View style={[a, { left: inset, right: inset, top: top + px + inset, bottom: -top + px + inset }]} />
      <View style={[a, { left: px + inset, right: px + inset, top: top + inset, bottom: -top + inset }]} />
    </>
  )
}

// Caixa pixelada: sombra dura embaixo + borda + preenchimento. Afunda quando `pressed`.
function PixelBox({ fill, edge, shadow, style, pad = PX * 2, children, pressed }) {
  return (
    <View style={[{ paddingBottom: PX }, style]}>
      <View style={{ transform: [{ translateY: pressed ? PX : 0 }] }}>
        {shadow && !pressed ? <Shape color={shadow} top={PX} /> : null}
        <Shape color={edge} />
        <Shape color={fill} inset={PX} />
        <View style={{ padding: pad }}>{children}</View>
      </View>
    </View>
  )
}

// Cartão tocável: a caixa pixelada afunda ao tocar.
function PressCard({ onPress, label, style, children, fill = C.card, edge = C.line, shadow = C.line, pad = 14 }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={style}>
      {({ pressed }) => (
        <PixelBox fill={fill} edge={edge} shadow={shadow} pad={pad} pressed={pressed}>
          {children}
        </PixelBox>
      )}
    </Pressable>
  )
}

// Desenhos em grade 7x7 (um quadradinho por "X").
const GLYPHS = {
  star: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
  bolt: ['....XX.', '...XX..', '..XX...', '.XXXXX.', '...XX..', '..XX...', '.XX....'],
  trophy: ['XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...', '..XXX..', '.XXXXX.'],
  up: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '..XXX..', '..XXX..', '..XXX..'],
}
function PixelGlyph({ name, color, u = 5 }) {
  const rows = GLYPHS[name] || GLYPHS.star
  return (
    <View style={{ width: u * rows[0].length, height: u * rows.length }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rows.map((row, r) =>
        row.split('').map((ch, c) =>
          ch === 'X' ? <View key={`${r}${c}`} style={{ position: 'absolute', left: c * u, top: r * u, width: u, height: u, backgroundColor: color }} /> : null
        )
      )}
    </View>
  )
}

// Faixa quadriculada (o "chão" de banners, cartões e painéis).
function Checker({ tint, n = 24, h = 8 }) {
  return (
    <View style={{ flexDirection: 'row', height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }).map((_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: tint }}>
          <View style={{ flex: 1, backgroundColor: i % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.06)' }} />
        </View>
      ))}
    </View>
  )
}

/** Botão pixelado: afunda ao tocar. `fs` e `touch` vêm do tema (tamanho do texto e área de toque). */
function Btn({ label, onPress, color = C.blue, dark = C.blueDark, ink = C.white, busy, small, glyph, glyphColor, a11y, fs = (n) => n, touch = 40, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={a11y || label}
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
      style={[{ opacity: busy ? 0.7 : 1 }, style]}
    >
      {({ pressed }) => (
        <PixelBox fill={color} edge={dark} shadow={dark} pad={PX} pressed={pressed}>
          <View style={{ minHeight: small ? 34 : touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
            {busy ? (
              <ActivityIndicator size="small" color={ink} />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {glyph ? <PixelGlyph name={glyph} color={glyphColor || ink} u={3} /> : null}
                <Text style={[s.btnText, { color: ink, fontSize: fs(small ? 13 : 15) }]}>{label}</Text>
              </View>
            )}
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}


// Caixa do ícone da conquista (com o desenho em pixels dentro).
function GlyphBox({ d, w = 60, h = 56, u = 5 }) {
  return (
    <PixelBox fill={d.bg} edge={d.color} pad={0}>
      <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
        <PixelGlyph name={d.glyph} color={d.color} u={u} />
      </View>
    </PixelBox>
  )
}

/* ------------------------------ peças visuais ------------------------------ */

// Avatar quadrado com contorno em degrau (a imagem fica dentro da moldura).
function Avatar({ name, avatarId, size = 44, bg, style }) {
  const ch = charOf(avatarId)
  const px = size < 50 ? 2 : size < 100 ? 3 : 5
  const inset = px * 2
  return (
    <View style={[{ width: size, height: size }, style]}>
      <Shape color={C.ink} px={px} />
      <Shape color={bg || tintOf(avatarId)} inset={px} px={px} />
      <View style={{ position: 'absolute', left: inset, top: inset, right: inset, bottom: inset, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {ch?.image ? (
          <Image source={ch.image} style={{ width: size - inset * 2, height: size - inset * 2 }} resizeMode="cover" accessibilityLabel={`Avatar de ${name || 'usuário'}`} />
        ) : (
          <Text style={{ fontWeight: '900', fontSize: size * 0.42, color: C.ink }}>{String(name || '?').trim().charAt(0).toUpperCase()}</Text>
        )}
      </View>
    </View>
  )
}

/** Pisca em saltos secos (0 ms de transição). Parado se "reduzir animações". */
function useBlink(reduce, wait, off, low = 0.25) {
  const v = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(wait),
        Animated.timing(v, { toValue: low, duration: 0, useNativeDriver: true }),
        Animated.delay(off),
        Animated.timing(v, { toValue: 1, duration: 0, useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [reduce, wait, off, low, v])
  return v
}

/** Quadradinho de presença: pisca em saltos secos quando online. */
function PresenceDot({ online, color, reduce, size = 10 }) {
  const blink = useBlink(reduce || !online, 700, 450, 0.3)
  const box = size * 1.8
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ width: size, height: size, backgroundColor: color, opacity: online ? blink : 1 }} />
    </View>
  )
}

/** Logo da instituição (favicon oficial) ou ícone do tipo, se não houver/falhar. */
function InstBadge({ name, size = 22 }) {
  const info = institutionInfo(name)
  const [failed, setFailed] = useState(false)
  if (!info) return null
  return (
    <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: TILE, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {info.logo && !failed ? (
        <Image source={{ uri: info.logo }} style={{ width: size * 0.7, height: size * 0.7 }} resizeMode="contain" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      ) : (
        <Ionicons name={info.icon} size={size * 0.55} color={info.color} />
      )}
    </View>
  )
}

/** Barra de resultado da conquista: caixa pixelada com brilho no topo (e estrelas quando há). */
function Bar({ fill, ink, text, stars }) {
  return (
    <PixelBox fill={fill} edge={ink} pad={0} style={{ marginTop: 10 }}>
      <View style={s.bar}>
        <View style={s.barShine} />
        {stars ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 8 }}>
            {Array.from({ length: stars }).map((_, i) => (
              <PixelGlyph key={i} name="star" color={ink} u={2} />
            ))}
          </View>
        ) : null}
        <Text style={[s.barText, DISPLAY, { color: ink }]} numberOfLines={1}>{text}</Text>
      </View>
    </PixelBox>
  )
}

/** Pulso suave dos esqueletos (parado se "reduzir animações"). */
function usePulse(reduce) {
  const a = useRef(new Animated.Value(reduce ? 0.7 : 0.45)).current
  useEffect(() => {
    if (reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(a, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [reduce, a])
  return a
}
const block = (w, h = 12, extra) => <View style={[{ width: w, height: h, borderRadius: 2, backgroundColor: C.line }, extra]} />

function OnlineSkeleton({ reduce }) {
  const a = usePulse(reduce)
  return (
    <Animated.View style={{ opacity: a, flexDirection: 'row', gap: 12 }} accessibilityLabel="Carregando quem está ativo" accessibilityLiveRegion="polite">
      {[0, 1].map((i) => (
        <PixelBox key={i} fill={C.card} edge={C.line} style={{ width: 184 }} pad={PX}>
          <View style={{ overflow: 'hidden' }}>
            <View style={{ height: 92, backgroundColor: C.line }} />
            <View style={{ alignItems: 'center', gap: 8, padding: 12 }}>
              {block('70%', 14)}
              {block('50%')}
              {block('100%', 36, { marginTop: 8 })}
            </View>
          </View>
        </PixelBox>
      ))}
    </Animated.View>
  )
}

function PostSkeleton({ reduce }) {
  const a = usePulse(reduce)
  return (
    <Animated.View style={{ opacity: a }} accessibilityLabel="Carregando conquistas" accessibilityLiveRegion="polite">
      {[0, 1].map((i) => (
        <PixelBox key={i} fill={C.card} edge={C.line} style={{ marginBottom: 14 }} pad={14}>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              {block(44, 44)}
              <View style={{ gap: 6 }}>{block(120, 14)}{block(80)}</View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {block(60, 56)}
              <View style={{ flex: 1, gap: 8 }}>{block('80%', 16)}{block('100%', 26)}</View>
            </View>
          </View>
        </PixelBox>
      ))}
    </Animated.View>
  )
}

function Notice({ icon, title, text, action, onAction, tone = 'neutral', busy }) {
  const col = tone === 'error' ? C.error : C.muted
  return (
    <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={18}>
      <View style={s.emptyBox}>
        <View style={[s.emptyIcon, tone === 'error' && { backgroundColor: C.errorSoft }]}>
          <Ionicons name={icon} size={30} color={col} />
        </View>
        {!!title && <Text style={s.emptyTitle}>{title}</Text>}
        <Text style={s.empty}>{text}</Text>
        {action ? <Btn label={action} onPress={onAction} busy={busy} style={{ marginTop: 8, paddingHorizontal: 12 }} /> : null}
      </View>
    </PixelBox>
  )
}

/* ------------------------------ ativos agora ------------------------------ */
// Cartão colecionável: faixa na cor do personagem, avatar no centro, selo de presença no canto.
const OnlineCard = memo(function OnlineCard({ p, onOpen, now }) {
  const pr = presence(p.seenMs, now)
  const info = institutionInfo(p.institution)
  const tint = tintOf(p.avatarId)
  return (
    <PressCard onPress={() => onOpen(p.uid)} style={{ width: 184 }} pad={PX} label={`Ver perfil de ${p.name}. ${pr.label}`}>
      <View style={{ overflow: 'hidden' }}>
        <View style={{ backgroundColor: tint }}>
          <View style={{ height: 92, alignItems: 'center', justifyContent: 'center' }}>
            <Avatar name={p.name} avatarId={p.avatarId} size={68} bg={C.glassSoft} />
          </View>
          <Checker tint={tint} n={23} h={8} />
          <View style={s.pill}>
            <View style={{ width: 8, height: 8, backgroundColor: pr.color }} />
            <Text style={[s.pillText, { color: C.ink }]} numberOfLines={1}>{pr.online ? 'online' : ago(p.seenMs, now)}</Text>
          </View>
        </View>

        <View style={{ alignItems: 'center', padding: 12 }}>
          <Text style={s.onName} numberOfLines={1}>{p.name}</Text>
          <Text style={s.onHandle} numberOfLines={1}>@{p.handle}</Text>
          <View style={s.onInst}>
            {info ? (
              <>
                <InstBadge name={p.institution} size={20} />
                <Text style={s.onInstText} numberOfLines={1}>{info.short}</Text>
              </>
            ) : null}
          </View>
          <View style={s.onStats}>
            <View style={s.chip}>
              <PixelGlyph name="star" color={C.orange} u={2} />
              <Text style={s.statText}>{p.stars || 0}</Text>
            </View>
            <View style={s.chip}>
              <Ionicons name="flag" size={14} color={C.success} />
              <Text style={s.statText}>{p.done || 0}/{CHAPTERS.length}</Text>
            </View>
          </View>
          <Btn label="VER PERFIL" small onPress={() => onOpen(p.uid)} style={{ alignSelf: 'stretch', marginTop: 12 }} />
        </View>
      </View>
    </PressCard>
  )
})

/* ------------------------------ conquista ------------------------------ */
// Lombada colorida à esquerda diz o tipo da conquista antes de ler qualquer texto.
const PostCard = memo(function PostCard({ p, onOpen, now }) {
  const d = describe(p)
  const info = institutionInfo(p.institution)
  return (
    <PressCard onPress={() => onOpen(p.uid)} style={{ marginBottom: 14 }} pad={PX} label={`${p.name}: ${d.title}`}>
      <View style={{ flexDirection: 'row', overflow: 'hidden' }}>
        <View style={{ width: 10, backgroundColor: d.color }} />
        <View style={{ flex: 1, minWidth: 0, padding: 12 }}>
          <View style={s.postHead}>
            <Avatar name={p.name} avatarId={p.avatarId} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.who} numberOfLines={1}>{p.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                {!!info && <InstBadge name={p.institution} size={16} />}
                <Text style={s.handle} numberOfLines={1}>{info ? `${info.short} · ` : ''}@{p.handle}</Text>
              </View>
            </View>
            <Text style={s.when}>{ago(p.createdMs, now)}</Text>
          </View>

          <View style={s.achv}>
            <GlyphBox d={d} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.achvTitle} numberOfLines={2}>{d.title}</Text>
              <Text style={s.achvSub} numberOfLines={1}>{d.sub}</Text>
              <Bar {...d.bar} />
            </View>
          </View>
        </View>
      </View>
    </PressCard>
  )
})

/* ------------------------------ perfil ------------------------------ */
function StatCard({ icon, glyph, color, v, k, sub, dim }) {
  return (
    <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={PX} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', overflow: 'hidden' }}>
        <View style={{ width: 6, backgroundColor: dim ? C.line : color }} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, padding: 10 }}>
          {glyph ? <PixelGlyph name={glyph} color={dim ? C.line : color} u={3} /> : <Ionicons name={icon} size={26} color={dim ? C.line : color} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.statCardV, DISPLAY, dim && { color: C.muted }]} numberOfLines={1}>{v}</Text>
            <Text style={s.statCardK} numberOfLines={2}>{k}</Text>
            {!!sub && <Text style={s.statCardSub} numberOfLines={1}>{sub}</Text>}
          </View>
        </View>
      </View>
    </PixelBox>
  )
}

// Ups recebidos + botão para dar up (só em perfil de outra pessoa).
function UpBar({ count, mine, busy, canUp, onToggle }) {
  const t = useTheme()
  return (
    <View style={s.upRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.upCount, DISPLAY]}>{count == null ? '—' : count}</Text>
        <Text style={s.upLabel}>{count === 1 ? 'up recebido' : 'ups recebidos'}</Text>
      </View>
      {canUp ? (
        <Btn
          label="UP"
          a11y={mine ? 'Tirar meu up' : 'Dar up'}
          glyph={mine ? '' : 'up'}
          onPress={onToggle}
          busy={busy}
          color={mine ? C.yellow : C.primary}
          dark={mine ? C.orangeDark : C.primaryDark}
          ink={mine ? C.code : C.onPrimary}
          glyphColor={mine ? C.code : t.c.onPrimary}
        />
      ) : null}
    </View>
  )
}

function ProfileModal({ uid, posts, onClose, reduce }) {
  const insets = useSafeAreaInsets()
  const { profile, loading } = usePublicProfile(uid) // direto do Firebase
  const ups = useUps(uid)
  const now = useNow()
  const mine = posts.filter((p) => p.uid === uid).slice(0, 6)
  const pr = profile ? presence(profile.seenMs, now) : null
  const inst = institutionInfo(profile?.institution)
  const v1 = !!profile?.vale1Score
  const v2 = !!profile?.vale2Score
  const tint = tintOf(profile?.avatarId)
  return (
    <Modal visible={!!uid} animationType={reduce ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <View style={s.modal}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
          <View>
            <View style={{ height: 250 + insets.top, backgroundColor: tint, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 }}>
              {profile ? <Avatar name={profile.name} avatarId={profile.avatarId} size={144} bg={C.glassSoft} /> : null}
            </View>
            <Checker tint={tint} n={24} h={8} />
          </View>

          {loading ? (
            <ActivityIndicator style={{ marginTop: 48 }} color={C.violet} />
          ) : !profile ? (
            <View style={{ padding: 20 }}>
              <Notice icon="eye-off-outline" title="Perfil indisponível" text="Este perfil não está mais visível." />
            </View>
          ) : (
            <View>
              <View style={[s.pHead, { paddingTop: 24, paddingBottom: 16, paddingHorizontal: 20, alignItems: 'flex-start' }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[s.pName, DISPLAY]} numberOfLines={2}>{profile.name}</Text>
                  <Text style={s.pHandle} numberOfLines={1}>@{profile.handle}</Text>
                  <View style={s.pPres}>
                    <PresenceDot online={pr.online} color={pr.color} reduce={reduce} size={9} />
                    <Text style={[s.presLabel, { color: pr.ink, marginTop: 0, marginBottom: 0, fontSize: 14 }]}>{pr.label}</Text>
                  </View>
                </View>
                {!!inst && <InstBadge name={profile.institution} size={44} />}
              </View>

              {!!inst && (
                <View style={s.instRow}>
                  <Text style={s.instName} numberOfLines={2}>{inst.full}</Text>
                  <Text style={s.instMeta}>{[STAGE[profile.stage], inst.label, inst.place].filter(Boolean).join(' · ')}</Text>
                </View>
              )}

              <UpBar
                {...ups}
                onToggle={() =>
                  ups.toggle().then(
                    () => sfx?.deploy?.(),
                    () => Alert.alert('Não foi possível', 'Seu up não foi enviado. Confira a conexão e tente de novo.')
                  )
                }
              />

              <View style={s.divider} />

              <View style={s.section}>
                <View style={s.sectionHead}>
                  <View style={s.sq} />
                  <Text style={[s.h2, DISPLAY]}>Resumo</Text>
                </View>

                <View style={s.gridRow}>
                  <StatCard glyph="star" color={C.yellow} v={profile.stars || 0} k="estrelas" />
                  <StatCard icon="flag" color={C.success} v={`${profile.done || 0}/${CHAPTERS.length}`} k="fases concluídas" />
                </View>
                <View style={s.gridRow}>
                  <StatCard icon="alarm" color={C.violet} dim={!v1} v={v1 ? profile.vale1Score : '—'} k="Plantão noturno" sub={v1 ? `acertos · ${fmtTime(profile.vale1TimeMs)}` : 'não jogou'} />
                  <StatCard icon="cloud-offline" color={C.blue} dim={!v2} v={v2 ? profile.vale2Score : '—'} k="Código sem rede" sub={v2 ? `acertos · ${fmtTime(profile.vale2TimeMs)}` : 'não jogou'} />
                </View>
                <View style={s.gridRow}>
                  <StatCard icon="checkmark-done" color={C.success} v={(profile.vale1Score || 0) + (profile.vale2Score || 0)} k="acertos no total" />
                  <StatCard glyph="bolt" color={C.yellow} v={profile.xp ?? '—'} k="XP (desempate)" />
                </View>
              </View>

              {mine.length > 0 && (
                <View style={s.section}>
                  <View style={s.sectionHead}>
                    <View style={s.sq} />
                    <Text style={[s.h2, DISPLAY]}>Conquistas recentes</Text>
                  </View>
                  {mine.map((p) => {
                    const d = describe(p)
                    return (
                      <PixelBox key={p.id} fill={C.card} edge={C.line} shadow={C.line} pad={PX}>
                        <View style={{ flexDirection: 'row', overflow: 'hidden' }}>
                          <View style={{ width: 6, backgroundColor: d.color }} />
                          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}>
                            <GlyphBox d={d} w={44} h={40} u={3} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={s.miniTitle} numberOfLines={1}>{d.title}</Text>
                              <Text style={s.miniSub} numberOfLines={1}>{d.bar.text}</Text>
                            </View>
                            <Text style={s.when}>{ago(p.createdMs, now)}</Text>
                          </View>
                        </View>
                      </PixelBox>
                    )
                  })}
                </View>
              )}
            </View>
          )}
        </ScrollView>

        <Pressable onPress={onClose} style={[s.close, { top: insets.top + 10 }]} accessibilityRole="button" accessibilityLabel="Fechar perfil">
          {({ pressed }) => (
            <PixelBox fill={C.card} edge={C.ink} shadow={C.ink} pad={0} pressed={pressed}>
              <View style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={24} color={C.ink} />
              </View>
            </PixelBox>
          )}
        </Pressable>
      </View>
    </Modal>
  )
}

/* ------------------------------ tela ------------------------------ */
export default function FeedView() {
  const insets = useSafeAreaInsets()
  const t = useTheme()
  const account = useStore((st) => st.account)
  const { posts, active: activeRaw, loading, loadingMore, hasMore, error, reload, loadMore } = useFeed()
  const now = useNow()
  // Ativos das últimas ACTIVE_HOURS h, os mais recentes primeiro (online agora vêm na frente).
  const active = useMemo(
    () => (activeRaw || []).filter((p) => now - p.seenMs < ACTIVE_HOURS * 3600000).sort((a, b) => b.seenMs - a.seenMs),
    [activeRaw, now]
  )
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // 14 anos ou mais pode ter perfil visível (menos de 14 e contas antigas under12/12to17 ficam sempre privadas)
  const adult = ['14to17', '18plus'].includes(account?.ageBand)
  const visible = canPublish(account)
  const firstLoad = loading && posts.length === 0 && active.length === 0
  const stale = !!error && (posts.length > 0 || active.length > 0)

  const openProfile = useCallback((uid) => {
    sfx?.tap?.()
    invalidateProfileCache(uid)
    setOpen(uid)
  }, [])
  const closeProfile = useCallback(() => setOpen(null), [])

  // sobe o que você acabou de jogar para o Firebase e só então relê (tudo aqui vem do servidor)
  useEffect(() => {
    flushCloudSync().catch(() => {}).finally(() => reload())
  }, [reload])

  async function refresh() {
    setRefreshing(true)
    try {
      await reload()
    } finally {
      setRefreshing(false)
    }
  }
  function askPublic() {
    Alert.alert(
      'Tornar seu perfil visível?',
      'Seu nome, @, instituição, estrelas e conquistas ficam visíveis para outros jogadores. Você pode voltar ao modo privado quando quiser e suas postagens são apagadas.',
      [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Tornar visível', onPress: makePublic },
      ]
    )
  }
  async function makePublic() {
    setBusy(true)
    try {
      await setProfilePublic(true)
      sfx?.deploy?.()
      reload()
    } catch {
      Alert.alert('Não foi possível', 'Seu perfil continua privado. Confira a conexão e tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  const header = (
    <View>
      {!visible && (
        <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={16} style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={s.bannerIcon}>
              <Ionicons name={adult ? 'eye-off-outline' : 'shield-checkmark-outline'} size={26} color={C.violetDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.bannerTitle}>{adult ? 'Seu perfil está oculto' : 'Perfis de menores de 14 anos são privados'}</Text>
              <Text style={s.bannerSub}>
                {adult
                  ? 'Você vê o feed, mas suas conquistas não são postadas. Ao ficar visível, aparecem seu nome, @, instituição e conquistas.'
                  : 'Você pode ver o feed, mas seu perfil e suas conquistas não aparecem para outras pessoas.'}
              </Text>
              {adult && <Btn label="TORNAR PERFIL VISÍVEL" onPress={askPublic} busy={busy} color={C.primary} dark={C.primaryDark} ink={C.onPrimary} small style={{ alignSelf: 'flex-start', marginTop: 12 }} />}
            </View>
          </View>
        </PixelBox>
      )}

      {stale && (
        <Pressable onPress={refresh} style={s.stale} accessibilityRole="button" accessibilityLabel="Sem conexão. Toque para tentar atualizar">
          <Ionicons name="cloud-offline-outline" size={18} color={C.orangeDark} />
          <Text style={s.staleText}>Sem conexão. Mostrando o último feed carregado.</Text>
          <Text style={s.staleAction}>ATUALIZAR</Text>
        </Pressable>
      )}

      <View style={s.sectionHead}>
        <View style={s.sq} />
        <Text style={[s.h2, DISPLAY, { flex: 1 }]} accessibilityRole="header">Ativos agora</Text>
        <Text style={s.hint}>últimas {ACTIVE_HOURS} h</Text>
      </View>
      {firstLoad ? (
        <OnlineSkeleton reduce={t.reduce} />
      ) : active.length === 0 ? (
        <Notice icon="moon-outline" title="Tudo quieto por aqui" text={`Ninguém ativo nas últimas ${ACTIVE_HOURS} horas. Chame a turma!`} />
      ) : (
        <FlatList
          horizontal
          data={active}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <OnlineCard p={item} now={now} onOpen={openProfile} />}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingVertical: 4, paddingRight: 8 }}
          decelerationRate="fast"
          snapToInterval={196}
          initialNumToRender={3}
          windowSize={5}
        />
      )}

      <View style={[s.sectionHead, { marginTop: 28 }]}>
        <View style={s.sq} />
        <Text style={[s.h2, DISPLAY]} accessibilityRole="header">Conquistas</Text>
      </View>
    </View>
  )

  const empty = firstLoad ? (
    <PostSkeleton reduce={t.reduce} />
  ) : error ? (
    <Notice tone="error" icon="cloud-offline-outline" title="Não deu para carregar" text="Confira sua conexão e tente de novo." action="TENTAR DE NOVO" onAction={refresh} busy={refreshing} />
  ) : (
    <Notice icon="sparkles-outline" title="Nenhuma conquista ainda" text="Ganhe 3 estrelas ou bata um recorde de tempo e a conquista aparece aqui sozinha." />
  )

  const footer = loadingMore ? (
    <ActivityIndicator style={{ marginVertical: 16 }} color={C.violet} />
  ) : posts.length > 0 && !hasMore ? (
    <Text style={s.end}>Você chegou ao fim das conquistas recentes.</Text>
  ) : null

  return (
    <>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PostCard p={item} now={now} onOpen={openProfile} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        initialNumToRender={6}
        windowSize={7}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.violet} colors={[C.violet]} />}
      />
      <ProfileModal uid={open} posts={posts} reduce={t.reduce} onClose={closeProfile} />
    </>
  )
}

const s = StyleSheet.create({
  h2: { color: C.ink, fontWeight: '900', fontSize: 24 },
  hint: { color: C.muted, fontWeight: '800', fontSize: 13 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, marginTop: 4 },
  sq: { width: 10, height: 10, backgroundColor: C.violet }, // quadradinho antes de cada título
  btnText: { fontWeight: '900', letterSpacing: 0.8 },

  /* ups */
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginTop: 4 },
  upCount: { color: C.ink, fontWeight: '900', fontSize: 28 },
  upLabel: { color: C.muted, fontWeight: '700', fontSize: 13 },

  bannerIcon: { width: 52, height: 52, borderRadius: 4, backgroundColor: C.violetSoft, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { color: C.ink, fontWeight: '900', fontSize: 17 },
  bannerSub: { color: C.muted, fontWeight: '600', fontSize: 14, lineHeight: 20, marginTop: 4 },

  stale: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.orangeSoft, borderRadius: 4, borderWidth: 2, borderColor: C.orangeDark, paddingHorizontal: 12, minHeight: 46, marginBottom: 16 },
  staleText: { flex: 1, color: C.orangeDark, fontWeight: '700', fontSize: 13 },
  staleAction: { color: C.orangeDark, fontWeight: '900', fontSize: 12, letterSpacing: 0.6 },
  end: { color: C.muted, fontWeight: '700', fontSize: 13, textAlign: 'center', marginVertical: 18 },

  /* ativos */
  pill: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 6, height: 22, maxWidth: 110 },
  pillText: { fontWeight: '900', fontSize: 11 },
  onName: { color: C.ink, fontWeight: '900', fontSize: 17, maxWidth: '100%' },
  onHandle: { color: C.muted, fontWeight: '700', fontSize: 13, marginTop: 1, maxWidth: '100%' },
  onInst: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, marginTop: 8, maxWidth: '100%' },
  onInstText: { color: C.inkSoft, fontWeight: '700', fontSize: 12, flexShrink: 1 },
  onStats: { flexDirection: 'row', gap: 8, marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.bgDeep, borderRadius: 3, paddingHorizontal: 8, height: 26 },
  statText: { color: C.ink, fontWeight: '900', fontSize: 14 },
  presLabel: { fontWeight: '800', fontSize: 13, marginTop: 8, marginBottom: 12 },

  /* conquista */
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  who: { color: C.ink, fontWeight: '900', fontSize: 16 },
  handle: { color: C.muted, fontWeight: '700', fontSize: 13, flexShrink: 1 },
  when: { color: C.muted, fontWeight: '700', fontSize: 12 },
  achv: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  achvTitle: { color: C.ink, fontWeight: '900', fontSize: 17, lineHeight: 22 },
  achvSub: { color: C.muted, fontWeight: '600', fontSize: 13, marginTop: 1 },
  bar: { height: 26, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  barShine: { position: 'absolute', top: 0, left: PX, right: PX, height: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  barText: { fontWeight: '900', fontSize: 14 },

  /* vazio / erro */
  empty: { color: C.muted, fontWeight: '600', fontSize: 15, textAlign: 'center', lineHeight: 22 },
  emptyBox: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  emptyIcon: { width: 60, height: 60, borderRadius: 4, backgroundColor: C.bgDeep, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: C.ink, fontWeight: '900', fontSize: 18 },

  /* perfil */
  modal: { flex: 1, backgroundColor: C.card },
  close: { position: 'absolute', right: 14 },
  pHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingTop: 24 },
  pName: { color: C.ink, fontWeight: '900', fontSize: 32 },
  pHandle: { color: C.muted, fontWeight: '700', fontSize: 18, marginTop: 2 },
  pPres: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6, marginLeft: -6 },
  instRow: { paddingHorizontal: 20, marginTop: 10 },
  instName: { color: C.inkSoft, fontWeight: '800', fontSize: 15 },
  instMeta: { color: C.muted, fontWeight: '600', fontSize: 14, marginTop: 2 },
  divider: { height: 4, backgroundColor: C.line, marginTop: 22 },
  section: { paddingHorizontal: 20, marginTop: 24, gap: 12 },
  gridRow: { flexDirection: 'row', gap: 12 },
  statCardV: { color: C.ink, fontWeight: '900', fontSize: 22 },
  statCardK: { color: C.muted, fontWeight: '700', fontSize: 14, lineHeight: 18 },
  statCardSub: { color: C.muted, fontWeight: '600', fontSize: 12, marginTop: 1 },
  miniTitle: { color: C.ink, fontWeight: '900', fontSize: 15 },
  miniSub: { color: C.muted, fontWeight: '700', fontSize: 13, marginTop: 1 },
})