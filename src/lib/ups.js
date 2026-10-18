/**
 * lib/ups.js — "dar up" no perfil de outra pessoa, salvo no Firebase (Firestore).
 *
 * Modelo: um documento por up, em  ups/{paraUid}_{deUid}  →  { to, from, createdAt }
 *  - o id é único por par, então cada pessoa só dá 1 up por perfil (dar de novo = tirar o up);
 *  - a contagem vem de um count() no servidor, sem mexer no documento do perfil dos outros.
 *
 * AJUSTE 1: troque o import abaixo pelo seu arquivo que exporta `db` (Firestore) e `auth`.
 * (Escrito para o SDK web `firebase/firestore`. Se o app usa @react-native-firebase, me avise que adapto.)
 */
import { useCallback, useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getCountFromServer, getDoc, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { auth, db } from './firebase' // AJUSTE 1

export const myUid = () => auth?.currentUser?.uid || null
const upId = (to, from) => `${to}_${from}`

/** Ups de um perfil: { count, mine, busy, canUp, toggle() }. `toggle` rejeita se o envio falhar. */
export function useUps(uid) {
  const me = myUid()
  const [count, setCount] = useState(null)
  const [mine, setMine] = useState(false)
  const [busy, setBusy] = useState(false)
  const canUp = !!uid && !!me && uid !== me

  useEffect(() => {
    if (!uid) return undefined
    let alive = true
    setCount(null)
    setMine(false)
    ;(async () => {
      try {
        const [total, own] = await Promise.all([
          getCountFromServer(query(collection(db, 'ups'), where('to', '==', uid))),
          me ? getDoc(doc(db, 'ups', upId(uid, me))) : null,
        ])
        if (!alive) return
        setCount(total.data().count)
        setMine(!!own?.exists())
      } catch {
        /* sem conexão: mostra "—" */
      }
    })()
    return () => {
      alive = false
    }
  }, [uid, me])

  const toggle = useCallback(async () => {
    if (!canUp || busy) return
    const next = !mine
    const bump = (d) => setCount((c) => Math.max(0, (c || 0) + d))
    setBusy(true)
    setMine(next) // otimista: o botão responde na hora
    bump(next ? 1 : -1)
    try {
      const ref = doc(db, 'ups', upId(uid, me))
      if (next) await setDoc(ref, { to: uid, from: me, createdAt: serverTimestamp() })
      else await deleteDoc(ref)
    } catch (e) {
      setMine(!next) // desfaz se o Firebase recusar
      bump(next ? -1 : 1)
      throw e
    } finally {
      setBusy(false)
    }
  }, [canUp, busy, mine, uid, me])

  return { count, mine, busy, canUp, toggle }
}

/*
 * AJUSTE 2: regras do Firestore (adicione dentro de match /databases/{database}/documents):
 *
 * match /ups/{id} {
 *   allow read: if request.auth != null;
 *   allow create: if request.auth != null
 *     && request.resource.data.from == request.auth.uid
 *     && request.resource.data.to != request.auth.uid
 *     && id == request.resource.data.to + '_' + request.auth.uid
 *     && request.resource.data.keys().hasOnly(['to', 'from', 'createdAt']);
 *   allow delete: if request.auth != null && resource.data.from == request.auth.uid;
 * }
 */
