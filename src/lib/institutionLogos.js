/**
 * Resolve o logo de uma instituição, tentando várias fontes em ordem e VALIDANDO cada uma
 * (imagem que não existe/é genérica é descartada e a próxima fonte é tentada):
 *
 *  1) domínio conhecido (hint do institutionInfo, SIGLAS ou regra por sigla) -> favicon verificado;
 *  2) Wikidata: logo oficial (P154, via Wikimedia Commons);
 *  3) Wikidata: site oficial (P856) -> favicon verificado do domínio real;
 *  4) Wikipedia (pt): miniatura da página;
 *  5) null -> a interface cai no ícone por tipo (institutionInfo.icon/color).
 *
 * Uso:
 *   const logo = await resolveInstitutionLogo(name, { domain: info.domain })
 */
const strip = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/* ---------------- Domínios ---------------- */

export const SIGLAS = {
  usp: 'usp.br', unesp: 'unesp.br', uerj: 'uerj.br', uenf: 'uenf.br', uneb: 'uneb.br',
  uefs: 'uefs.br', uesc: 'uesc.br', uemg: 'uemg.br', uel: 'uel.br', uem: 'uem.br',
  uepg: 'uepg.br', udesc: 'udesc.br', ueg: 'ueg.br', uece: 'uece.br', upe: 'upe.br',
  uern: 'uern.br', uema: 'uema.br', uepa: 'uepa.br', uea: 'uea.edu.br',
  ufscar: 'ufscar.br', ufabc: 'ufabc.edu.br', unifesp: 'unifesp.br', unifei: 'unifei.edu.br',
  unirio: 'unirio.br', unilab: 'unilab.edu.br', unila: 'unila.edu.br',
  unipampa: 'unipampa.edu.br', univasf: 'univasf.edu.br', furg: 'furg.br',
  ufpel: 'ufpel.edu.br', ufersa: 'ufersa.edu.br', ufopa: 'ufopa.edu.br',
  ufrpe: 'ufrpe.br', ufrrj: 'ufrrj.br', ufvjm: 'ufvjm.edu.br', ufop: 'ufop.edu.br',
  ufsj: 'ufsj.edu.br', uff: 'uff.br', ufla: 'ufla.br', ufu: 'ufu.br', ufv: 'ufv.br',
  utfpr: 'utfpr.edu.br', unip: 'unip.br', uninove: 'uninove.br', unifor: 'unifor.br',
  unifacs: 'unifacs.br', ucsal: 'ucsal.br', unicap: 'unicap.br', unisinos: 'unisinos.br',
  upf: 'upf.br', ucs: 'ucs.br', ulbra: 'ulbra.br', univali: 'univali.br', furb: 'furb.br',
  insper: 'insper.edu.br', fgv: 'fgv.br', faap: 'faap.br', fiap: 'fiap.com.br',
  espm: 'espm.br', ime: 'ime.eb.br', ita: 'ita.br', uninter: 'uninter.com',
  senar: 'senar.org.br', sesc: 'sesc.com.br', coltec: 'coltec.ufmg.br',
  cotuca: 'cotuca.unicamp.br', coluni: 'coluni.ufv.br', cmb: 'cmb.eb.mil.br',
  ifbaiano: 'ifbaiano.edu.br', ifgoiano: 'ifgoiano.edu.br', iffar: 'iffarroupilha.edu.br',
  iff: 'iff.edu.br', ifsul: 'ifsul.edu.br', ifc: 'ifc.edu.br',
}

function acronymOf(name) {
  const m = String(name).match(/\(([^)\s,]+)\)\s*$/)
  const a = m && strip(m[1]).replace(/[^a-z0-9]/g, '')
  return a && a.length >= 3 ? a : null
}

/** Domínios candidatos, do mais provável ao menos provável. */
export function candidateDomains(name, hint) {
  const out = []
  const add = (d) => d && !out.includes(d) && out.push(d)
  add(hint)
  const a = acronymOf(name)
  if (a) {
    add(SIGLAS[a])
    if (/^uf[a-z]{1,8}$/.test(a)) {
      add(`${a}.br`)
      add(`${a}.edu.br`)
    } else if (/^if[a-z]{1,10}$/.test(a)) {
      add(`${a}.edu.br`)
    } else if (/^u[a-z]{2,10}$/.test(a)) {
      add(`${a}.br`)
      add(`${a}.edu.br`)
    }
  }
  return out
}

/* ---------------- Rede (com timeout e verificação) ---------------- */

async function timedFetch(url, ms = 3500) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { signal: ctrl.signal })
  } finally {
    clearTimeout(t)
  }
}

// Esse endpoint do Google responde 404 quando o site não tem favicon (o /s2/favicons
// devolveria um globo genérico, impossível de detectar), então dá para validar de verdade.
const faviconUrl = (domain, size = 128) =>
  'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL' +
  `&url=${encodeURIComponent(`https://${domain}`)}&size=${size}`

async function verifiedFavicon(domain) {
  const url = faviconUrl(domain)
  try {
    const res = await timedFetch(url)
    return res.ok ? url : null
  } catch (_) {
    return null
  }
}

/* ---------------- Wikidata / Wikipedia ---------------- */

const EDU = /universidade|faculdade|escola|colegio|instituto|institui|centro (universitario|de ensino|educacional)|educa|ensino|academia|cursinho|college|school|universit/

async function wikidataFor(title) {
  try {
    const s = await timedFetch(
      'https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*' +
        `&language=pt&uselang=pt&limit=4&search=${encodeURIComponent(title)}`
    )
    const hits = (await s.json()).search || []
    const want = strip(title)
    // o rótulo precisa casar com o nome e a descrição precisa ser de instituição de ensino
    const best = hits.find((h) => {
      const l = strip(h.label)
      return (l.includes(want) || want.includes(l)) && EDU.test(strip(`${h.label} ${h.description || ''}`))
    })
    if (!best) return null
    const e = await timedFetch(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims&ids=${best.id}`
    )
    const claims = (await e.json()).entities?.[best.id]?.claims || {}
    const val = (p) => claims[p]?.[0]?.mainsnak?.datavalue?.value
    const logoFile = val('P154') || val('P8972') // logo / small logo
    const site = val('P856')
    return {
      logo: logoFile
        ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(logoFile)}?width=128`
        : null,
      domain: site ? new URL(site).hostname.replace(/^www\./, '') : null,
    }
  } catch (_) {
    return null
  }
}

async function wikipediaThumb(title) {
  try {
    const res = await timedFetch(
      'https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search' +
        `&gsrlimit=1&gsrsearch=${encodeURIComponent(title)}&prop=pageimages&piprop=thumbnail&pithumbsize=128`
    )
    const page = Object.values((await res.json())?.query?.pages || {})[0]
    if (!page?.thumbnail?.source) return null
    const a = strip(page.title)
    const b = strip(title)
    return a.includes(b) || b.includes(a) ? page.thumbnail.source : null
  } catch (_) {
    return null
  }
}

/* ---------------- Resolvedor ---------------- */

const cache = new Map() // nome -> Promise<string|null> (também deduplica chamadas simultâneas)

/**
 * @param {string} name   nome completo, ex.: "Universidade Federal de Goiás (UFG)"
 * @param {{domain?: string}} [opts] domínio já conhecido (ex.: o do LOGOS do institutionInfo)
 * @returns {Promise<string|null>} URL do logo ou null
 */
export function resolveInstitutionLogo(name, opts = {}) {
  const key = strip(name)
  if (!key) return Promise.resolve(null)
  if (!cache.has(key)) cache.set(key, resolve(String(name), opts))
  return cache.get(key)
}

async function resolve(name, { domain } = {}) {
  const title = name.replace(/\s*\([^)]*\)\s*$/, '').trim()

  // 1) domínios conhecidos/deduzidos (em paralelo, pega o primeiro válido na ordem)
  const doms = candidateDomains(name, domain)
  if (doms.length) {
    const checked = await Promise.all(doms.map(verifiedFavicon))
    const ok = checked.find(Boolean)
    if (ok) return ok
  }

  // nomes genéricos ("Escola Estadual (genérica)", "Cursinho popular") não têm logo próprio
  if (/generic|\bpopular\b|homeschooling|\beja\b/.test(strip(name)) || title.length < 5) return null

  // 2 e 3) Wikidata: logo oficial, senão favicon do site oficial
  const wd = await wikidataFor(title)
  if (wd?.logo) return wd.logo
  if (wd?.domain) {
    const f = await verifiedFavicon(wd.domain)
    if (f) return f
  }

  // 4) Wikipedia
  return wikipediaThumb(title)
}
