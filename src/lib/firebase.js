/**
 * Firebase — Auth + Firestore (React Native / Expo)
 * Projeto: poema-cef47
 *
 * NÃO use getAnalytics aqui: Analytics web não roda nativo.
 * Instale se ainda não tiver:
 *   npx expo install firebase @react-native-async-storage/async-storage
 */

import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import AsyncStorage from '@react-native-async-storage/async-storage'

const firebaseConfig = {
  apiKey: 'AIzaSyDD0AkZv-Cx2DYVIUYSeVVD52bt8S8HB6A',
  authDomain: 'poema-cef47.firebaseapp.com',
  projectId: 'poema-cef47',
  storageBucket: 'poema-cef47.firebasestorage.app',
  messagingSenderId: '495356096271',
  appId: '1:495356096271:web:6437231abc7eda6961187a',
  measurementId: 'G-08M13P6RV8',
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig)

// Auth com persistência (sobrevive a fechar o app)
let auth
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  })
} catch {
  // Hot reload: auth já existe
  auth = getAuth(app)
}

const db = getFirestore(app)

export { app, auth, db }
export default { app, auth, db }
