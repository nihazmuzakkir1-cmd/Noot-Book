
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyBRVBAMSGLSSsN0gIMy69fTaaiAhizOPGI",
  authDomain: "noot-book-288ad.firebaseapp.com",
  databaseURL: "https://noot-book-288ad-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "noot-book-288ad",
  storageBucket: "noot-book-288ad.firebasestorage.app",
  messagingSenderId: "55206148436",
  appId: "1:55206148436:web:b749e3926f06ffc9a170c1",
  measurementId: "G-PCQQDNL6N5"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);

export default app;

export { app, auth, db };
