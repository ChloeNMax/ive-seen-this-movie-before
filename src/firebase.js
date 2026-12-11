// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA7KMHJ4y0wQy9w279mrghdcoyPSDCIdS0",
  authDomain: "ive-seen-this-movie-before.firebaseapp.com",
  databaseURL: "https://ive-seen-this-movie-before-default-rtdb.firebaseio.com",
  projectId: "ive-seen-this-movie-before",
  storageBucket: "ive-seen-this-movie-before.firebasestorage.app",
  messagingSenderId: "305289671466",
  appId: "1:305289671466:web:1c370c4d142f7fa988a453",
  measurementId: "G-4T6J9DSCRM"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);