



export const EMPTY_PROGRESS = {
  fase1: null,
  fase2: null,
  fase3: null,
  fase4: null,
  vale1: null,
  vale2: null,
  trilhaC: null,
}


export async function savePhaseResult(faseId, result, deps) {
  const { db, auth, doc, getDoc, setDoc, serverTimestamp } = deps
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Usuário não autenticado')

  const ref = doc(db, 'users', uid)
  const snap = await getDoc(ref)
  const prev = snap.exists() ? snap.data() : {}
  const progress = { ...(prev.progress || EMPTY_PROGRESS) }

  const existing = progress[faseId]
  const next = {
    stars: result.stars,
    mistakes: result.mistakes,
    done: true,
    doneAt: new Date().toISOString(),
  }
  if (
    !existing ||
    next.stars > (existing.stars || 0) ||
    (next.stars === existing.stars && next.mistakes < (existing.mistakes || 99))
  ) {
    progress[faseId] = next
  } else {
    progress[faseId] = { ...existing, done: true }
  }

  await setDoc(
    ref,
    {
      progress,
      updatedAt: serverTimestamp?.() || new Date().toISOString(),
      displayName: prev.displayName || auth.currentUser?.displayName || 'Dev júnior',
    },
    { merge: true }
  )

  return progress
}


export async function loadProgress(deps) {
  const { db, auth, doc, getDoc } = deps
  const uid = auth.currentUser?.uid
  if (!uid) return { ...EMPTY_PROGRESS }

  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return { ...EMPTY_PROGRESS }
  return { ...EMPTY_PROGRESS, ...(snap.data().progress || {}) }
}


export async function saveValeRun(valeId, { score, timeMs, solved }, deps) {
  const { db, auth, doc, getDoc, setDoc, collection, addDoc, serverTimestamp } = deps
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Usuário não autenticado')

  const userRef = doc(db, 'users', uid)
  const snap = await getDoc(userRef)
  const prev = snap.exists() ? snap.data() : {}
  const progress = { ...(prev.progress || EMPTY_PROGRESS) }
  const key = valeId === 'vale2' ? 'vale2' : 'vale1'
  const existing = progress[key]

  const run = {
    score,
    timeMs,
    solved,
    at: new Date().toISOString(),
  }

  const isBest =
    !existing ||
    score > (existing.bestScore || 0) ||
    (score === existing.bestScore && timeMs < (existing.bestTimeMs || Infinity))

  progress[key] = {
    bestScore: isBest ? score : existing.bestScore,
    bestTimeMs: isBest ? timeMs : existing.bestTimeMs,
    runs: (existing?.runs || 0) + 1,
    last: run,
  }

  await setDoc(
    userRef,
    {
      progress,
      updatedAt: serverTimestamp?.() || new Date().toISOString(),
      displayName: prev.displayName || auth.currentUser?.displayName || 'Dev júnior',
    },
    { merge: true }
  )

  const rankCol = collection(db, 'rankings', key === 'vale2' ? 'valeSilencio2' : 'valeSilencio1', 'entries')
  await addDoc(rankCol, {
    uid,
    displayName: prev.displayName || auth.currentUser?.displayName || 'Dev júnior',
    score,
    timeMs,
    solved,
    createdAt: serverTimestamp?.() || new Date().toISOString(),
  })

  return { progress, isBest }
}


export async function loadValeRanking(valeId, limitN = 20, deps) {
  const { db, collection, query, orderBy, limit, getDocs } = deps
  const colName = valeId === 'vale2' ? 'valeSilencio2' : 'valeSilencio1'
  const q = query(
    collection(db, 'rankings', colName, 'entries'),
    orderBy('score', 'desc'),
    orderBy('timeMs', 'asc'),
    limit(limitN)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}
