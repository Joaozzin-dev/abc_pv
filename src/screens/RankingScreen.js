/**
 * Ranking — Liga do Plantão.
 * Ordem: MAIOR NÚMERO DE ACERTOS na Speed Run (Vale do Silêncio). O XP só desempata.
 * Jogadores reais, vindos dos perfis públicos (adultos com perfil visível).
 * Só entra quem tem acertos na Speed Run (score > 0). Você só aparece se já tiver jogado.
 *
 *   Liga   = acertos do Plantão + Sem rede somados
 *   Plantão / Sem rede = melhor partida de cada jogo
 *
 * Visual: mesma pixel art do menu e do Perfil (lib/pixel.js): caixas com sombra dura,
 * quadrados no lugar de círculos, tokens C.* e useTheme() (claro, escuro, alto contraste,
 * tamanho do texto e áreas de toque maiores valem aqui também).
 */
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Image, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { View, Text, ScrollView, Pressable, Ionicons } from '../lib/themedRN'
import { C } from '../lib/colors'
import { useStore } from '../store/useStore'
import { sfx } from '../lib/sounds'
import { playRankingOpen } from '../lib/feedback'
import { CARGOS, cargoFor, levelInfo, totalXp } from '../lib/xp'
import { canPublish, rankPlayers, useLeaderboard, republishAll } from '../lib/social'
import { flushCloudSync } from '../lib/cloud'
import { PX, PixelBox, PixelFrame, PixelBar, Checker } from '../lib/pixel'
import FeedView from './FeedView'
import { CHARACTERS, useTheme } from './ProfileScreen'

const MEDAL = { 1: C.yellow, 2: C.medalSilver, 3: C.medalBronze }
const charOf = (id) => CHARACTERS?.find?.((c) => String(c.id) === String(id)) || CHARACTERS?.[0]

function fmtTime(ms) {
  if (ms == null) return '—'
  const s = ms / 1000
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

/* ------------------------- tema + estilos em cache ------------------------- */
const cache = new WeakMap()
function useS() {
  const t = useTheme()
  let s = cache.get(t)
  if (!s) {
    s = makeStyles(t)
    cache.set(t, s)
  }
  return [t, s]
}

/* ------------------------------ PEÇAS ------------------------------- */
function SectionTitle({ children, style }) {
  const [, s] = useS()
  return (
    <View style={[s.sectionHead, style]}>
      <View style={s.sq} />
      <Text style={s.h2} accessibilityRole="header">{children}</Text>
    </View>
  )
}

function Medal({ cargo, state }) {
  // state: earned | current | locked
  const [t, s] = useS()
  const big = state === 'current'
  const size = big ? 78 : 54
  const locked = state === 'locked'
  return (
    <View style={s.medalWrap} accessible accessibilityLabel={`${cargo.name}${big ? ', cargo atual' : locked ? ', bloqueado' : ', conquistado'}`}>
      <View style={{ opacity: state === 'earned' ? 0.85 : 1 }}>
        <PixelFrame size={size} px={big ? 4 : 3} bg={locked ? C.lockFace : cargo.color} edge={big ? C.ink : locked ? C.line : C.ink}>
          <Ionicons name={locked ? 'lock-closed' : cargo.icon} size={t.fs(big ? 32 : 22)} color={locked ? C.lockIcon : C.white} />
        </PixelFrame>
      </View>
      <Text numberOfLines={1} style={[s.medalName, big && s.medalNameBig, locked && { color: C.muted }]}>
        {cargo.name}
      </Text>
    </View>
  )
}

function PosBadge({ pos }) {
  const [, s] = useS()
  const col = MEDAL[pos]
  if (!col) return <Text style={s.pos}>{pos}</Text>
  return (
    <View style={[s.posMedal, { backgroundColor: col }]}>
      <Text style={s.posMedalText}>{pos}</Text>
    </View>
  )
}

function RowAvatar({ avatarId, size = 48 }) {
  const ch = charOf(avatarId)
  const inner = size - 8
  return (
    <PixelFrame size={size} px={2} bg={ch?.bg || C.violetSoft}>
      {ch?.image ? (
        <Image source={ch.image} style={{ width: inner, height: inner }} resizeMode="cover" accessibilityLabel={`Avatar ${ch.label}`} />
      ) : null}
    </PixelFrame>
  )
}

function PlayerRow({ r, pos, game }) {
  const [, s] = useS()
  const sub = game ? `${fmtTime(Number.isFinite(r.timeMs) ? r.timeMs : null)} · ${r.xp} XP` : `${r.xp} XP`
  return (
    <PixelBox
      fill={r.me ? C.violetSoft : C.card}
      edge={r.me ? C.violet : C.line}
      shadow={r.me ? C.violet : C.line}
      pad={10}
      style={{ marginBottom: 8 }}
    >
      <View style={s.row} accessible accessibilityLabel={`${pos}º lugar, ${r.me ? 'você' : r.name}, ${r.score} acertos, ${r.xp} XP`}>
        <PosBadge pos={pos} />
        <RowAvatar avatarId={r.avatarId} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={[s.name, r.me && { color: C.violet }]}>
            {r.me ? `${r.name} (você)` : r.name}
          </Text>
          <Text numberOfLines={1} style={s.sub}>{sub}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.score, r.me && { color: C.violet }]}>{r.score}</Text>
          <Text style={s.scoreL}>acertos</Text>
        </View>
      </View>
    </PixelBox>
  )
}

function Notice({ icon = 'flash', children, onPress, style }) {
  const [t, s] = useS()
  const body = (
    <PixelBox fill={C.orangeSoft} edge={C.orange} shadow={C.orange} pad={10} style={style}>
      <View style={s.notice}>
        <Ionicons name={icon} size={t.fs(18)} color={C.orangeDark} />
        <Text style={s.noticeText}>{children}</Text>
      </View>
    </PixelBox>
  )
  if (!onPress) return body
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: t.touch }}>
      {body}
    </Pressable>
  )
}

/** Lista do ranking com carregando / erro / vazio. */
function Board({ rows, loading, error, reload, game, private: isPrivate }) {
  const [t, s] = useS()
  const myIdx = rows.findIndex((r) => r.me)
  const me = myIdx >= 0 ? rows[myIdx] : null
  const above = myIdx > 0 ? rows[myIdx - 1] : null
  let chase
  if (!me) chase = { icon: 'play', text: 'Jogue a Speed Run para entrar no ranking.' }
  else if (!above) chase = { icon: 'trophy', text: 'Você lidera o ranking. Segure o topo!' }
  else if (above.score === me.score)
    chase = { icon: 'flash', text: `Empatado com ${above.name} em ${me.score} acertos. O XP desempata: faça mais XP na Speed Run.` }
  else chase = { icon: 'flash', text: `Faltam ${above.score - me.score} ${above.score - me.score === 1 ? 'acerto' : 'acertos'} para alcançar ${above.name}.` }

  return (
    <View>
      <Notice icon={chase.icon} style={{ marginTop: 14, marginBottom: 6 }}>{chase.text}</Notice>

      {error && rows.length > 0 ? (
        <Notice icon="cloud-offline-outline" onPress={reload} style={{ marginBottom: 6 }}>Sem conexão. Toque para atualizar.</Notice>
      ) : null}
      {loading && rows.length === 0 ? <ActivityIndicator style={{ marginVertical: 20 }} color={C.violet} /> : null}
      {error && !loading && rows.length === 0 ? (
        <Notice icon="cloud-offline-outline" onPress={reload} style={{ marginBottom: 6 }}>
          Não deu para carregar os outros jogadores. Toque para tentar de novo.
        </Notice>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="trophy-outline" size={t.fs(40)} color={C.muted} />
          <Text style={s.emptyTitle}>Ranking ainda vazio</Text>
          <Text style={s.emptySub}>
            Complete a Loja do Tonho, jogue a Speed Run e deixe o perfil visível para aparecer aqui.
          </Text>
        </View>
      ) : null}

      <View style={{ marginTop: 6 }}>
        {rows.map((r, i) => (
          <PlayerRow key={r.uid || r.id} r={r} pos={i + 1} game={game} />
        ))}
      </View>
      <Text style={s.note}>
        {isPrivate
          ? 'Seu perfil está privado: só você vê sua posição aqui. Ao deixá-lo visível (aba Feed), os outros também veem você.'
          : 'Ordem por acertos. Em caso de empate, vale o maior XP. Só entra quem já jogou a Speed Run.'}
      </Text>
    </View>
  )
}

function Stat({ icon, label, value }) {
  const [t, s] = useS()
  return (
    <PixelBox fill={C.violetSoft} edge={C.violet} shadow={C.violet} pad={8} style={{ flex: 1 }}>
      <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}`}>
        <Ionicons name={icon} size={t.fs(18)} color={C.violet} />
        <Text style={s.statValue}>{value}</Text>
        <Text style={s.statLabel}>{label}</Text>
      </View>
    </PixelBox>
  )
}

/* ------------------------------ TELA -------------------------------- */
export default function RankingScreen() {
  const insets = useSafeAreaInsets()
  const [t, s] = useS()
  const [tab, setTab] = useState('liga')
  const account = useStore((st) => st.account)
  const { players, mine: cloud, loading, error, reload } = useLeaderboard(account?.uid)

  // sobe progresso privado, republica o cartão público e só então lê o ranking
  useEffect(() => {
    flushCloudSync()
      .catch(() => {})
      .then(() => republishAll().catch(() => {}))
      .finally(() => reload())
  }, [reload])

  // Som + vibração ao abrir a aba do ranking.
  useEffect(() => {
    playRankingOpen()
  }, [])

  const ready = !!cloud
  const progress = cloud?.progress || {}
  const xp = totalXp(progress)
  const cargo = cargoFor(xp)
  const lv = levelInfo(xp)

  const me = useMemo(
    () => (cloud ? { uid: account?.uid || 'me', name: account?.name || cloud.name || 'Você', handle: account?.handle, avatarId: cloud.avatarId, ...cloud.stats } : null),
    [cloud, account?.uid, account?.name, account?.handle]
  )
  const mode = tab === 'liga' ? 'liga' : tab
  const rows = useMemo(() => (tab === 'feed' ? [] : rankPlayers(players, me, mode)), [players, me, mode, tab])

  // janela de 4 medalhas em volta do cargo atual
  const first = Math.max(0, Math.min(cargo.index - 1, CARGOS.length - 4))
  const medals = CARGOS.slice(first, first + 4)

  const isFeed = tab === 'feed'
  const isLeague = tab === 'liga'
  const valeKey = tab === 'vale2' ? 'vale2' : 'vale1'
  const mine = progress[valeKey]

  const TABS = [
    { id: 'liga', label: 'Liga', icon: 'trophy' },
    { id: 'feed', label: 'Feed', icon: 'people' },
  ]

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Text style={s.eyebrow}>{isFeed ? 'COMUNIDADE' : 'RANKING POR ACERTOS'}</Text>
        <Text style={s.title} accessibilityRole="header">
          {isFeed ? 'Feed da equipe' : isLeague ? 'Liga do Plantão' : tab === 'vale1' ? 'Plantão' : 'Sem rede'}
        </Text>
      </View>

      <View accessibilityRole="tablist" style={s.tabs}>
        {TABS.map((tb) => {
          const on = tab === tb.id
          return (
            <Pressable
              key={tb.id}
              onPress={() => {
                sfx?.tap?.()
                setTab(tb.id)
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tb.label}
              style={{ flex: 1 }}
            >
              {({ pressed }) => (
                <PixelBox fill={on ? C.primary : C.card} edge={on ? C.primaryDark : C.line} shadow={on ? C.primaryDark : C.line} pad={PX} pressed={pressed}>
                  <View style={{ minHeight: t.touch - 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 }}>
                    <Ionicons name={tb.icon} size={t.fs(16)} color={on ? C.onPrimary : C.muted} />
                    <Text style={[s.tabText, on && { color: C.onPrimary }]}>{tb.label}</Text>
                  </View>
                </PixelBox>
              )}
            </Pressable>
          )
        })}
      </View>
      <Checker tint={C.primary} n={26} h={8} />

      {isFeed ? (
        <FeedView />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
          {/* cargo + nível */}
          {!ready ? (
            <View style={{ paddingVertical: 28 }}>
              {error ? (
                <Notice icon="cloud-offline-outline" onPress={reload}>Não deu para carregar seus dados. Toque para tentar de novo.</Notice>
              ) : (
                <ActivityIndicator color={C.violet} />
              )}
            </View>
          ) : null}
          {ready ? (
            <>
              <View style={s.medalsReal}>
                {medals.map((c) => {
                  const i = CARGOS.findIndex((x) => x.id === c.id)
                  const state = i < cargo.index ? 'earned' : i === cargo.index ? 'current' : 'locked'
                  return <Medal key={c.id} cargo={c} state={state} />
                })}
              </View>

              <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <Text style={s.levelTitle}>Nível {lv.level}</Text>
                  <Text style={s.levelXp}>{xp} XP</Text>
                </View>
                <View style={{ marginTop: 10 }}>
                  <PixelBar pct={lv.pct} color={C.violet} />
                </View>
                <Text style={s.levelHint}>
                  {cargo.next
                    ? `Faltam ${cargo.toNext} XP para virar ${cargo.next.name}. XP só se ganha na Speed Run.`
                    : 'Você chegou ao cargo máximo!'}
                </Text>
              </PixelBox>
            </>
          ) : null}

          {isLeague ? (
            <Board rows={rows} loading={loading} error={error} reload={reload} private={!canPublish(account)} />
          ) : mine && mine.bestScore != null ? (
            <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={18} style={{ marginTop: 14 }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={s.recordEyebrow}>MELHOR PARTIDA</Text>
                <Text style={s.recordBig}>{mine.bestScore}</Text>
                <Text style={s.recordSub}>acertos em 1:30 · {fmtTime(mine.bestTimeMs)}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                <Stat icon="flame" label="melhor combo" value={`x${mine.bestCombo || 0}`} />
                <Stat icon="flash" label="XP aqui" value={mine.xp || 0} />
                <Stat icon="repeat" label="partidas" value={mine.runs || 1} />
              </View>
            </PixelBox>
          ) : (
            <View style={s.empty}>
              <Ionicons name="trophy-outline" size={t.fs(40)} color={C.muted} />
              <Text style={s.emptyTitle}>Nenhum recorde ainda</Text>
              <Text style={s.emptySub}>
                Complete a Loja do Tonho e jogue a Speed Run do Vale do Silêncio para aparecer aqui.
              </Text>
            </View>
          )}

          {!isLeague ? (
            <View style={{ marginTop: 22 }}>
              <SectionTitle>Ranking do {tab === 'vale1' ? 'Plantão' : 'Sem rede'}</SectionTitle>
              <Board rows={rows} loading={loading} error={error} reload={reload} game private={!canPublish(account)} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}

function makeStyles(t) {
  // themedRN.Text aplica a escala uma única vez.
  const f = (n) => n
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 10 },
    eyebrow: { color: C.orange, fontWeight: '900', fontSize: f(11), letterSpacing: 1 },
    title: { color: C.ink, fontWeight: '900', fontSize: f(26), marginTop: 4 },
    tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
    tabText: { color: C.inkSoft, fontWeight: '800', fontSize: f(13) },

    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
    sq: { width: 10, height: 10, backgroundColor: C.violet },
    h2: { color: C.ink, fontWeight: '900', fontSize: f(22), flex: 1 },

    medalsReal: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'center', gap: 2, marginTop: 6 },
    medalWrap: { alignItems: 'center', width: 82 },
    medalName: { marginTop: 6, fontWeight: '900', fontSize: f(10), color: C.ink },
    medalNameBig: { fontSize: f(12) },

    levelTitle: { color: C.ink, fontWeight: '900', fontSize: f(18) },
    levelXp: { color: C.violet, fontWeight: '900', fontSize: f(14) },
    levelHint: { color: C.muted, fontWeight: '700', fontSize: f(12), lineHeight: f(17), marginTop: 10 },

    notice: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    noticeText: { flex: 1, color: C.ink, fontWeight: '800', fontSize: f(13), lineHeight: f(18) },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    pos: { width: 30, fontWeight: '900', fontSize: f(16), textAlign: 'center', color: C.muted },
    posMedal: { width: 30, height: 30, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
    posMedalText: { color: C.codeEdge, fontWeight: '900', fontSize: f(14) },
    name: { color: C.ink, fontWeight: '800', fontSize: f(15) },
    sub: { color: C.muted, fontWeight: '700', fontSize: f(12), marginTop: 1 },
    score: { color: C.ink, fontWeight: '900', fontSize: f(20) },
    scoreL: { color: C.muted, fontWeight: '700', fontSize: f(11) },
    note: { color: C.muted, fontWeight: '600', fontSize: f(12), textAlign: 'center', marginTop: 10, lineHeight: f(17) },

    recordEyebrow: { color: C.orange, fontWeight: '900', fontSize: f(11), letterSpacing: 1 },
    recordBig: { color: C.ink, fontWeight: '900', fontSize: f(64), marginTop: 4 },
    recordSub: { color: C.inkSoft, fontWeight: '700', fontSize: f(14) },
    stat: { alignItems: 'center', gap: 2 },
    statValue: { color: C.ink, fontWeight: '900', fontSize: f(16) },
    statLabel: { color: C.muted, fontWeight: '700', fontSize: f(11), textAlign: 'center' },

    empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
    emptyTitle: { color: C.ink, fontWeight: '900', fontSize: f(18), marginTop: 12 },
    emptySub: { color: C.muted, fontWeight: '600', fontSize: f(14), textAlign: 'center', marginTop: 6, lineHeight: f(20) },
  })
}