
import { useCallback, useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getCountFromServer, getDoc, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { auth, db } from './firebase'

export const myUid = () => auth?.currentUser?.uid || null
const upId = (to, from) => `${to}_${from}`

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
    setMine(next)
    bump(next ? 1 : -1)
    try {
      const ref = doc(db, 'ups', upId(uid, me))
      if (next) await setDoc(ref, { to: uid, from: me, createdAt: serverTimestamp() })
      else await deleteDoc(ref)
    } catch (e) {
      setMine(!next)
      bump(next ? -1 : 1)
      throw e
    } finally {
      setBusy(false)
    }
  }, [canUp, busy, mine, uid, me])

  return { count, mine, busy, canUp, toggle }
}


