
const hexToRgb = (hex) => {
  const h = String(hex).replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}

const channel = (v) => {
  const c = v / 255
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(channel)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a, b) {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}


export function readableOn(fg, bg, min = 4.5) {
  if (!fg || !bg || contrastRatio(fg, bg) >= min) return fg
  const [r, g, b] = hexToRgb(fg)
  for (let step = 1; step <= 20; step++) {
    const k = 1 - step * 0.05
    const hex = '#' + [r, g, b].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('')
    if (contrastRatio(hex, bg) >= min) return hex
  }
  return '#000000'
}
