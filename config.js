// =====================================================================
//  إعدادات المنصة — Platform configuration
//  1) الصق إعدادات Firebase من: Project settings > Your apps > Web app
//     ما دام هذا الحقل فارغاً تعمل المنصة في "الوضع التجريبي" داخل المتصفح فقط.
//  2) ضع بريدك هنا ليصبح حسابك هو حساب المدير (لوحة التحكم).
//  3) (اختياري) ضع PayPal Client ID لتفعيل الدفع بـ PayPal والبطاقات داخل الموقع.
// =====================================================================
export const CONFIG = {
  firebase: {
    apiKey: "AIzaSyCVB7HZCXgTRhyd8bg1C9tZtL6ZfYnkx-8",
    authDomain: "gulf-career-be20b.firebaseapp.com",
    projectId: "gulf-career-be20b",
    storageBucket: "gulf-career-be20b.firebasestorage.app",
    messagingSenderId: "302845833707",
    appId: "1:302845833707:web:fa405a8443744c26a669ae"
  },
  adminEmails: ["mohammed878majid@gmail.com"],
  paypalClientId: "",
  whatsapp: "966592675870",
  email: "mohammed878majid@gmail.com",
  // "database": files saved free inside Firestore (up to 5 MB each, no card needed)
  // "cloud": Firebase Cloud Storage (needs the Blaze plan) — switch later if you upgrade
  fileStorage: "database",
  maxUploadMB: 5
};
