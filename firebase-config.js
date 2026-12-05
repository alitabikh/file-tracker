// إعدادات Firebase
// ------------------------------------------------------------
// هالقيم مش سرّية: Google عاملتها لتكون جوّا كود الموقع.
// الحماية الحقيقية هي قواعد Firestore (بس حسابين مسموح إلهم يفوتوا).
// إذا فضّيت apiKey، التطبيق بيرجع يشتغل بـ "الوضع المحلي".
// ------------------------------------------------------------
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDcjHR5BtWyKcJceKm5fFc4TaQaoIQfUJg",
  authDomain: "file-tracker-978f4.firebaseapp.com",
  projectId: "file-tracker-978f4",
  storageBucket: "file-tracker-978f4.firebasestorage.app",
  messagingSenderId: "625115791194",
  appId: "1:625115791194:web:3463279536ea9f58c8fd63"
};

// رقم تعريف الدخول بحساب Google (Web client ID) — مش سرّي كمان.
// بينجاب من Firebase: Authentication ← Sign-in method ← Google ← Web SDK configuration.
// إذا تعبّى، الدخول بيصير بزر Google المباشر بلا المرور على firebaseapp.com
// (بيحلّ رسالة "The requested action is invalid" على بعض الأجهزة).
export const GOOGLE_CLIENT_ID = "625115791194-nbt7q824u9ojo4ri1vd88ndejc3aasu2.apps.googleusercontent.com";
