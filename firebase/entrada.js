// Se empaqueta en docs/vendor/firebase.js con: sh firebase/empaquetar.sh
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, connectAuthEmulator } from 'firebase/auth';
export { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, getDoc, writeBatch, connectFirestoreEmulator } from 'firebase/firestore';
