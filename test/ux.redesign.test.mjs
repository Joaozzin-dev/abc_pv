
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (f) => readFileSync(join(ROOT, f), 'utf8')

describe('personagens decorativos removidos', () => {
  test('Jornada não usa o mascote', () => {
    for (const f of ['src/screens/JourneyScreen.js']) {
      assert.doesNotMatch(read(f), /duo\.png/, f)
    }
  })

  test('Jornada não tem céu decorativo nem Duo flutuante', () => {
    const src = read('src/screens/JourneyScreen.js')
    assert.doesNotMatch(src, /Starfield|JumpingDuo|DuoBubble|showDuo|DUO_SAYS/)
  })

  test('aula mostra a orientação como texto, sem rosto pixelado nem reação animada', () => {
    const src = read('src/fase1/components/CharacterStage.js')
    assert.doesNotMatch(src, /Animated|PixelFrame|CHARACTER_ART|expressionFor|getCharacter/)
    assert.doesNotMatch(src, /Ouvir|onSpeak/)
  })
})

describe('nada piscando', () => {
  test('badge de revisão da Jornada não pisca', () => {
    const src = read('src/screens/JourneyScreen.js')
    assert.doesNotMatch(src, /opacity: blink|useRef\(new Animated\.Value\(1\)\)\.current \/\/ "!"/)
  })

  test('a Jornada abre o desafio sem atraso de comemoração', () => {
    const src = read('src/screens/JourneyScreen.js')
    assert.match(src, /function launch\(go\) \{\s*\n\s*go\(\)\s*\n\s*\}/)
  })
})

describe('sem som no jogo', () => {
  const AUDIO = /expo-av|expo-audio|expo-speech|\.wav|\.mp3|Audio\.Sound|createAudioPlayer|Speech\.speak/
  test('módulos de áudio não importam nem tocam nada', () => {
    for (const f of ['src/lib/sounds.js', 'src/lib/bgm.js', 'src/fase1/sfx.js', 'src/lib/speech.js', 'src/fase1/speech.js']) {
      assert.doesNotMatch(read(f), AUDIO, f)
    }
  })

  test('o botão Ouvir não renderiza nada', () => {
    assert.doesNotMatch(read('src/lib/ListenButton.js'), /Pressable|Text|volume/)
  })

  test('o Perfil não tem mais os switches de som, leitura em voz alta ou reduzir animações', () => {
    const src = read('src/screens/ProfileScreen.js')
    assert.doesNotMatch(src, /Som e música|Ler missões em voz alta|Reduzir animações|toggleMute/)
    assert.match(src, /reduce: true,/)
  })

  test('vibração e modo foco começam ligados', () => {
    const src = read('src/screens/ProfileScreen.js')
    assert.match(src, /haptics: true,/)
    assert.match(src, /focusMode: true,/)
    assert.match(read('src/lib/haptics.js'), /let enabled = true/)
  })
})

describe('contraste das cores das fases', () => {
  test('readableOn mantém cor já legível e escurece a que não é', async () => {
    const { readableOn, contrastRatio } = await import('../src/lib/contrast.js')
    assert.equal(readableOn('#132228', '#FFFAEB'), '#132228')
    const fixed = readableOn('#EBAE29', '#FFFAEB')
    assert.notEqual(fixed, '#EBAE29')
    assert.ok(contrastRatio(fixed, '#FFFAEB') >= 4.5)
  })

  test('etiqueta da fase usa a cor legível (não a cor crua sobre o papel)', () => {
    assert.match(read('src/screens/JourneyScreen.js'), /readableOn\(item\.color, p\.paper\)/)
  })
})

function loadLoginLogic() {
  const src = read('src/screens/login.js')
  const a = src.indexOf('export const STAGES')
  const b = src.indexOf('export const authApi')
  const c = src.indexOf('const HANDLE_RE')
  const d = src.indexOf('function buildPayload(f)')
  const body = (src.slice(a, b) + src.slice(c, d)).replace(/^export /gm, '')
  return new Function(`${body}\nreturn { STAGES, AGE_BANDS, HANDLE_RE, normalizeHandle, isMinor, SIGNUP_SCREENS, signupFlow, validateStep }`)()
}

describe('cadastro em telas curtas (validação real)', () => {
  const L = loadLoginLogic()
  const base = { name: 'Ana Lima', handle: 'ana.lima', institution: '', noInstitution: false, stage: 'medio', ageBand: '14to17', password: 'segura123', confirm: 'segura123', guardianEmail: '', accepted: true }

  test('fluxo: 6 telas para menor de 14 e 5 para quem tem 14 ou mais', () => {
    assert.deepEqual(L.signupFlow('under14'), ['identity', 'password', 'age', 'guardian', 'studies', 'accept'])
    assert.deepEqual(L.signupFlow('14to17'), ['identity', 'password', 'age', 'studies', 'accept'])
    assert.equal(L.signupFlow('18plus').length, 5)
  })

  test('cada tela só valida os próprios campos', () => {
    assert.deepEqual(L.validateStep('identity', { ...base, name: 'A' }, 'free'), { name: 'Informe um nome com 2 a 50 caracteres.' })
    assert.ok(L.validateStep('identity', base, 'taken').handle)
    assert.equal(Object.keys(L.validateStep('password', base, 'free')).length, 0)
    assert.ok(L.validateStep('password', { ...base, password: 'curta' }, 'free').password)
    assert.ok(L.validateStep('password', { ...base, password: 'ana.lima2024' }, 'free').password)
    assert.ok(L.validateStep('password', { ...base, confirm: 'outra123' }, 'free').confirm)
  })

  test('menor de 14 precisa de e-mail de responsável válido; 14+ não', () => {
    const minor = { ...base, ageBand: 'under14', guardianEmail: '' }
    assert.ok(L.validateStep('guardian', minor, 'free').guardianEmail)
    assert.equal(Object.keys(L.validateStep('guardian', { ...minor, guardianEmail: 'pai@exemplo.com' }, 'free')).length, 0)
  })

  test('instituição é opcional: em branco passa; um caractere não', () => {
    assert.equal(Object.keys(L.validateStep('studies', { ...base, institution: '' }, 'free')).length, 0)
    assert.ok(L.validateStep('studies', { ...base, institution: 'U' }, 'free').institution)
    assert.equal(Object.keys(L.validateStep('studies', { ...base, institution: 'UnB', noInstitution: false }, 'free')).length, 0)
  })

  test('etapa de ensino e aceite continuam obrigatórios', () => {
    assert.ok(L.validateStep('studies', { ...base, stage: '' }, 'free').stage)
    assert.ok(L.validateStep('accept', { ...base, accepted: false }, 'free').accepted)
  })
})

describe('barra de carregamento fluida', () => {
  test('o preenchimento cresce de forma contínua, sem degraus de 0,0001', () => {
    const src = read('src/screens/LoadingScreen.js')
    assert.doesNotMatch(src, /0\.0001/)
    assert.match(src, /outputRange: \[0, r\.len \* size\]/)
  })

  test('a transição da barra não é zerada pelo reduzir animações', () => {
    assert.match(read('src/screens/LoadingScreen.js'), /progressTiming\(anim/)
    assert.doesNotMatch(read('src/screens/LoadingScreen.js'), /t\.reduce \? 0 : (350|450)/)
    assert.match(read('src/lib/motion.js'), /export const progressTiming = \(value, cfg\) => orig\.timing\(value, cfg\)/)
  })
})

describe('carregamento honesto', () => {
  test('a barra segue o progresso real, sem temporizador de 96% e sem espera mínima', () => {
    const src = read('src/screens/LoadingScreen.js')
    assert.match(src, /toValue: Math\.min\(Math\.max\(progress, 0\), 0\.96\)/)
    assert.doesNotMatch(src, /minMs \* 0\.9/)
    assert.match(src, /const MIN_MS = 0/)
    assert.match(read('src/Root.js'), /progress=\{boot\.progress\}/)
  })

  test('barra, percentual, frases e status continuam na tela', () => {
    const src = read('src/screens/LoadingScreen.js')
    assert.match(src, /accessibilityLabel="Carregando o aplicativo"/)
    assert.match(src, /\{pct\}%/)
    assert.match(src, /phrase/)
    assert.match(src, /\{status\}/)
  })

  test('sem piscadas: sem cursor, sem flash e estrelas estáticas', () => {
    const src = read('src/screens/LoadingScreen.js')
    assert.doesNotMatch(src, /setInterval|setCursor|flash|celebrate|opacity: cursor/)
    assert.match(src, /<Starfield color=\{t\.c\.primary\} still \/>/)
  })
})

describe('contraste nas paletas (medido, não estimado)', () => {
  test('textos principais passam 4,5:1 em claro e escuro', async () => {
    const { contrastRatio } = await import('../src/lib/contrast.js')
    const { LIGHT, DARK, CONTRAST } = await import('../src/lib/colors.js')
    const pares = [['ink', 'bg'], ['ink', 'card'], ['inkSoft', 'card'], ['muted', 'card'], ['muted', 'bg'], ['muted', 'bgDeep'], ['violetInk', 'card'], ['errorInk', 'card'], ['successInk', 'card'], ['phaseAccentInk', 'card'], ['blueInk', 'card']]
    for (const [name, P] of [['claro', LIGHT], ['escuro', DARK]]) {
      for (const [a, b] of pares) {
        const r = contrastRatio(P[a], P[b])
        assert.ok(r >= 4.5, `${name}: ${a} sobre ${b} = ${r.toFixed(2)}`)
      }
      assert.ok(contrastRatio(P.onPrimary, P.primary) >= 4.5, `${name}: texto do botão`)
    }
    assert.ok(contrastRatio(CONTRAST.ink, CONTRAST.card) >= 7, 'alto contraste: ink sobre card')
  })
  test('primary usado como texto no escuro passa 4,5:1 sobre o card', async () => {
    const { contrastRatio } = await import('../src/lib/contrast.js')
    const { DARK } = await import('../src/lib/colors.js')
    assert.ok(contrastRatio(DARK.primary, DARK.card) >= 4.5)
  })
})

describe('fase 4 sem áudio direto', () => {
  test('não importa nem toca voz do aparelho, gravação ou assets de voz', () => {
    const src = read('src/fases/fase4.js')
    assert.doesNotMatch(src, /expo-speech|expo-audio|VOZES|assets\/voz|Speech\.|useAudioPlayer|createAudioPlayer/)
  })

  test('a fala registrada aparece como transcrição completa, sem botão de play', () => {
    const src = read('src/fases/fase4.js')
    assert.match(src, /FALA REGISTRADA/)
    assert.match(src, /TRANSCRIÇÃO COMPLETA/)
    assert.doesNotMatch(src, /TOQUE PARA OUVIR|Ouça |Dá play|Toque em ▶/)
  })
})

describe('menus da Fase 1 sem códigos internos', () => {
  test('subtítulos dos exercícios mostram "Fase 1", não o ID do arquivo (m1-…, piloto-m1-…)', () => {
    for (const f of ['m1Ensinar', 'm1Construir', 'm1Aplicar', 'm1Transferir', 'm1Estrutura01', 'm1Estrutura02']) {
      const src = read(`src/activities/runners/${f}.js`)
      assert.match(src, /subtitle="Fase 1 · /, f)
      assert.doesNotMatch(src, /subtitle=\{[A-Z_]+ \+/, f)
    }
  })
})

describe('primeiros programas abre a fase 1 de src/fases/fase1.js', () => {
  test('a rota fase1 usa o componente de src/fases/fase1.js, não o LessonPlayer', () => {
    const src = read('src/routes.js')
    assert.match(src, /fase1: \{ Component: Fase1, fullscreen: true, phase: true, guard: 'phase' \}/)
    assert.doesNotMatch(src, /Component: LessonPlayer/)
  })
})
