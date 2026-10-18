
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const serviceAccount = require('./serviceAccount.json');

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();
const uid = '4Q6mCPM7sGW4MfgIChUaaoRTcZT2';

async function liberarProgresso() {
  const progress = {
    fase1: { done: true, stars: 3 },
    fase2: { done: true, stars: 3 },
    fase3: { done: true, stars: 3 },
    fase4: { done: true, stars: 3 },

    vale1: {
      bestScore: 30,
      bestTimeMs: 45000,
      xp: 10000,
      runs: 10,
    },

    vale2: {
      bestScore: 100,
      xp: 10000,
      runs: 20,
    },
  };

  await db.doc(`users/${uid}/state/main`).set(
    {
      progress,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.doc(`publicProfiles/${uid}`).set(
    {
      uid,
      name: 'baiano',
      handle: 'baianoprime',
      stars: 12,
      done: 4,
      vale1Score: 30,
      vale1TimeMs: 45000,
      vale2Score: 100,
      vale2TimeMs: 0,
      xp: 20000,
      lastSeenAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log('Progresso liberado com sucesso!');
}

liberarProgresso().catch((error) => {
  console.error('Erro ao liberar progresso:', error);
  process.exitCode = 1;
});
