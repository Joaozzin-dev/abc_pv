/**
 * lib/pixel.js — peças da identidade pixel art do app (usadas por Feed e Perfil).
 * Só usa tokens C.*, então funciona nos temas claro, escuro e alto contraste.
 */
import { ActivityIndicator, StyleSheet } from 'react-native'
import { View, Text, Pressable } from './themedRN'
import { C } from './colors'

export const PX = 4 // tamanho de "1 pixel" da interface

// Retângulo com cantos "mordidos" (degrau de 1 pixel), feito com duas Views em cruz.
export function Shape({ color, inset = 0, top = 0, px = PX }) {
  const a = { position: 'absolute', backgroundColor: color }
  return (
    <>
      <View style={[a, { left: inset, right: inset, top: top + px + inset, bottom: -top + px + inset }]} />
      <View style={[a, { left: px + inset, right: px + inset, top: top + inset, bottom: -top + inset }]} />
    </>
  )
}

// Caixa pixelada: sombra dura embaixo + borda + preenchimento. Afunda quando `pressed`.
export function PixelBox({ fill, edge, shadow, style, pad = PX * 2, children, pressed }) {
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
export function PressCard({ onPress, label, style, children, fill = C.card, edge = C.line, shadow = C.line, pad = 14 }) {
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
export const GLYPHS = {
  star: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
  bolt: ['....XX.', '...XX..', '..XX...', '.XXXXX.', '...XX..', '..XX...', '.XX....'],
  trophy: ['XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...', '..XXX..', '.XXXXX.'],
  up: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '..XXX..', '..XXX..', '..XXX..'],
}
export function PixelGlyph({ name, color, u = 5 }) {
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

// Moldura quadrada com contorno em degrau (avatares, personagens).
export function PixelFrame({ size, bg, edge = C.ink, px = 3, children, style }) {
  const inset = px * 2
  return (
    <View style={[{ width: size, height: size }, style]}>
      <Shape color={edge} px={px} />
      <Shape color={bg} inset={px} px={px} />
      <View style={{ position: 'absolute', left: inset, top: inset, right: inset, bottom: inset, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  )
}

// Faixa quadriculada (o "chão" de banners, cartões e painéis).
export function Checker({ tint, n = 24, h = 8 }) {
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

// Barra de progresso em bloco (sem cantos arredondados).
export function PixelBar({ pct = 0, color = C.primary, h = 12 }) {
  return (
    <View
      style={{ height: h, backgroundColor: C.bgDeep, borderWidth: 2, borderColor: C.line }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ width: `${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%`, height: '100%', backgroundColor: color }} />
    </View>
  )
}

/** Botão pixelado: afunda ao tocar. `fs` e `touch` vêm do tema (tamanho do texto e área de toque). */
export function Btn({ label, onPress, color = C.blue, dark = C.blueDark, ink = C.white, busy, small, glyph, glyphColor, a11y, fs = (n) => n, touch = 40, style }) {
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

const s = StyleSheet.create({
  btnText: { fontWeight: '900', letterSpacing: 0.8 },
})