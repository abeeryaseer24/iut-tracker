// What the tracker uses from Google's Firebase SDK. `npm run vendor` bundles it into vendor/firebase.js.
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, deleteUser, reauthenticateWithPopup } from 'firebase/auth';
export { getFirestore, doc, getDoc, setDoc, deleteDoc, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
