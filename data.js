// Data layer: one API, two backends (Firebase in production, localStorage demo for preview)
import { CONFIG } from './config.js';

export const DEFAULT_SETTINGS = {
  whatsapp: CONFIG.whatsapp,
  email: CONFIG.email,
  paypalLink: 'https://www.paypal.com/qrcodes/p2pqrc/A95NTKHGJLP2E',
  banner: ['سعر الإطلاق لأول 10 عملاء', 'Launch prices for the first 10 clients'],
  packages: [
    { k: 'cv', ill: 'cv', active: true, name: ['السيرة الذاتية الاحترافية', 'Professional CV'], cabin: ['الدرجة الاقتصادية', 'Economy'], usd: 35, later: 49, revisions: 1, days: 3, sessions: 0,
      for: ['لمن يرسل سيرته ولا يصله رد', 'For when you apply and hear nothing back'],
      f: [['سيرة ذاتية متوافقة مع ATS بالعربية أو الإنجليزية', 'ATS-ready CV in Arabic or English'], ['كلمات مفتاحية مطابقة لوظيفتك المستهدفة', 'Keywords matched to your target role'], ['إنجازاتك الحقيقية بصياغة قوية', 'Your real achievements, written with impact'], ['ملف Word وملف PDF', 'Word and PDF files']] },
    { k: 'cvli', ill: 'li', active: true, flag: ['أفضل قيمة', 'Best value'], name: ['السيرة الذاتية مع LinkedIn', 'CV + LinkedIn'], cabin: ['درجة الأعمال', 'Business'], usd: 75, later: 99, revisions: 2, days: 4, sessions: 0,
      for: ['لمن يريد أن يجده المُوظِّفون أيضاً', 'For when you want recruiters to find you too'],
      f: [['كل ما في باقة السيرة الذاتية', 'Everything in Professional CV'], ['خطاب تغطية تعدّله لكل وظيفة', 'A cover letter you adapt for each job'], ['إعادة كتابة LinkedIn: العنوان والنبذة والخبرات والمهارات', 'LinkedIn rewrite: headline, About, experience and skills'], ['نصائح ليظهر حسابك في بحث المُوظِّفين', 'Tips so your profile shows in recruiter searches']] },
    { k: 'plan', ill: 'plan', active: true, name: ['خطة الوظيفة الكاملة', 'Complete Job Plan'], cabin: ['الدرجة الأولى', 'First class'], usd: 139, later: 179, revisions: 3, days: 5, sessions: 2,
      for: ['لمن يريد الرحلة كاملة حتى المقابلة', 'For the whole journey, right up to the interview'],
      f: [['كل ما في باقة السيرة الذاتية مع LinkedIn', 'Everything in CV + LinkedIn'], ['جلسة Zoom لاستراتيجية التقديم وقائمة شركات مستهدفة لدولتك', 'Zoom strategy session and a target employer list for your country'], ['جلسة Zoom للتدريب على المقابلة بأسئلة واقعية', 'Zoom interview practice with realistic questions'], ['متابعة على واتساب لمدة 30 يوماً', '30 days of WhatsApp follow-up']] },
    { k: 'session', ill: 'hop', active: true, name: ['جلسة استشارة 35 دقيقة', '35-minute Consultation'], cabin: ['رحلة قصيرة', 'Short hop'], usd: 29, later: 39, revisions: 0, days: 2, sessions: 1,
      for: ['لمن عنده سؤال محدد أو مقابلة قريبة', 'For a specific question or an interview coming up'],
      f: [['مراجعة مباشرة لسيرتك وملاحظات عملية', 'A live review of your CV with practical notes'], ['أو خطة تقديم سريعة لدولة واحدة', 'Or a quick application plan for one country'], ['أو تدريب مركز على مقابلة قادمة', 'Or focused practice for an upcoming interview']] }
  ]
};

export const hasFirebase = !!(CONFIG.firebase && CONFIG.firebase.apiKey && CONFIG.firebase.projectId);
export const MODE = hasFirebase ? 'firebase' : 'demo';
export const isAdminEmail = e => !!e && CONFIG.adminEmails.some(a => a.toLowerCase() === String(e).toLowerCase());
const now = () => Date.now();
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

let impl = null;
export async function init() { impl = hasFirebase ? await firebaseImpl() : demoImpl(); return impl; }
export const api = new Proxy({}, { get: (_, k) => (...a) => impl[k](...a) });

/* ------------------------------------------------------------------ */
/*  DEMO: everything lives in this browser only (preview & testing)    */
/* ------------------------------------------------------------------ */
function demoImpl() {
  const KEY = 'gcb-demo-v2';
  let db;
  const blank = () => ({ users: {}, orders: {}, messages: {}, notes: {}, reviews: {}, settings: null, session: null, files: {} });
  try { db = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { db = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked */ } };
  const authSubs = new Set(), subs = new Set();
  const userObj = u => u ? { uid: u.uid, email: u.email, name: u.name, emailVerified: true, isAdmin: isAdminEmail(u.email), provider: u.provider || 'password' } : null;
  const emitAuth = () => { const u = userObj(db.users[db.session]); authSubs.forEach(cb => cb(u)); };
  const emit = () => subs.forEach(cb => cb());
  const clone = o => JSON.parse(JSON.stringify(o));
  const ensureUser = (email, name, provider) => {
    let u = Object.values(db.users).find(x => x.email.toLowerCase() === email.toLowerCase());
    if (!u) { u = { uid: rid(), email, name, provider, phone: '', country: '', createdAt: now() }; db.users[u.uid] = u; }
    db.session = u.uid; save(); emitAuth(); return userObj(u);
  };
  return {
    mode: 'demo',
    onAuth(cb) { authSubs.add(cb); setTimeout(() => cb(userObj(db.users[db.session])), 0); return () => authSubs.delete(cb); },
    async signInGoogle() { return ensureUser('demo.client@example.com', 'عميل تجريبي', 'google'); },
    async demoAdmin() { return ensureUser(CONFIG.adminEmails[0], 'محمد عبد الماجد إبراهيم', 'google'); },
    async signInEmail(email, pw) {
      const u = Object.values(db.users).find(x => x.email.toLowerCase() === email.toLowerCase());
      if (!u || (u.pw && u.pw !== pw)) throw { code: 'auth/invalid-credential' };
      db.session = u.uid; save(); emitAuth(); return userObj(u);
    },
    async register({ name, email, pw, phone, country }) {
      if (Object.values(db.users).some(x => x.email.toLowerCase() === email.toLowerCase())) throw { code: 'auth/email-already-in-use' };
      const u = { uid: rid(), email, name, pw, phone, country, provider: 'password', createdAt: now() };
      db.users[u.uid] = u; db.session = u.uid; save(); emitAuth(); return userObj(u);
    },
    async resetPassword() { return true; },
    async resendVerification() { return true; },
    async signOut() { db.session = null; save(); emitAuth(); },
    async getProfile(uid) { const u = db.users[uid]; if (!u) return null; const { pw, ...p } = u; return clone(p); },
    async saveProfile(uid, data) { db.users[uid] = Object.assign(db.users[uid] || { uid, createdAt: now() }, data); save(); emit(); },
    async listUsers() { return Object.values(db.users).map(({ pw, ...p }) => clone(p)); },
    async getSettings() { return clone(db.settings || DEFAULT_SETTINGS); },
    async saveSettings(s) { db.settings = clone(s); save(); emit(); },
    async createOrder(o) { const id = rid(); db.orders[id] = Object.assign(clone(o), { id, createdAt: now(), updatedAt: now() }); db.messages[id] = []; save(); emit(); return id; },
    async getOrder(id) { return db.orders[id] ? clone(db.orders[id]) : null; },
    async listMyOrders(uid) { return Object.values(db.orders).filter(o => o.uid === uid).map(clone); },
    async listAllOrders() { return Object.values(db.orders).map(clone); },
    async updateOrder(id, patch) { if (!db.orders[id]) throw { code: 'not-found' }; Object.assign(db.orders[id], clone(patch), { updatedAt: now() }); save(); emit(); },
    async deleteOrder(id) { delete db.orders[id]; delete db.messages[id]; delete db.notes[id]; save(); emit(); },
    async listMessages(id) { return clone(db.messages[id] || []); },
    async sendMessage(id, m) { (db.messages[id] = db.messages[id] || []).push(Object.assign(clone(m), { id: rid(), at: now() })); save(); emit(); },
    watchMessages(id, cb) { const f = () => cb(clone(db.messages[id] || [])); subs.add(f); f(); return () => subs.delete(f); },
    watchOrder(id, cb) { const f = () => cb(db.orders[id] ? clone(db.orders[id]) : null); subs.add(f); f(); return () => subs.delete(f); },
    async getNotes(id) { return db.notes[id] || ''; },
    async saveNotes(id, text) { db.notes[id] = text; save(); },
    async upload(path, file, onProgress) {
      onProgress && onProgress(100);
      let url = null;
      if (file.size < 600 * 1024) { url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(null); fr.readAsDataURL(file); }); }
      const meta = { name: file.name, path, size: file.size, type: file.type || 'application/octet-stream', at: now() };
      if (url) { db.files[path] = url; save(); }
      return meta;
    },
    async fileUrl(meta) { return db.files[meta.path] || null; },
    async createReview(r) { const id = rid(); db.reviews[id] = Object.assign(clone(r), { id, status: 'pending', at: now() }); save(); emit(); return id; },
    async listApprovedReviews() { return Object.values(db.reviews).filter(r => r.status === 'approved').map(clone); },
    async listAllReviews() { return Object.values(db.reviews).map(clone); },
    async updateReview(id, patch) { Object.assign(db.reviews[id], patch); save(); emit(); },
    async deleteReview(id) { delete db.reviews[id]; save(); emit(); },
    async resetDemo() { db = blank(); save(); emitAuth(); emit(); }
  };
}

/* ------------------------------------------------------------------ */
/*  FIREBASE: Auth + Firestore + Storage                               */
/* ------------------------------------------------------------------ */
async function firebaseImpl() {
  const B = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const [{ initializeApp }, A, F, S] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js'), import(B + 'firebase-storage.js')
  ]);
  const app = initializeApp(CONFIG.firebase);
  const auth = A.getAuth(app), fs = F.getFirestore(app), st = S.getStorage(app);
  // Admin = your email, verified, and signed in through Google right now (so your Google password and 2-step verification protect the dashboard)
  const userObj = (u, prov) => u ? { uid: u.uid, email: u.email, name: u.displayName || '', emailVerified: u.emailVerified, isAdmin: isAdminEmail(u.email) && u.emailVerified && prov === 'google.com', provider: prov || ((u.providerData[0] || {}).providerId) || 'password' } : null;
  const withProv = async u => { if (!u) return null; let p = ''; try { p = (await u.getIdTokenResult()).signInProvider || ''; } catch (e) {} return userObj(u, p); };
  const D = (...p) => F.doc(fs, ...p), C = (...p) => F.collection(fs, ...p);
  const list = async q => (await F.getDocs(q)).docs.map(d => Object.assign({ id: d.id }, d.data()));
  const ensureProfile = async (u, extra) => {
    const ref = D('users', u.uid), snap = await F.getDoc(ref);
    if (!snap.exists()) await F.setDoc(ref, Object.assign({ uid: u.uid, email: u.email, name: u.displayName || '', phone: '', country: '', createdAt: now() }, extra || {}));
    else if (extra) await F.setDoc(ref, extra, { merge: true });
  };
  return {
    mode: 'firebase',
    onAuth(cb) { return A.onAuthStateChanged(auth, async u => cb(await withProv(u))); },
    async signInGoogle() {
      const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      let r;
      try { r = await A.signInWithPopup(auth, p); }
      catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') { await A.signInWithRedirect(auth, p); return null; } throw e; }
      await ensureProfile(r.user); return withProv(r.user);
    },
    async signInEmail(email, pw) { const r = await A.signInWithEmailAndPassword(auth, email, pw); return withProv(r.user); },
    async register({ name, email, pw, phone, country }) {
      const r = await A.createUserWithEmailAndPassword(auth, email, pw);
      await A.updateProfile(r.user, { displayName: name });
      try { await A.sendEmailVerification(r.user); } catch (e) { /* not critical */ }
      await ensureProfile(r.user, { name, phone, country });
      return withProv(r.user);
    },
    async resetPassword(email) { await A.sendPasswordResetEmail(auth, email); },
    async resendVerification() { if (auth.currentUser) await A.sendEmailVerification(auth.currentUser); },
    async signOut() { await A.signOut(auth); },
    async getProfile(uid) { const s = await F.getDoc(D('users', uid)); return s.exists() ? s.data() : null; },
    async saveProfile(uid, data) { await F.setDoc(D('users', uid), data, { merge: true }); },
    async listUsers() { return list(C('users')); },
    // Firestore cannot store arrays inside arrays, so feature pairs are saved as {ar, en} objects
    async getSettings() {
      try {
        const s = await F.getDoc(D('settings', 'site'));
        if (!s.exists()) return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
        const v = Object.assign({}, DEFAULT_SETTINGS, s.data());
        v.packages = (v.packages || []).map(p => Object.assign({}, p, { f: (p.f || []).map(x => Array.isArray(x) ? x : [x.ar, x.en]) }));
        return v;
      } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); }
    },
    async saveSettings(s) {
      const v = JSON.parse(JSON.stringify(s));
      v.packages = (v.packages || []).map(p => Object.assign({}, p, { f: (p.f || []).map(x => ({ ar: x[0], en: x[1] })) }));
      await F.setDoc(D('settings', 'site'), v);
    },
    async createOrder(o) { const r = await F.addDoc(C('orders'), Object.assign({}, o, { createdAt: now(), updatedAt: now() })); return r.id; },
    async getOrder(id) { const s = await F.getDoc(D('orders', id)); return s.exists() ? Object.assign({ id }, s.data()) : null; },
    async listMyOrders(uid) { return list(F.query(C('orders'), F.where('uid', '==', uid))); },
    async listAllOrders() { return list(C('orders')); },
    async updateOrder(id, patch) { await F.updateDoc(D('orders', id), Object.assign({}, patch, { updatedAt: now() })); },
    async deleteOrder(id) { await F.deleteDoc(D('orders', id)); },
    async listMessages(id) { return list(F.query(C('orders', id, 'messages'), F.orderBy('at'))); },
    async sendMessage(id, m) { await F.addDoc(C('orders', id, 'messages'), Object.assign({}, m, { at: now() })); },
    watchMessages(id, cb) { return F.onSnapshot(F.query(C('orders', id, 'messages'), F.orderBy('at')), s => cb(s.docs.map(d => Object.assign({ id: d.id }, d.data()))), () => cb([])); },
    watchOrder(id, cb) { return F.onSnapshot(D('orders', id), s => cb(s.exists() ? Object.assign({ id }, s.data()) : null), () => cb(null)); },
    async getNotes(id) { const s = await F.getDoc(D('orders', id, 'private', 'notes')); return s.exists() ? (s.data().text || '') : ''; },
    async saveNotes(id, text) { await F.setDoc(D('orders', id, 'private', 'notes'), { text, at: now() }); },
    async upload(path, file, onProgress) {
      const type = file.type || 'application/octet-stream';
      if (CONFIG.fileStorage === 'cloud') {
        return new Promise((res, rej) => {
          const t = S.uploadBytesResumable(S.ref(st, path), file, { contentType: type });
          t.on('state_changed', s => onProgress && onProgress(Math.round(s.bytesTransferred / s.totalBytes * 100)), rej,
            () => res({ name: file.name, path, size: file.size, type, at: now() }));
        });
      }
      // Free mode: the file is split into ~560 KB pieces stored as Firestore documents
      const [kind, uid, orderId] = path.split('/');
      const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = rej; fr.readAsDataURL(file); });
      const CH = 750000, n = Math.max(1, Math.ceil(b64.length / CH));
      const ref = F.doc(C('blobs'));
      await F.setDoc(ref, { uid, orderId, kind, name: file.name, type, size: file.size, parts: n, by: auth.currentUser ? auth.currentUser.uid : '', at: now() });
      for (let i = 0; i < n; i++) {
        await F.setDoc(F.doc(fs, 'blobs', ref.id, 'parts', String(i).padStart(3, '0')), { d: b64.slice(i * CH, (i + 1) * CH) });
        onProgress && onProgress(Math.round((i + 1) / n * 100));
      }
      return { name: file.name, path: 'blob/' + ref.id, blobId: ref.id, size: file.size, type, at: now() };
    },
    async fileUrl(meta) {
      try {
        if (meta.blobId) {
          const snap = await F.getDocs(C('blobs', meta.blobId, 'parts'));
          const b64 = snap.docs.sort((a, b) => a.id < b.id ? -1 : 1).map(x => x.data().d).join('');
          const bin = atob(b64), u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          return URL.createObjectURL(new Blob([u8], { type: meta.type || 'application/octet-stream' }));
        }
        return await S.getDownloadURL(S.ref(st, meta.path));
      } catch (e) { console.error(e); return null; }
    },
    async createReview(r) { const d = await F.addDoc(C('reviews'), Object.assign({}, r, { status: 'pending', at: now() })); return d.id; },
    async listApprovedReviews() { try { return await list(F.query(C('reviews'), F.where('status', '==', 'approved'))); } catch (e) { return []; } },
    async listAllReviews() { return list(C('reviews')); },
    async updateReview(id, patch) { await F.updateDoc(D('reviews', id), patch); },
    async deleteReview(id) { await F.deleteDoc(D('reviews', id)); }
  };
}
