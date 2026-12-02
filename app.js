import { CONFIG } from './config.js';
import { api, init, MODE, DEFAULT_SETTINGS } from './data.js';

/* =========================== state & helpers =========================== */
const S = { lang: 'ar', user: null, profile: null, settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), route: '', after: '', wiz: null, unsub: [], orders: [], reviews: [], af: 'all', aq: '', ready: false };
try { const l = localStorage.getItem('gcb-lang'); if (l === 'en' || l === 'ar') S.lang = l; } catch (e) {}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const T = (a, e) => S.lang === 'ar' ? a : e;
const L = p => Array.isArray(p) ? T(p[0], p[1]) : (p == null ? '' : String(p));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RATE = 3.75, sar = u => Math.round((+u || 0) * RATE);
const money = u => '$' + (+u || 0) + ' ≈ ' + sar(u) + ' ' + T('ر.س', 'SAR');
const now = () => Date.now();
const fmtD = ts => ts ? new Intl.DateTimeFormat(S.lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(ts) : '';
const fmtDT = ts => ts ? new Intl.DateTimeFormat(S.lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ts) : '';
const CARDS = () => !!CONFIG.paypalClientId;
const PAYBY = () => CARDS() ? T('بالبطاقة أو PayPal', 'by card or PayPal') : T('عبر PayPal', 'via PayPal');
const shortId = id => 'GCB-' + String(id || '').slice(-6).toUpperCase();
const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const wa = (msg, phone) => 'https://wa.me/' + String(phone || S.settings.whatsapp || CONFIG.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(msg);
const safeName = n => String(n).replace(/[^\w.\-]+/g, '_').slice(-80);
const pkgs = () => (S.settings.packages || []).filter(p => p.active !== false);
const pkgBy = k => (S.settings.packages || []).find(p => p.k === k);
const firstName = () => String((S.profile && S.profile.name) || (S.user && S.user.name) || '').split(' ')[0];

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3200); }
function confirmBox(text, okLabel) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card" role="dialog" aria-modal="true"><p style="font-size:16px">' + esc(text) + '</p><div class="row" style="margin-top:18px;justify-content:flex-end"><button class="ab line" data-x="0">' + T('إلغاء', 'Cancel') + '</button><button class="ab pri" data-x="1">' + esc(okLabel || T('تأكيد', 'Confirm')) + '</button></div></div>';
    m.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b || e.target === m) { m.remove(); res(!!(b && b.dataset.x === '1')); } });
    document.body.appendChild(m); m.querySelector('[data-x="1"]').focus();
  });
}
const errMsg = e => {
  const c = (e && e.code) || '';
  const M = {
    'auth/invalid-credential': ['البريد أو كلمة المرور غير صحيحة.', 'Wrong email or password.'], 'auth/wrong-password': ['البريد أو كلمة المرور غير صحيحة.', 'Wrong email or password.'], 'auth/user-not-found': ['لا يوجد حساب بهذا البريد.', 'No account with this email.'],
    'auth/email-already-in-use': ['هذا البريد مسجل من قبل. جرّب تسجيل الدخول.', 'This email is already registered. Try signing in.'], 'auth/weak-password': ['كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل.', 'Weak password. Use at least 8 characters.'],
    'auth/invalid-email': ['صيغة البريد غير صحيحة.', 'Invalid email format.'], 'auth/network-request-failed': ['تعذر الاتصال. تحقق من الإنترنت.', 'Network error. Check your connection.'], 'auth/too-many-requests': ['محاولات كثيرة. انتظر قليلاً ثم حاول.', 'Too many attempts. Wait a moment.'],
    'auth/unauthorized-domain': ['هذا النطاق غير مضاف في إعدادات Firebase (Authorized domains).', 'This domain is not in Firebase Authorized domains.'], 'permission-denied': ['ليست لديك صلاحية لهذه العملية.', 'You do not have permission for this.']
  };
  return L(M[c] || ['حدث خطأ غير متوقع. حاول مرة أخرى.', 'Something went wrong. Please try again.']);
};

const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', plus: 'M12 5v14M5 12h14', list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  user: 'M20 21a8 8 0 1 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', chart: 'M4 20V11M10 20V5M16 20v-6M21 20H3', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  star: 'M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', up: 'M12 16V4M7 9l5-5 5 5M5 20h14', down: 'M12 4v12M7 11l5 5 5-5M5 20h14', check: 'M5 12l5 5L20 7',
  plane: 'M2.5 12.5l19-8-5 16-4.5-6.5zM12 14l9.5-9.5', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', flag: 'M5 21V4M5 4h11l-2 4 2 4H5', chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  site: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18', card: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M7 15h4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', lang: 'M4 5h10M9 3v2M6 5c0 4 4 8 8 9M12 5c0 3-3 7-7 9M14 21l4-9 4 9M15.5 18h5'
};
const icon = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (I[n] || '') + '"/></svg>';

const STATUS = { awaiting_payment: ['بانتظار الدفع', 'Awaiting payment'], payment_review: ['مراجعة الدفع', 'Payment review'], in_progress: ['قيد العمل', 'In progress'], delivered: ['تم التسليم', 'Delivered'], revision: ['قيد التعديل', 'In revision'], completed: ['مكتمل', 'Completed'], cancelled: ['ملغي', 'Cancelled'] };
const pill = s => '<span class="pill s-' + esc(s) + '">' + L(STATUS[s] || [s, s]) + '</span>';
const STAGES = [
  { n: ['تسجيل الوصول', 'Check-in'], d: ['استلمنا طلبك وملفاتك', 'We have your order and files'], i: 'flag' },
  { n: ['التفتيش', 'Security'], d: ['تأكيد الدفع', 'Payment confirmed'], i: 'shield' },
  { n: ['الصعود', 'Boarding'], d: ['محمد يعمل على ملفك', 'Mohammed is working on your file'], i: 'plane' },
  { n: ['في الجو', 'In flight'], d: ['استلم ملفاتك وراجعها', 'Review your delivered files'], i: 'down' },
  { n: ['الهبوط', 'Landed'], d: ['اكتمل طلبك', 'Your order is complete'], i: 'check' }
];
const CUR = { awaiting_payment: 1, payment_review: 1, in_progress: 2, delivered: 3, revision: 3, completed: 5, cancelled: 0 };
function tracker(status) {
  const c = CUR[status] == null ? 1 : CUR[status];
  return '<div class="trk"><i class="bar" style="width:' + (Math.min(c, 4) / 4 * 80) + '%"></i>' + STAGES.map((s, i) =>
    '<div class="s ' + (i < c ? 'done' : i === c ? 'cur' : '') + '"><span class="d">' + icon(i < c ? 'check' : s.i) + '</span><b>' + L(s.n) + '</b><small>' + L(s.d) + '</small></div>').join('') + '</div>';
}
const BOARD = [
  { id: 'sa', g: 'RUH', c: ['السعودية', 'Saudi Arabia'], p: ['السعودة (نطاقات)', 'Saudization (Nitaqat)'], n: ['بعض المهن محصورة على المواطنين، فاقرأ شرط الجنسية في الإعلان أولاً. الشركات الكبرى تعتمد أنظمة ATS بكثرة.', 'Some occupations are reserved for citizens, so check the nationality line first. Large employers rely heavily on ATS.'], kw: ['سعود', 'رياض', 'جده', 'الدمام', 'saudi', 'ksa', 'riyadh', 'jeddah'] },
  { id: 'ae', g: 'DXB', c: ['الإمارات', 'UAE'], p: ['التوطين (نافس)', 'Emiratisation (Nafis)'], n: ['سوق كبير ومفتوح للوافدين في القطاع الخاص. حساب LinkedIn قوي ضروري هنا.', 'A large private-sector market open to expats. A strong LinkedIn profile matters here.'], kw: ['امارات', 'دبي', 'ابوظبي', 'ابو ظبي', 'الشارقه', 'uae', 'dubai', 'abu dhabi', 'emirates'] },
  { id: 'qa', g: 'DOH', c: ['قطر', 'Qatar'], p: ['التقطير', 'Qatarization'], n: ['الجهات الحكومية وشبه الحكومية تفضّل المواطنين. الضيافة والطيران والخدمات أكثر انفتاحاً.', 'Government bodies favour citizens. Hospitality, aviation and services are more open.'], kw: ['قطر', 'الدوحه', 'qatar', 'doha'] },
  { id: 'kw', g: 'KWI', c: ['الكويت', 'Kuwait'], p: ['التكويت', 'Kuwaitization'], n: ['ركّز على القطاع الخاص، فالقطاع الحكومي يتجه لتقليل الوافدين.', 'Focus on the private sector; the public sector is reducing expat hiring.'], kw: ['كويت', 'kuwait'] },
  { id: 'om', g: 'MCT', c: ['عُمان', 'Oman'], p: ['التعمين', 'Omanisation'], n: ['قائمة المهن المقصورة على العمانيين واسعة، فتحقق منها قبل التقديم.', 'The list of jobs reserved for Omanis is broad; check it before applying.'], kw: ['عمان', 'مسقط', 'oman', 'muscat'] },
  { id: 'bh', g: 'BAH', c: ['البحرين', 'Bahrain'], p: ['البحرنة', 'Bahrainisation'], n: ['سوق أصغر، والعلاقات المهنية والتوصيات تصنع فرقاً كبيراً.', 'A smaller market where networking and referrals matter a lot.'], kw: ['بحرين', 'المنامه', 'bahrain', 'manama'] }
];
const COUNTRIES = BOARD.map(b => [b.id, b.c[0], b.c[1]]).concat([['multi', 'أكثر من دولة خليجية', 'Several Gulf countries'], ['other', 'دولة أخرى', 'Another country']]);
const LEVELS = [['student', 'طالب أو حديث تخرج', 'Student or fresh graduate'], ['junior', 'خبرة 1 إلى 4 سنوات', '1 to 4 years'], ['senior', 'خبرة 5 سنوات أو أكثر', '5+ years']];
const CVLANG = [['en', 'الإنجليزية', 'English'], ['ar', 'العربية', 'Arabic'], ['both', 'العربية والإنجليزية', 'Arabic and English']];
const optLabel = (list, v) => { const x = list.find(a => a[0] === v); return x ? T(x[1], x[2]) : (v || '—'); };
const opts = (list, v) => list.map(a => '<option value="' + esc(a[0]) + '"' + (a[0] === v ? ' selected' : '') + '>' + esc(T(a[1], a[2])) + '</option>').join('');
const ILL = {
  cv: '<svg viewBox="0 0 92 70" aria-hidden="true"><rect x="22" y="4" width="44" height="60" rx="6" fill="#fff"/><rect x="29" y="12" width="22" height="5" rx="2" fill="#4f8cff"/><g fill="#cfd8ec"><rect x="29" y="23" width="30" height="4" rx="2"/><rect x="29" y="31" width="26" height="4" rx="2"/><rect x="29" y="39" width="30" height="4" rx="2"/><rect x="29" y="47" width="20" height="4" rx="2"/></g><circle cx="66" cy="52" r="11" fill="#22d3ee"/><path d="M61 52l4 4 7-8" fill="none" stroke="#05070d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  li: '<svg viewBox="0 0 92 70" aria-hidden="true"><rect x="6" y="10" width="52" height="50" rx="7" fill="#fff"/><circle cx="20" cy="26" r="8" fill="#4f8cff"/><g fill="#cfd8ec"><rect x="32" y="20" width="20" height="4" rx="2"/><rect x="32" y="28" width="14" height="4" rx="2"/><rect x="12" y="40" width="40" height="4" rx="2"/><rect x="12" y="48" width="32" height="4" rx="2"/></g><g stroke="#22d3ee" stroke-width="2"><line x1="58" y1="28" x2="74" y2="16"/><line x1="58" y1="38" x2="80" y2="38"/><line x1="58" y1="48" x2="74" y2="60"/></g><g fill="#22d3ee"><circle cx="76" cy="14" r="6"/><circle cx="83" cy="38" r="6"/><circle cx="76" cy="61" r="6"/></g></svg>',
  plan: '<svg viewBox="0 0 92 70" aria-hidden="true"><path d="M6 14l24-8 24 8 24-8v50l-24 8-24-8-24 8z" fill="#fff"/><path d="M30 6v50M54 14v50" stroke="#e2e7f2" stroke-width="2"/><path d="M14 48C26 40 30 30 44 32S62 22 70 18" fill="none" stroke="#ff5a4e" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/><path d="M70 8a8 8 0 0 1 8 8c0 6-8 14-8 14s-8-8-8-14a8 8 0 0 1 8-8z" fill="#22d3ee"/><circle cx="70" cy="16" r="3" fill="#05070d"/></svg>',
  hop: '<svg viewBox="0 0 92 70" aria-hidden="true"><rect x="8" y="8" width="76" height="46" rx="7" fill="#fff"/><rect x="14" y="14" width="31" height="34" rx="4" fill="#dbe7ff"/><rect x="47" y="14" width="31" height="34" rx="4" fill="#d5f6fb"/><circle cx="29.5" cy="27" r="6" fill="#4f8cff"/><path d="M19 46a10.5 9 0 0 1 21 0z" fill="#4f8cff"/><circle cx="62.5" cy="27" r="6" fill="#0ea5c6"/><path d="M52 46a10.5 9 0 0 1 21 0z" fill="#0ea5c6"/><rect x="32" y="56" width="28" height="6" rx="3" fill="#fff"/></svg>'
};

/* =========================== language =========================== */
function setLang(l) {
  S.lang = l; const r = document.documentElement; r.lang = l; r.dir = l === 'ar' ? 'rtl' : 'ltr';
  try { localStorage.setItem('gcb-lang', l); } catch (e) {}
  document.title = T('محمد عبد الماجد إبراهيم | خدمات مهنية لوظائف الخليج', 'Mohammed Abdelmagid Ibrahim | Gulf Career Services');
  $$('[data-act="lang"]').forEach(b => b.textContent = l === 'ar' ? 'EN' : 'ع');
  $('#cv').placeholder = T('الصق نص سيرتك الذاتية هنا', 'Paste your CV text here');
  $('#jd').placeholder = T('الصق نص إعلان الوظيفة هنا', 'Paste the job ad here');
  $('#ninput').placeholder = T('اكتب سؤالك لنُهى…', 'Ask Noha a question…');
  renderLanding(); nohaMode();
  if (!$('#app').classList.contains('hidden')) route();
  if (N.started && !N.busy) { N.step = null; setChips(mainChips()); }
}

/* =========================== landing =========================== */
function renderLanding() {
  const b = S.settings.banner || DEFAULT_SETTINGS.banner;
  $('#bannerTag').textContent = T('جديد', 'New'); $('#bannerText').textContent = L(b);
  $$('.wa-link').forEach(a => a.href = wa(T('مرحباً محمد، أريد الاستفسار عن خدماتك.', 'Hello Mohammed, I would like to ask about your services.')));
  const ta = $('#topAuth'); ta.href = S.user ? (S.user.isAdmin ? '#admin' : '#portal') : '#login';
  ta.innerHTML = S.user ? (S.user.isAdmin ? T('لوحة التحكم', 'Dashboard') : T('بوابتي', 'My portal')) : T('دخول', 'Sign in');
  $('#pkList').innerHTML = pkgs().map(p => '<article class="pc gl' + (p.flag ? ' best' : '') + '"><div><div class="top2"><div><small>' + esc(L(p.cabin)) + '</small><h3>' + esc(L(p.name)) + '</h3>' + (p.flag && L(p.flag) ? '<span class="flag">' + esc(L(p.flag)) + '</span>' : '') + '</div>' + (ILL[p.ill] || ILL.cv) + '</div>' +
    '<p class="for">' + esc(L(p.for)) + '</p><div class="meta"><span>' + T('التسليم', 'Delivery') + '<b>' + (p.k === 'session' ? T('موعد خلال ' + p.days + ' أيام', 'Booked within ' + p.days + ' days') : T(p.days + ' أيام عمل', p.days + ' working days')) + '</b></span>' + (p.revisions ? '<span>' + T('التعديلات', 'Revisions') + '<b>' + p.revisions + '</b></span>' : '') + (p.sessions ? '<span>' + T('جلسات Zoom', 'Zoom sessions') + '<b>' + p.sessions + '</b></span>' : '') + '</div>' +
    '<ul>' + (p.f || []).map(f => '<li>' + esc(L(f)) + '</li>').join('') + '</ul></div>' +
    '<div class="bot"><div class="price"><b>$' + esc(p.usd) + '</b><span>≈ ' + sar(p.usd) + ' ' + T('ر.س', 'SAR') + '</span>' + (p.later && p.later > p.usd ? '<small>' + T('سعر الإطلاق، وبعدها $' + p.later, 'Launch price, then $' + p.later) + '</small>' : '') + '</div>' +
    '<button class="btn ' + (p.flag ? 'b-white' : 'b-ghost') + '" type="button" data-act="order" data-k="' + esc(p.k) + '">' + T('اطلب الآن', 'Order now') + '</button></div></article>').join('');
  const jd = [['سجّل وارفع ملفاتك', 'Sign up and upload'], ['ادفع بأمان', 'Pay securely'], ['محمد يعمل على ملفك', 'Mohammed gets to work'], ['استلم وراجع واطلب التعديل', 'Receive, review, revise'], ['تقدّم بثقة', 'Apply with confidence']];
  $('#journeyList').innerHTML = STAGES.map((s, i) => '<div class="st"><div class="n">' + (i + 1) + '</div><b>' + L(s.n) + '</b><p>' + L(jd[i]) + '</p></div>').join('');
  const h = [T('البوابة', 'Gate'), T('الوجهة', 'Destination'), T('سياسة التوطين', 'Localisation'), T('ملاحظة', 'Note')];
  $('#boardTbl').innerHTML = '<thead><tr>' + h.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + BOARD.map(b => '<tr><td data-l="' + h[0] + '" class="gate">' + b.g + '</td><td data-l="' + h[1] + '"><b>' + L(b.c) + '</b></td><td data-l="' + h[2] + '">' + L(b.p) + '</td><td data-l="' + h[3] + '">' + L(b.n) + '</td></tr>').join('') + '</tbody>';
  const rv = S.reviews || [];
  if (!rv.length) {
    $('#revSum').textContent = T('تظهر هنا آراء العملاء الحقيقيين فقط بعد انتهاء خدمتهم. لا نكتب آراء نيابة عن أحد.', 'Only real client reviews appear here, after their service is complete. We never write reviews on anyone’s behalf.');
    $('#revList').innerHTML = '<div class="empty"><h3>' + T('بانتظار أول رأي', 'Waiting for the first review') + '</h3><p class="note">' + T('كن من أوائل العملاء بسعر الإطلاق، وشارك تجربتك من بوابتك بعد التسليم.', 'Be one of the first clients at launch prices and share your experience from your portal after delivery.') + '</p><a class="btn b-ghost" href="#packages">' + T('شاهد الباقات', 'See packages') + '</a></div>';
  } else {
    const avg = rv.reduce((a, r) => a + (+r.stars || 0), 0) / rv.length;
    $('#revSum').textContent = T('متوسط التقييم ' + avg.toFixed(1) + ' من 5 من ' + rv.length + ' عميل', 'Average ' + avg.toFixed(1) + ' of 5 from ' + rv.length + (rv.length === 1 ? ' client' : ' clients'));
    $('#revList').innerHTML = rv.sort((a, b) => (b.at || 0) - (a.at || 0)).map(r => '<article class="gl"><div class="stars" aria-label="' + (+r.stars) + '/5">' + '★'.repeat(+r.stars || 0) + '<span style="opacity:.25">' + '★'.repeat(5 - (+r.stars || 0)) + '</span></div><p style="margin-top:8px">' + esc(r.text) + '</p><p class="note" style="margin-top:10px">' + esc(r.name) + (r.country ? ' · ' + esc(optLabel(COUNTRIES, r.country)) : '') + (r.pkgName ? ' · ' + esc(L(r.pkgName)) : '') + '</p></article>').join('');
  }
  const p0 = pkgs()[1] || pkgs()[0];
  $('#tourDevice').innerHTML = '<div class="dh"><b>GCB-7Q2K9A · ' + esc(p0 ? L(p0.name) : '') + '</b>' + pill('in_progress') + '</div>' + tracker('in_progress') +
    '<div class="callout" style="margin-top:16px">' + T('محمد يعمل على سيرتك الآن. ستصلك رسالة هنا عند رفع المسودة.', 'Mohammed is working on your CV now. You will get a message here when the draft is uploaded.') + '</div><p class="demo" style="margin-top:10px">' + T('مثال توضيحي من البوابة', 'Illustrative example from the portal') + '</p>';
  if ($('#cv').value.trim() || !$('#atsOut').innerHTML) atsCheck();
}

/* ATS keyword check */
const STOP = new Set('a an the and or of to in on for with as at by from is are be been being will would should can could may must this that these those it its our your you we they their them he she his her who which what when where how all any each other such than then there here into over under about across within without per via etc also more most less very well able ability strong good excellent including include includes required requirements requirement preferred plus minimum least year years experience experienced role position job candidate candidates company team work working looking seeking join apply applicants responsibilities responsible duties key new using use ensure provide support related relevant knowledge skills skill similar field environment based day days time full part ideal opportunity please degree'.split(' '));
const toks = t => t.toLowerCase().replace(/[^a-z0-9؀-ۿ+#.\s-]/g, ' ').split(/\s+/).map(w => w.replace(/^[.\-]+|[.\-]+$/g, '')).filter(Boolean);
const okw = w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w);
function terms(jd) {
  const w = toks(jd), f = new Map(), add = (k, v) => f.set(k, (f.get(k) || 0) + v);
  for (let i = 0; i < w.length; i++) { if (!okw(w[i])) continue; add(w[i], 1); if (w[i + 1] && okw(w[i + 1])) add(w[i] + ' ' + w[i + 1], 1.6); }
  const list = [...f].filter(([k, v]) => k.includes(' ') ? v >= 3.2 : true).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
  const out = []; for (const [k] of list) { if (out.length >= 20) break; if (!k.includes(' ') && out.some(o => o.includes(' ') && o.split(' ').includes(k))) continue; out.push(k); }
  return out;
}
function atsCheck() {
  const cv = $('#cv').value, jd = $('#jd').value, o = $('#atsOut'), list = terms(jd);
  if (cv.trim().length < 40 || list.length < 5) { o.innerHTML = '<h3>' + T('نحتاج نصاً أطول', 'We need more text') + '</h3><p class="note" style="margin-top:8px">' + T('الصق سيرتك كاملة وإعلان وظيفة فيه المهام والمتطلبات.', 'Paste your full CV and a job ad with duties and requirements.') + '</p>'; return; }
  const ct = toks(cv), cs = ' ' + ct.join(' ') + ' ';
  const hit = k => cs.includes(' ' + k + ' ') || (!k.includes(' ') && k.length >= 5 && ct.some(t => t.slice(0, 5) === k.slice(0, 5)));
  const found = list.filter(hit), miss = list.filter(k => !hit(k)), score = Math.round(found.length / list.length * 100), words = ct.length;
  const v = score >= 80 ? T('جاهزة للإقلاع', 'Cleared for take-off') : score >= 50 ? T('تحتاج تحسيناً', 'Needs work') : T('غير جاهزة بعد', 'Not ready yet');
  const okLen = words >= 200 && words <= 900;
  const cks = [[/[\w.+-]+@[\w-]+\.[\w.]+/.test(cv), T('بريد إلكتروني ظاهر', 'Email visible')], [/\+?\d[\d\s-]{7,}\d/.test(cv), T('رقم هاتف ظاهر', 'Phone visible')], [/experience|employment|work history|خبر/i.test(cv), T('قسم الخبرات', 'Experience section')], [/education|degree|bachelor|تعليم|بكالوريوس/i.test(cv), T('قسم التعليم', 'Education section')], [/skills|مهارات/i.test(cv), T('قسم المهارات', 'Skills section')], [okLen, okLen ? T('الطول مناسب (' + words + ' كلمة)', 'Good length (' + words + ' words)') : T('الطول ' + words + ' كلمة، والمناسب 200 إلى 900', words + ' words; aim for 200 to 900')]];
  o.innerHTML = '<div class="score"><b>' + score + '%</b><span style="font-weight:600;font-size:18px">' + v + '</span></div><div class="meter"><span style="width:' + score + '%"></span></div><p class="note">' + T('وُجد ' + found.length + ' من ' + list.length + ' كلمة مفتاحية من الإعلان.', found.length + ' of ' + list.length + ' key terms from the ad found.') + '</p>' +
    '<h4>' + T('ناقصة في سيرتك', 'Missing') + '</h4><div class="chips">' + (miss.length ? miss.map(k => '<span class="chip miss">' + esc(k) + '</span>').join('') : '<span class="note">' + T('لا شيء', 'None') + '</span>') + '</div><h4>' + T('موجودة', 'Found') + '</h4><div class="chips">' + found.map(k => '<span class="chip">' + esc(k) + '</span>').join('') + '</div>' +
    '<ul class="checks">' + cks.map(c => '<li class="' + (c[0] ? '' : 'no') + '">' + c[1] + '</li>').join('') + '</ul><div class="cta" style="margin-top:16px"><a class="btn b-white" href="#register">' + T('أريد سيرة جاهزة للإقلاع', 'Get my CV cleared') + '</a></div><p class="note" style="margin-top:10px">' + T('لا تضف كلمة مفتاحية إلا إذا كانت حقيقية في خبرتك.', 'Only add a keyword if it is genuinely part of your experience.') + '</p>';
}
$('#cv').value = 'Ahmed Hassan — HR Coordinator\nahmed.hassan@email.com | +971 50 555 0123 | Dubai\n\nEXPERIENCE\nHR Assistant, Retail Company, Riyadh (2023–2025)\n- Helped hire store staff and arranged candidate meetings\n- Maintained employee files and onboarding documents\n- Prepared offer letters and supported payroll data entry in Excel\n\nEDUCATION\nBachelor of Business Administration, Human Resource Management\n\nSKILLS\nRecruitment, onboarding, Microsoft Excel, employee records, Arabic and English';
$('#jd').value = 'HR Coordinator — Dubai\nWe are looking for an HR Coordinator to support recruitment, onboarding and employee relations.\nResponsibilities: coordinate recruitment and interview scheduling; manage onboarding and visa processing for new joiners; maintain employee records in the HRIS; support payroll and leave management; prepare HR reports in Excel; handle employee relations queries.\nRequirements: bachelor degree in HR or business administration; 2+ years HR experience in the UAE or GCC; knowledge of UAE labour law; strong Excel and HR reporting skills; fluent English and Arabic.';

/* =========================== router =========================== */
const LANDING = ['', 'top', 'portal-tour', 'after', 'check', 'packages', 'journey', 'board', 'about', 'reviews', 'faq', 'privacy'];
function clearSubs() { S.unsub.forEach(f => { try { f(); } catch (e) {} }); S.unsub = []; }
function showSite(h) {
  $('#app').classList.add('hidden'); $('#site').classList.remove('hidden'); document.body.classList.remove('app-mode');
  if (h) { const el = document.getElementById(h); if (el) requestAnimationFrame(() => el.scrollIntoView()); }
}
function showApp() { $('#site').classList.add('hidden'); $('#app').classList.remove('hidden'); document.body.classList.add('app-mode'); $('#nbox').classList.remove('open'); }
async function route() {
  if (!S.ready) return;
  clearSubs();
  const h = decodeURIComponent((location.hash || '').slice(1)); S.route = h;
  if (LANDING.includes(h)) { showSite(h); return; }
  showApp(); window.scrollTo(0, 0);
  if (['login', 'register', 'reset'].includes(h)) { if (S.user) { location.hash = S.after || (S.user.isAdmin ? 'admin' : 'portal'); S.after = ''; return; } return renderAuth(h); }
  if (!S.user) { S.after = h; location.hash = 'login'; return; }
  if (h.startsWith('admin')) { if (!S.user.isAdmin) { location.hash = 'portal'; return; } return renderAdmin(h); }
  return renderPortal(h);
}

/* =========================== app shell =========================== */
function shell(o) {
  const admin = !!o.admin, u = S.user;
  const unreadC = S.orders.reduce((a, x) => a + (x.unreadClient || 0), 0), unreadA = S.orders.reduce((a, x) => a + (x.unreadAdmin || 0), 0), pend = (S.reviews || []).filter(r => r.status === 'pending').length;
  const items = admin ? [['admin', 'chart', ['نظرة عامة', 'Overview']], ['admin-orders', 'list', ['الطلبات', 'Orders'], unreadA], ['admin-clients', 'users', ['العملاء', 'Clients']], ['admin-reviews', 'star', ['الآراء', 'Reviews'], pend], ['admin-settings', 'gear', ['إعدادات الموقع', 'Site settings']]]
    : [['portal', 'home', ['الرئيسية', 'Home']], ['new', 'plus', ['طلب جديد', 'New order']], ['orders', 'list', ['طلباتي', 'My orders'], unreadC], ['profile', 'user', ['ملفي', 'Profile']]];
  const on = k => o.active === k ? ' on' : '';
  const cnt = n => n ? '<span class="cnt">' + n + '</span>' : '';
  const nav = items.map(i => '<a href="#' + i[0] + '" class="' + on(i[0]) + '">' + icon(i[1]) + '<span>' + L(i[2]) + '</span>' + cnt(i[3]) + '</a>').join('');
  const demo = MODE === 'demo' ? '<div class="callout warn" style="margin-bottom:18px">' + T('وضع تجريبي: كل البيانات محفوظة في هذا المتصفح فقط، والدفع محاكاة. اربط Firebase في ملف config.js لتشغيل المنصة فعلياً.', 'Demo mode: all data stays in this browser and payment is simulated. Connect Firebase in config.js to run the platform for real.') + '</div>' : '';
  $('#app').innerHTML = '<div class="shell"><aside class="side"><a class="brand" href="#top"><i>M</i><span>' + T('بوابة العملاء', 'Client portal') + '</span></a>' + nav +
    (u.isAdmin ? (admin ? '<a href="#portal">' + icon('home') + '<span>' + T('عرض البوابة كعميل', 'View as client') + '</span></a>' : '<a href="#admin">' + icon('chart') + '<span>' + T('لوحة التحكم', 'Dashboard') + '</span></a>') : '') +
    '<div class="sp"></div><a href="#top">' + icon('site') + '<span>' + T('الموقع', 'Website') + '</span></a><button class="lk" type="button" data-act="lang">' + icon('lang') + '<span>' + (S.lang === 'ar' ? 'English' : 'العربية') + '</span></button>' +
    '<div class="who"><b>' + esc((S.profile && S.profile.name) || u.name || T('مستخدم', 'User')) + '</b>' + esc(u.email || '') + '</div><button class="lk" type="button" data-act="signout">' + icon('out') + '<span>' + T('تسجيل الخروج', 'Sign out') + '</span></button></aside>' +
    '<div><div class="mtop"><a class="brand" href="#top"><i>M</i><span>' + T('البوابة', 'Portal') + '</span></a><div class="row"><button class="ab sm line" type="button" data-act="lang">' + (S.lang === 'ar' ? 'EN' : 'ع') + '</button><button class="ab sm line" type="button" data-act="signout" aria-label="Sign out">' + icon('out') + '</button></div></div>' +
    '<main class="main">' + demo + '<div class="mhead"><div><h1>' + o.title + '</h1>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div><div class="row">' + (o.actions || '') + '</div></div><div id="view">' + o.body + '</div></main></div></div>' +
    '<nav class="tabbar">' + items.map(i => '<a href="#' + i[0] + '" class="' + on(i[0]) + '">' + icon(i[1]) + '<span>' + L(i[2]) + '</span>' + cnt(i[3]) + '</a>').join('') + '</nav>';
}
const loading = () => { $('#app').innerHTML = '<div class="center"><span class="spin"></span><span>' + T('جارٍ التحميل…', 'Loading…') + '</span></div>'; };

/* =========================== auth =========================== */
function renderAuth(mode) {
  const reg = mode === 'register', reset = mode === 'reset';
  const gIcon = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  const form = reset
    ? '<form data-form="reset"><div class="fld"><label for="ae">' + T('البريد الإلكتروني', 'Email') + '</label><input class="in" id="ae" name="email" type="email" autocomplete="email" required dir="ltr"></div><button class="ab pri" style="width:100%;margin-top:18px" type="submit">' + T('أرسل رابط إعادة التعيين', 'Send reset link') + '</button><div class="msgout"></div><p style="margin-top:16px"><a href="#login">' + T('العودة لتسجيل الدخول', 'Back to sign in') + '</a></p></form>'
    : '<div class="seg"><button type="button" class="' + (reg ? '' : 'on') + '" data-act="go" data-to="login">' + T('تسجيل الدخول', 'Sign in') + '</button><button type="button" class="' + (reg ? 'on' : '') + '" data-act="go" data-to="register">' + T('حساب جديد', 'Create account') + '</button></div>' +
      '<button class="ab gbtn" type="button" data-act="google">' + gIcon + T('المتابعة بحساب Google', 'Continue with Google') + '</button><div class="or">' + T('أو بالبريد الإلكتروني', 'or with email') + '</div>' +
      '<form data-form="' + (reg ? 'register' : 'login') + '">' +
      (reg ? '<div class="fld"><label for="an">' + T('الاسم الكامل', 'Full name') + '</label><input class="in" id="an" name="name" autocomplete="name" required></div>' : '') +
      '<div class="fld"><label for="ae">' + T('البريد الإلكتروني', 'Email') + '</label><input class="in" id="ae" name="email" type="email" autocomplete="email" required dir="ltr"></div>' +
      '<div class="fld"><label for="ap">' + T('كلمة المرور', 'Password') + '</label><input class="in" id="ap" name="pw" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" minlength="' + (reg ? 8 : 1) + '" required dir="ltr"></div>' +
      (reg ? '<div class="cols2"><div class="fld"><label for="aph">' + T('رقم واتساب', 'WhatsApp number') + '</label><input class="in" id="aph" name="phone" type="tel" autocomplete="tel" placeholder="+9665…" dir="ltr" required></div><div class="fld"><label for="ac">' + T('دولتك المستهدفة', 'Target country') + '</label><select class="in" id="ac" name="country">' + opts(COUNTRIES, 'sa') + '</select></div></div>' +
        '<label class="chk"><input type="checkbox" name="agree" required><span>' + T('أوافق على <a href="#privacy" target="_blank">سياسة الخصوصية وشروط الخدمة</a>، وأفهم أن الخدمة لا تضمن الحصول على وظيفة.', 'I agree to the <a href="#privacy" target="_blank">privacy policy and terms</a>, and I understand the service does not guarantee a job.') + '</span></label>' : '') +
      '<button class="ab pri" style="width:100%;margin-top:18px" type="submit">' + (reg ? T('إنشاء الحساب', 'Create account') : T('دخول', 'Sign in')) + '</button><div class="msgout"></div>' +
      (reg ? '' : '<p style="margin-top:14px;font-size:14px"><a href="#reset">' + T('نسيت كلمة المرور؟', 'Forgot password?') + '</a></p>') + '</form>';
  const demo = MODE === 'demo' ? '<div class="demo-box">' + T('وضع تجريبي للمعاينة: لا يتصل بحسابات حقيقية. جرّب المنصة كعميل أو كمدير.', 'Preview demo: no real accounts. Try the platform as a client or as the admin.') + '<div class="row"><button class="ab sm dark" type="button" data-act="google">' + T('دخول تجريبي كعميل', 'Demo client') + '</button><button class="ab sm line" type="button" data-act="demo-admin">' + T('دخول تجريبي كمدير', 'Demo admin') + '</button></div></div>' : '';
  $('#app').innerHTML = '<div class="auth"><div class="art"><a class="brand" href="#top" style="color:#fff"><i>M</i><span>' + T('محمد عبد الماجد إبراهيم', 'Mohammed Abdelmagid Ibrahim') + '</span></a><div><div class="ph" role="img" aria-label="Mohammed"></div><h2>' + T('بوابتك إلى وظيفة في الخليج', 'Your gateway to a Gulf job') + '</h2><p>' + T('حساب واحد لطلب الخدمة، ورفع ملفاتك، والدفع، ومتابعة طلبك والتواصل مع محمد مباشرة.', 'One account to order, upload your files, pay, track your order and talk to Mohammed directly.') + '</p></div><ul><li>' + T('رفع آمن للسيرة الذاتية والمستندات', 'Secure CV and document uploads') + '</li><li>' + (CARDS() ? T('دفع بالبطاقة أو PayPal', 'Pay by card or PayPal') : T('دفع آمن عبر PayPal', 'Secure payment via PayPal')) + '</li><li>' + T('تتبع حالة الطلب لحظة بلحظة', 'Live order tracking') + '</li><li>' + T('محادثة واستلام الملفات وطلب التعديل', 'Chat, downloads and revisions') + '</li></ul></div>' +
    '<div class="frm"><div class="box"><div class="row" style="justify-content:space-between"><h1 style="font-size:28px">' + (reset ? T('إعادة تعيين كلمة المرور', 'Reset password') : reg ? T('أنشئ حسابك', 'Create your account') : T('أهلاً بعودتك', 'Welcome back')) + '</h1><button class="ab sm line" type="button" data-act="lang">' + (S.lang === 'ar' ? 'EN' : 'ع') + '</button></div>' + form + demo + '</div></div></div>';
}

/* =========================== portal =========================== */
async function loadMyOrders() { S.orders = (await api.listMyOrders(S.user.uid)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); }
async function renderPortal(h) {
  loading();
  try { await loadMyOrders(); } catch (e) { S.orders = []; }
  if (h === 'portal') return portalHome();
  if (h === 'new') return portalNew();
  if (h === 'orders') return portalOrders();
  if (h === 'profile') return portalProfile();
  if (h.startsWith('order-')) return orderView(h.slice(6), false);
  location.hash = 'portal';
}
function orderCard(o, admin) {
  const unread = admin ? o.unreadAdmin : o.unreadClient;
  return '<a class="oc" href="#' + (admin ? 'admin-order-' : 'order-') + esc(o.id) + '"><div><b>' + esc(L(o.pkg && o.pkg.name)) + '</b><div class="m">' + shortId(o.id) + ' · ' + fmtD(o.createdAt) + ' · $' + esc(o.pkg && o.pkg.usd) + (admin ? ' · ' + esc(o.clientName || o.clientEmail) : '') + '</div></div><div class="row">' + (unread ? '<span class="cnt">' + unread + '</span>' : '') + pill(o.status) + '</div></a>';
}
function portalHome() {
  const active = S.orders.find(o => !['completed', 'cancelled'].includes(o.status));
  const noPhone = S.profile && !S.profile.phone;
  const verify = MODE === 'firebase' && S.user.provider === 'password' && !S.user.emailVerified ? '<div class="callout" style="margin-bottom:16px">' + T('تحقق من بريدك الإلكتروني لتفعيل حسابك.', 'Please verify your email address.') + ' <button class="ab sm line" type="button" data-act="resend">' + T('إعادة الإرسال', 'Resend') + '</button></div>' : '';
  let body = verify + (noPhone ? '<div class="callout warn" style="margin-bottom:16px">' + T('أضف رقم واتساب في ملفك ليتمكن محمد من التواصل معك.', 'Add your WhatsApp number to your profile so Mohammed can reach you.') + ' <a href="#profile">' + T('أكمل ملفك', 'Complete profile') + '</a></div>' : '');
  if (active) body += '<div class="card"><div class="row" style="justify-content:space-between"><div><h3>' + esc(L(active.pkg.name)) + '</h3><p class="sub">' + shortId(active.id) + ' · ' + fmtD(active.createdAt) + '</p></div>' + pill(active.status) + '</div>' + tracker(active.status) + '<div class="row" style="margin-top:18px"><a class="ab pri" href="#order-' + esc(active.id) + '">' + (active.status === 'awaiting_payment' ? T('أكمل الدفع', 'Complete payment') : T('افتح الطلب', 'Open order')) + '</a>' + (active.unreadClient ? '<span class="pill s-revision">' + active.unreadClient + ' ' + T('رسالة جديدة', 'new message(s)') + '</span>' : '') + '</div></div>';
  else body += '<div class="card" style="text-align:center;padding:36px 20px"><h3 style="font-size:22px">' + T('ابدأ رحلتك الأولى', 'Start your first journey') + '</h3><p class="sub" style="margin:8px auto 18px;max-width:46ch">' + T('اختر الباقة، وارفع سيرتك الحالية، ودع الباقي علينا.', 'Pick a package, upload your current CV, and leave the rest to us.') + '</p><a class="ab pri" href="#new">' + icon('plus') + T('طلب جديد', 'New order') + '</a></div>';
  const rest = S.orders.filter(o => o !== active).slice(0, 4);
  if (rest.length) body += '<div class="card"><h3>' + T('طلباتك السابقة', 'Your other orders') + '</h3><div class="olist" style="margin-top:12px">' + rest.map(o => orderCard(o)).join('') + '</div></div>';
  body += '<div class="card"><h3>' + T('تحتاج مساعدة؟', 'Need help?') + '</h3><p class="sub">' + T('راسل محمد مباشرة.', 'Message Mohammed directly.') + '</p><div class="row" style="margin-top:12px"><a class="ab line" href="' + esc(wa(T('مرحباً محمد، لدي سؤال عن البوابة.', 'Hello Mohammed, I have a question about the portal.'))) + '">WhatsApp</a><a class="ab line" href="mailto:' + esc(S.settings.email) + '" dir="ltr">' + esc(S.settings.email) + '</a></div></div>';
  shell({ active: 'portal', title: T('أهلاً، ', 'Hi, ') + esc(firstName() || T('بك', 'there')), sub: T('هذه بوابتك لمتابعة طلباتك.', 'This is your portal to follow your orders.'), actions: '<a class="ab pri" href="#new">' + icon('plus') + T('طلب جديد', 'New order') + '</a>', body });
}
function portalOrders() {
  shell({ active: 'orders', title: T('طلباتي', 'My orders'), actions: '<a class="ab pri" href="#new">' + icon('plus') + T('طلب جديد', 'New order') + '</a>', body: S.orders.length ? '<div class="olist">' + S.orders.map(o => orderCard(o)).join('') + '</div>' : '<div class="card"><p class="sub">' + T('لا توجد طلبات بعد.', 'No orders yet.') + '</p></div>' });
}
function portalProfile() {
  const p = S.profile || {};
  shell({ active: 'profile', title: T('ملفي', 'My profile'), body: '<div class="card" style="max-width:640px"><form data-form="profile"><div class="fld"><label for="pn">' + T('الاسم الكامل', 'Full name') + '</label><input class="in" id="pn" name="name" value="' + esc(p.name || '') + '" required></div><div class="fld"><label>' + T('البريد الإلكتروني', 'Email') + '</label><input class="in" value="' + esc(S.user.email) + '" disabled dir="ltr"></div><div class="cols2"><div class="fld"><label for="pp">' + T('رقم واتساب', 'WhatsApp number') + '</label><input class="in" id="pp" name="phone" type="tel" value="' + esc(p.phone || '') + '" dir="ltr" placeholder="+9665…"></div><div class="fld"><label for="pc">' + T('دولتك المستهدفة', 'Target country') + '</label><select class="in" id="pc" name="country">' + opts(COUNTRIES, p.country || 'sa') + '</select></div></div><div class="row" style="margin-top:18px"><button class="ab pri" type="submit">' + T('حفظ', 'Save') + '</button></div><div class="msgout"></div></form></div>' +
    '<div class="card" style="max-width:640px"><h3>' + T('بياناتك', 'Your data') + '</h3><p class="sub" style="margin-top:6px">' + T('لطلب حذف حسابك وملفاتك راسلنا، وسنحذفها خلال 7 أيام.', 'To delete your account and files, message us and we will remove them within 7 days.') + '</p><div class="row" style="margin-top:12px"><a class="ab line" href="' + esc(wa(T('مرحباً، أريد حذف حسابي وبياناتي من البوابة. بريدي: ', 'Hello, I want my portal account and data deleted. My email: ') + S.user.email)) + '">' + T('طلب حذف البيانات', 'Request data deletion') + '</a><button class="ab bad" type="button" data-act="signout">' + T('تسجيل الخروج', 'Sign out') + '</button></div></div>' });
}

/* ---- new order wizard ---- */
function portalNew() {
  if (!S.wiz) { let k = null; try { k = sessionStorage.getItem('gcb-pick'); sessionStorage.removeItem('gcb-pick'); } catch (e) {} S.wiz = { step: 1, k: k && pkgBy(k) ? k : null, d: { country: (S.profile && S.profile.country) || 'sa', level: 'junior', roles: '', cvlang: 'en', linkedin: '', notes: '', time: '' }, files: [], agree: false }; }
  const w = S.wiz, st = ['الباقة', 'التفاصيل', 'الملفات'].map((x, i) => [x, ['Package', 'Details', 'Files'][i]]);
  const steps = '<div class="steps">' + st.map((s, i) => '<span class="' + (w.step === i + 1 ? 'on' : w.step > i + 1 ? 'dn' : '') + '"><i>' + (w.step > i + 1 ? '✓' : i + 1) + '</i>' + L(s) + '</span>').join('') + '<span><i>4</i>' + T('الدفع', 'Payment') + '</span></div>';
  let body = steps;
  if (w.step === 1) {
    body += '<form data-form="wiz1"><div class="pickgrid">' + pkgs().map(p => '<label class="pick"><input type="radio" name="k" value="' + esc(p.k) + '"' + (w.k === p.k ? ' checked' : '') + ' required><b>' + esc(L(p.name)) + '</b><div class="p">$' + esc(p.usd) + ' <small>≈ ' + sar(p.usd) + ' ' + T('ر.س', 'SAR') + '</small></div><ul>' + (p.f || []).slice(0, 3).map(f => '<li>' + esc(L(f)) + '</li>').join('') + '</ul></label>').join('') + '</div><div class="row" style="margin-top:18px"><button class="ab pri" type="submit">' + T('التالي', 'Next') + '</button></div><div class="msgout"></div></form>';
  } else if (w.step === 2) {
    const p = pkgBy(w.k), d = w.d;
    body += '<div class="card"><form data-form="wiz2"><p class="sub">' + T('الباقة المختارة: ', 'Selected: ') + '<b>' + esc(L(p.name)) + '</b> · ' + money(p.usd) + '</p><div class="cols2"><div class="fld"><label for="wc">' + T('الدولة المستهدفة', 'Target country') + '</label><select class="in" id="wc" name="country">' + opts(COUNTRIES, d.country) + '</select></div><div class="fld"><label for="wl">' + T('مستوى خبرتك', 'Experience level') + '</label><select class="in" id="wl" name="level">' + opts(LEVELS, d.level) + '</select></div></div>' +
      '<div class="fld"><label for="wr">' + T('الوظائف التي تستهدفها', 'Target job titles') + '</label><input class="in" id="wr" name="roles" value="' + esc(d.roles) + '" placeholder="' + T('مثال: منسق موارد بشرية، أخصائي استقطاب', 'e.g. HR Coordinator, Recruiter') + '" required></div>' +
      '<div class="cols2"><div class="fld"><label for="wg">' + T('لغة السيرة الذاتية', 'CV language') + '</label><select class="in" id="wg" name="cvlang">' + opts(CVLANG, d.cvlang) + '</select></div><div class="fld"><label for="wi">' + T('رابط LinkedIn (اختياري)', 'LinkedIn URL (optional)') + '</label><input class="in" id="wi" name="linkedin" type="url" value="' + esc(d.linkedin) + '" dir="ltr" placeholder="https://linkedin.com/in/…"></div></div>' +
      (p.sessions ? '<div class="fld"><label for="wt">' + T('الأوقات المناسبة لجلسة Zoom (بتوقيتك)', 'Good times for your Zoom session (your time zone)') + '</label><input class="in" id="wt" name="time" value="' + esc(d.time) + '" placeholder="' + T('مثال: الأحد أو الإثنين مساءً', 'e.g. Sunday or Monday evening') + '"></div>' : '') +
      '<div class="fld"><label for="wn">' + T('أي شيء يجب أن يعرفه محمد؟', 'Anything Mohammed should know?') + '</label><textarea class="in" id="wn" name="notes" placeholder="' + T('مثال: أريد الانتقال من الضيافة إلى الموارد البشرية، عندي مقابلة يوم 15…', 'e.g. moving from hospitality to HR, interview on the 15th…') + '">' + esc(d.notes) + '</textarea></div>' +
      '<div class="row" style="margin-top:18px"><button class="ab line" type="button" data-act="wiz-back">' + T('السابق', 'Back') + '</button><button class="ab pri" type="submit">' + T('التالي', 'Next') + '</button></div></form></div>';
  } else {
    const p = pkgBy(w.k), needCv = p.k !== 'session';
    body += '<div class="card"><form data-form="wiz3"><h3>' + T('ارفع ملفاتك', 'Upload your files') + '</h3><p class="sub">' + (needCv ? T('سيرتك الحالية مطلوبة. وأضف إعلانات الوظائف التي تستهدفها أو أي شهادات تفيد.', 'Your current CV is required. Add target job ads or certificates that help.') : T('اختياري: سيرتك الحالية أو أي ملف تريد مناقشته في الجلسة.', 'Optional: your current CV or anything to discuss in the session.')) + '</p>' +
      '<label class="drop" data-drop="wiz"><input type="file" data-upload="wiz" multiple hidden accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg">' + icon('up') + '<b>' + T('اسحب الملفات هنا أو اضغط للاختيار', 'Drag files here or tap to choose') + '</b><span class="note">PDF · Word · ' + T('صور', 'images') + ' · ' + T('حتى ', 'up to ') + CONFIG.maxUploadMB + ' MB</span></label>' +
      '<div class="files">' + w.files.map((f, i) => '<div class="file"><span class="fi">' + esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase()) + '</span><div><b>' + esc(f.name) + '</b><span>' + kb(f.size) + '</span><div class="prog hidden" data-prog="' + i + '"><i style="width:0"></i></div></div><button class="ab sm line" type="button" data-act="wiz-rm" data-i="' + i + '" aria-label="Remove">' + icon('trash') + '</button></div>').join('') + '</div>' +
      '<div class="callout" style="margin-top:16px"><b>' + esc(L(p.name)) + '</b> · ' + money(p.usd) + '<br>' + T('بعد الإرسال تنتقل لصفحة طلبك لإتمام الدفع ', 'After submitting you go to your order page to pay ') + PAYBY() + '.' + '</div>' +
      '<label class="chk"><input type="checkbox" name="agree"' + (w.agree ? ' checked' : '') + ' required><span>' + T('أؤكد أن المعلومات والملفات صحيحة وتخصني، وأوافق على سياسة الاسترداد: استرداد كامل قبل بدء العمل.', 'I confirm the information and files are accurate and mine, and I accept the refund policy: full refund before work starts.') + '</span></label>' +
      '<div class="row" style="margin-top:18px"><button class="ab line" type="button" data-act="wiz-back">' + T('السابق', 'Back') + '</button><button class="ab pri" type="submit" id="wizSubmit">' + T('إرسال الطلب والانتقال للدفع', 'Submit and go to payment') + '</button></div><div class="msgout"></div></form></div>';
  }
  shell({ active: 'new', title: T('طلب جديد', 'New order'), sub: T('ثلاث خطوات قصيرة.', 'Three short steps.'), body });
}
function addWizFiles(list) {
  const max = CONFIG.maxUploadMB * 1048576, bad = [];
  Array.from(list).forEach(f => { if (f.size > max) bad.push(f.name); else if (S.wiz.files.length < 10) S.wiz.files.push(f); });
  portalNew(); if (bad.length) toast(T('ملفات أكبر من الحد: ', 'Too large: ') + bad.join(', '));
}
async function submitWizard(form) {
  const w = S.wiz, p = pkgBy(w.k), out = form.querySelector('.msgout');
  if (p.k !== 'session' && !w.files.length) { out.innerHTML = '<p class="err">' + T('ارفع سيرتك الذاتية الحالية أولاً.', 'Please upload your current CV first.') + '</p>'; return; }
  const btn = $('#wizSubmit'); btn.disabled = true; btn.textContent = T('جارٍ الإرسال…', 'Submitting…');
  try {
    const order = { uid: S.user.uid, clientName: (S.profile && S.profile.name) || S.user.name || '', clientEmail: S.user.email || '', clientPhone: (S.profile && S.profile.phone) || '', clientCountry: w.d.country,
      pkg: { k: p.k, name: p.name, usd: +p.usd, revisions: +p.revisions || 0, days: +p.days || 0, sessions: +p.sessions || 0 }, details: Object.assign({}, w.d), status: 'awaiting_payment', payment: { status: 'unpaid' }, paymentConfirmed: false,
      files: [], deliverables: [], revisionsUsed: 0, reviewed: false, unreadAdmin: 1, unreadClient: 0, timeline: [{ s: 'awaiting_payment', at: now() }], lastMessage: '' };
    const id = await api.createOrder(order), metas = [];
    for (let i = 0; i < w.files.length; i++) {
      const f = w.files[i], bar = $('[data-prog="' + i + '"]'); if (bar) bar.classList.remove('hidden');
      const m = await api.upload('clients/' + S.user.uid + '/' + id + '/' + now() + '-' + safeName(f.name), f, pc => { if (bar) bar.firstChild.style.width = pc + '%'; });
      m.by = 'client'; m.kind = 'doc'; metas.push(m);
    }
    if (metas.length) await api.updateOrder(id, { files: metas });
    S.wiz = null; toast(T('تم إرسال طلبك.', 'Your order was submitted.')); location.hash = 'order-' + id;
  } catch (e) { console.error(e); btn.disabled = false; btn.textContent = T('إرسال الطلب والانتقال للدفع', 'Submit and go to payment'); out.innerHTML = '<p class="err">' + errMsg(e) + '</p>'; }
}

/* ---- order view (client & admin) ---- */
function fileRow(f, tag) {
  return '<div class="file"><span class="fi">' + esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase()) + '</span><div><b>' + esc(f.name) + '</b><span>' + (tag ? tag + ' · ' : '') + kb(f.size || 0) + ' · ' + fmtD(f.at) + '</span></div><a class="ab sm line" data-file="' + esc(f.path) + '" target="_blank" rel="noopener" aria-label="Download">' + icon('down') + '</a></div>';
}
// Files are fetched only when clicked (and cached), so opening an order stays fast
const urlCache = new Map();
function resolveFiles() { $$('[data-file]').forEach(a => { const u = urlCache.get(a.dataset.file); if (u) { a.href = u.url; a.setAttribute('download', u.name); } else a.setAttribute('href', '#'); }); }
document.addEventListener('click', async e => {
  const a = e.target.closest('a[data-file]'); if (!a) return;
  if (urlCache.has(a.dataset.file)) return;
  e.preventDefault();
  const o = S.cur && S.cur.o; if (!o) return;
  const f = (o.files || []).concat(o.deliverables || []).find(x => x.path === a.dataset.file); if (!f) return;
  toast(T('جارٍ تجهيز الملف…', 'Preparing the file…'));
  const url = await api.fileUrl(f);
  if (!url) { toast(MODE === 'demo' ? T('الملفات الكبيرة لا تُحفظ في الوضع التجريبي.', 'Large files are not stored in demo mode.') : T('تعذر تحميل الملف. حاول مرة أخرى.', 'Could not load the file. Please try again.')); return; }
  urlCache.set(f.path, { url, name: f.name });
  const t = document.createElement('a'); t.href = url; t.download = f.name; t.target = '_blank'; t.rel = 'noopener'; document.body.appendChild(t); t.click(); t.remove();
  a.href = url; a.setAttribute('download', f.name);
});
function msgsHTML(list, admin) {
  if (!list.length) return '<p class="sub">' + T('لا توجد رسائل بعد. اكتب أي سؤال هنا.', 'No messages yet. Ask anything here.') + '</p>';
  return list.map(m => { const mine = admin ? m.by === 'admin' : m.by === 'client'; return '<div class="bub ' + (mine ? 'me' : 'them') + '" dir="auto">' + esc(m.text) + '<small>' + (m.by === 'admin' ? T('محمد', 'Mohammed') : esc(m.name || T('العميل', 'Client'))) + ' · ' + fmtDT(m.at) + '</small></div>'; }).join('');
}
function orderView(id, admin) {
  let first = true, cur = null, msgs = [], notes = null;
  const draw = () => {
    const o = cur; if (!o) { shell({ admin, active: admin ? 'admin-orders' : 'orders', title: T('الطلب غير موجود', 'Order not found'), body: '<div class="card"><a href="#' + (admin ? 'admin-orders' : 'orders') + '">' + T('العودة للطلبات', 'Back to orders') + '</a></div>' }); return; }
    const scroll = $('.msgs') ? $('.msgs').scrollTop : null, draft = $('#mtext') ? $('#mtext').value : '';
    const p = o.pkg || {}, revLeft = Math.max(0, (p.revisions || 0) - (o.revisionsUsed || 0));
    const L1 = [], R1 = [];
    L1.push('<div class="card"><div class="row" style="justify-content:space-between"><div><h3>' + esc(L(p.name)) + '</h3><p class="sub">' + shortId(o.id) + ' · ' + fmtD(o.createdAt) + (admin ? ' · ' + esc(o.clientName) : '') + '</p></div>' + pill(o.status) + '</div>' + tracker(o.status) + '</div>');
    if (admin) L1.push(adminControls(o));
    else {
      if (o.status === 'awaiting_payment') L1.push(payCard(o));
      if (o.status === 'payment_review') L1.push('<div class="card"><h3>' + T('استلمنا دفعتك', 'Payment received') + '</h3><p class="sub" style="margin-top:6px">' + T('محمد يتحقق من الدفع الآن، وسيبدأ العمل فور التأكيد.', 'Mohammed is verifying the payment and will start as soon as it is confirmed.') + '</p></div>');
      if (o.status === 'delivered') L1.push('<div class="card"><h3>' + T('ملفاتك جاهزة', 'Your files are ready') + '</h3><p class="sub" style="margin-top:6px">' + T('راجع الملفات في قسم "من محمد". إذا كانت مناسبة اعتمدها، أو اطلب تعديلاً.', 'Review the files under "From Mohammed". Approve them, or request a revision.') + ' ' + T('التعديلات المتبقية: ', 'Revisions left: ') + revLeft + '</p><div class="row" style="margin-top:14px"><button class="ab okb" type="button" data-act="approve">' + icon('check') + T('اعتماد وإنهاء الطلب', 'Approve and complete') + '</button>' + (revLeft ? '<button class="ab line" type="button" data-act="show-rev">' + T('طلب تعديل', 'Request revision') + '</button>' : '') + '</div><form data-form="revision" class="hidden" id="revForm"><div class="fld"><label for="rn">' + T('ما الذي تريد تعديله؟', 'What should change?') + '</label><textarea class="in" id="rn" name="note" required></textarea></div><button class="ab pri" type="submit" style="margin-top:12px">' + T('إرسال طلب التعديل', 'Send revision request') + '</button></form></div>');
      if (o.status === 'completed' && !o.reviewed) L1.push('<div class="card"><h3>' + T('كيف كانت تجربتك؟', 'How was your experience?') + '</h3><form data-form="review"><div class="stars-in" style="margin-top:10px">' + [5, 4, 3, 2, 1].map(n => '<input type="radio" name="stars" id="st' + n + '" value="' + n + '"><label for="st' + n + '" title="' + n + '">★</label>').join('') + '</div><div class="fld"><label for="rt">' + T('رأيك', 'Your review') + '</label><textarea class="in" id="rt" name="text" required></textarea></div><label class="chk"><input type="checkbox" name="ok"><span>' + T('أوافق على نشر رأيي على الموقع باسمي الأول ودولتي.', 'I agree to publish my review with my first name and country.') + '</span></label><button class="ab pri" type="submit" style="margin-top:14px">' + T('إرسال الرأي', 'Submit review') + '</button><div class="msgout"></div></form></div>');
      if (o.status === 'completed' && o.reviewed) L1.push('<div class="card"><h3>' + T('شكراً لك!', 'Thank you!') + '</h3><p class="sub">' + T('وصل رأيك، ويظهر على الموقع بعد مراجعته.', 'Your review was received and appears on the site after review.') + '</p></div>');
    }
    L1.push('<div class="card"><h3>' + T('الرسائل', 'Messages') + '</h3><div class="msgs" style="margin-top:12px">' + msgsHTML(msgs, admin) + '</div><form class="msgform" data-form="msg"><input class="in" id="mtext" name="text" autocomplete="off" dir="auto" placeholder="' + T('اكتب رسالتك…', 'Write a message…') + '" required><button class="ab pri" type="submit">' + T('إرسال', 'Send') + '</button></form></div>');
    if (admin) {
      R1.push('<div class="card"><h3>' + T('العميل', 'Client') + '</h3><dl class="kv"><dt>' + T('الاسم', 'Name') + '</dt><dd>' + esc(o.clientName) + '</dd><dt>' + T('البريد', 'Email') + '</dt><dd><a href="mailto:' + esc(o.clientEmail) + '">' + esc(o.clientEmail) + '</a></dd><dt>' + T('واتساب', 'WhatsApp') + '</dt><dd>' + (o.clientPhone ? '<a href="' + esc(wa(T('مرحباً ', 'Hello ') + (o.clientName || '') + T('، بخصوص طلبك ', ', about your order ') + shortId(o.id), o.clientPhone)) + '" dir="ltr">' + esc(o.clientPhone) + '</a>' : '—') + '</dd></dl></div>');
      R1.push('<div class="card"><h3>' + T('الدفع', 'Payment') + '</h3><dl class="kv"><dt>' + T('المبلغ', 'Amount') + '</dt><dd>' + money(p.usd) + '</dd><dt>' + T('الطريقة', 'Method') + '</dt><dd>' + esc(((o.payment || {}).method) || '—') + '</dd><dt>' + T('الحالة', 'Status') + '</dt><dd>' + (o.paymentConfirmed ? '<span class="pill s-completed">' + T('مؤكد', 'Confirmed') + '</span>' : esc(((o.payment || {}).status) || 'unpaid')) + '</dd>' + ((o.payment || {}).ref ? '<dt>' + T('المرجع', 'Reference') + '</dt><dd dir="ltr">' + esc(o.payment.ref) + '</dd>' : '') + ((o.payment || {}).payer ? '<dt>' + T('الدافع', 'Payer') + '</dt><dd dir="ltr">' + esc(o.payment.payer) + '</dd>' : '') + '</dl></div>');
    }
    const dl = o.deliverables || [], mine = o.files || [];
    R1.push('<div class="card"><h3>' + T('من محمد', 'From Mohammed') + '</h3>' + (dl.length ? '<div class="files">' + dl.map(f => fileRow(f)).join('') + '</div>' : '<p class="sub" style="margin-top:6px">' + T('ستظهر ملفاتك النهائية هنا.', 'Your final files will appear here.') + '</p>') + '</div>');
    R1.push('<div class="card"><h3>' + (admin ? T('ملفات العميل', 'Client files') : T('ملفاتك', 'Your files')) + '</h3>' + (mine.length ? '<div class="files">' + mine.map(f => fileRow(f, f.kind === 'receipt' ? T('إيصال', 'Receipt') : '')).join('') + '</div>' : '<p class="sub" style="margin-top:6px">' + T('لا توجد ملفات.', 'No files.') + '</p>') +
      (!admin && o.status !== 'cancelled' ? '<label class="drop" style="padding:16px"><input type="file" data-upload="more" multiple hidden accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg">' + icon('up') + '<span>' + T('إضافة ملف', 'Add a file') + '</span></label>' : '') + '</div>');
    const d = o.details || {};
    R1.push('<div class="card"><h3>' + T('تفاصيل الطلب', 'Order details') + '</h3><dl class="kv"><dt>' + T('الدولة', 'Country') + '</dt><dd>' + esc(optLabel(COUNTRIES, d.country)) + '</dd><dt>' + T('الخبرة', 'Experience') + '</dt><dd>' + esc(optLabel(LEVELS, d.level)) + '</dd><dt>' + T('الوظائف', 'Roles') + '</dt><dd>' + esc(d.roles || '—') + '</dd><dt>' + T('لغة السيرة', 'CV language') + '</dt><dd>' + esc(optLabel(CVLANG, d.cvlang)) + '</dd>' + (d.linkedin ? '<dt>LinkedIn</dt><dd dir="ltr">' + (/^https:\/\//.test(d.linkedin) ? '<a href="' + esc(d.linkedin) + '" target="_blank" rel="noopener">' + esc(d.linkedin) + '</a>' : esc(d.linkedin)) + '</dd>' : '') + (d.time ? '<dt>' + T('أوقات الجلسة', 'Session times') + '</dt><dd>' + esc(d.time) + '</dd>' : '') + (d.notes ? '<dt>' + T('ملاحظات', 'Notes') + '</dt><dd>' + esc(d.notes) + '</dd>' : '') + '<dt>' + T('التعديلات', 'Revisions') + '</dt><dd>' + (o.revisionsUsed || 0) + ' / ' + (p.revisions || 0) + '</dd>' + (o.revisionNote ? '<dt>' + T('آخر طلب تعديل', 'Last revision request') + '</dt><dd>' + esc(o.revisionNote) + '</dd>' : '') + '</dl></div>');
    if (admin) R1.push('<div class="card"><h3>' + T('ملاحظات داخلية', 'Internal notes') + '</h3><p class="sub">' + T('لا يراها العميل.', 'Not visible to the client.') + '</p><form data-form="notes"><textarea class="in" name="text" style="margin-top:10px">' + esc(notes || '') + '</textarea><div class="row" style="margin-top:10px"><button class="ab line" type="submit">' + T('حفظ الملاحظات', 'Save notes') + '</button></div></form></div><div class="card"><h3>' + T('منطقة الخطر', 'Danger zone') + '</h3><div class="row" style="margin-top:10px"><button class="ab bad" type="button" data-act="cancel-order">' + T('إلغاء الطلب', 'Cancel order') + '</button><button class="ab bad" type="button" data-act="delete-order">' + icon('trash') + T('حذف نهائي', 'Delete') + '</button></div></div>');
    shell({ admin, active: admin ? 'admin-orders' : 'orders', title: shortId(o.id), sub: esc(L(p.name)) + ' · ' + money(p.usd), actions: '<a class="ab line" href="#' + (admin ? 'admin-orders' : 'orders') + '">' + T('كل الطلبات', 'All orders') + '</a>', body: '<div class="grid2"><div>' + L1.join('') + '</div><div>' + R1.join('') + '</div></div>' });
    const box = $('.msgs'); if (box) box.scrollTop = scroll == null ? box.scrollHeight : box.scrollHeight;
    if (draft && $('#mtext')) $('#mtext').value = draft;
    resolveFiles();
    if (!admin && o.status === 'awaiting_payment') mountPayPal(o);
  };
  S.cur = { id, admin, get o() { return cur; }, get msgs() { return msgs; } };
  loading();
  if (admin) api.getNotes(id).then(t => { notes = t; if (cur) draw(); }).catch(() => {});
  S.unsub.push(api.watchOrder(id, o => {
    cur = o; if (!o) return draw();
    const k = admin ? 'unreadAdmin' : 'unreadClient';
    if (o[k]) { api.updateOrder(id, { [k]: 0 }).catch(() => {}); o[k] = 0; }
    const i = S.orders.findIndex(x => x.id === id); if (i >= 0) S.orders[i] = o;
    draw(); first = false;
  }));
  S.unsub.push(api.watchMessages(id, m => { msgs = m; if (cur) draw(); }));
}
function payCard(o) {
  const p = o.pkg;
  const online = CONFIG.paypalClientId ? '<div><b>' + T('الدفع بالبطاقة أو PayPal', 'Pay by card or PayPal') + '</b><p class="sub">' + T('اختر "بطاقة خصم أو ائتمان" للدفع ببطاقتك دون حساب PayPal.', 'Choose "Debit or Credit Card" to pay with your card without a PayPal account.') + '</p><div id="ppbtn" style="margin-top:12px;max-width:420px"><span class="spin"></span></div></div>'
    : MODE === 'demo' ? '<div><b>' + T('معاينة الدفع', 'Payment preview') + '</b><p class="sub">' + T('هذه نسخة معاينة: الزر التالي يحاكي الدفع فقط.', 'This is a preview: the button below only simulates a payment.') + '</p><button class="ab dark" type="button" data-act="demo-pay" style="margin-top:12px">' + icon('card') + T('ادفع الآن (محاكاة)', 'Pay now (simulated)') + '</button></div>' : '';
  return '<div class="card paybox"><div class="row" style="justify-content:space-between"><h3>' + T('إتمام الدفع', 'Complete payment') + '</h3><span class="bigp">$' + esc(p.usd) + ' <small>≈ ' + sar(p.usd) + ' ' + T('ر.س', 'SAR') + '</small></span></div>' + online +
    '<div class="paymeth"><div class="qr" role="img" aria-label="PayPal QR"></div><div><b>' + (online ? T('أو ادفع عبر رابط PayPal', 'Or pay via PayPal link') : T('ادفع عبر PayPal', 'Pay via PayPal')) + '</b><p class="sub">' + T('ادفع المبلغ نفسه، واختر "سلع وخدمات"، ثم ارفع لقطة الإيصال هنا. سيظهر الاسم في PayPal: Mohammed Maged Ibrahim.', 'Pay the same amount as "Goods and services", then upload the receipt here. The PayPal name shows as Mohammed Maged Ibrahim.') + '</p><div class="row" style="margin-top:10px"><a class="ab line sm" href="' + esc(S.settings.paypalLink) + '" target="_blank" rel="noopener">' + T('فتح PayPal', 'Open PayPal') + '</a><label class="ab sm pri" style="cursor:pointer"><input type="file" data-upload="receipt" hidden accept=".pdf,.png,.jpg,.jpeg">' + icon('up') + T('رفع الإيصال', 'Upload receipt') + '</label></div></div></div><p class="note">' + T('يبدأ العمل بعد تأكيد الدفع. استرداد كامل إذا ألغيت قبل بدء العمل.', 'Work starts once payment is confirmed. Full refund if you cancel before work starts.') + '</p></div>';
}
let ppLoad = null;
function mountPayPal(o) {
  if (!CONFIG.paypalClientId || !$('#ppbtn')) return;
  ppLoad = ppLoad || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(CONFIG.paypalClientId) + '&currency=USD&intent=capture&enable-funding=card'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  ppLoad.then(() => {
    const el = $('#ppbtn'); if (!el || !window.paypal) return; el.innerHTML = '';
    window.paypal.Buttons({ style: { layout: 'vertical', shape: 'pill', label: 'pay' },
      createOrder: (d, a) => a.order.create({ purchase_units: [{ amount: { currency_code: 'USD', value: (+o.pkg.usd).toFixed(2) }, description: (o.pkg.name && o.pkg.name[1]) || 'Career service', custom_id: o.id }] }),
      onApprove: async (d, a) => { const det = await a.order.capture(); await api.updateOrder(o.id, { status: 'payment_review', payment: { method: 'paypal', status: 'captured', ref: det.id || '', amount: +o.pkg.usd, payer: (det.payer && det.payer.email_address) || '', at: now() }, timeline: (o.timeline || []).concat([{ s: 'payment_review', at: now() }]), unreadAdmin: (o.unreadAdmin || 0) + 1 }); toast(T('تم الدفع بنجاح. شكراً لك!', 'Payment successful. Thank you!')); },
      onError: () => toast(T('تعذر إتمام الدفع. جرّب مرة أخرى أو ادفع عبر الرابط.', 'Payment failed. Try again or pay via the link.'))
    }).render('#ppbtn');
  }).catch(() => { const el = $('#ppbtn'); if (el) el.innerHTML = '<p class="err">' + T('تعذر تحميل PayPal. استخدم رابط الدفع بالأسفل.', 'PayPal could not load. Use the payment link below.') + '</p>'; });
}

/* =========================== admin =========================== */
const ADMIN_NEXT = { awaiting_payment: 'in_progress', payment_review: 'in_progress', in_progress: 'delivered', revision: 'delivered', delivered: 'completed' };
function adminControls(o) {
  const confirmBtn = !o.paymentConfirmed && ['awaiting_payment', 'payment_review'].includes(o.status) ? '<button class="ab okb" type="button" data-act="confirm-pay">' + icon('check') + T('تأكيد الدفع وبدء العمل', 'Confirm payment and start') + '</button>' : '';
  const canDeliver = ['in_progress', 'revision', 'delivered'].includes(o.status);
  const live = pkgBy((o.pkg || {}).k), mism = live && +live.usd !== +o.pkg.usd && !o.paymentConfirmed;
  return '<div class="card"><h3>' + T('إدارة الطلب', 'Manage order') + '</h3>' + (mism ? '<div class="callout warn" style="margin-top:10px">' + T('سعر هذا الطلب $' + o.pkg.usd + ' يختلف عن السعر الحالي للباقة $' + live.usd + '. تأكد من المبلغ المدفوع فعلاً في PayPal قبل التأكيد.', 'This order is priced at $' + o.pkg.usd + ' but the package now costs $' + live.usd + '. Check the amount actually paid in PayPal before confirming.') + '</div>' : '') + ((o.payment || {}).amount && +o.payment.amount !== +o.pkg.usd ? '<div class="callout warn" style="margin-top:10px">' + T('المبلغ المسجّل في الدفع ($' + o.payment.amount + ') لا يطابق سعر الطلب.', 'The recorded payment amount ($' + o.payment.amount + ') does not match the order price.') + '</div>' : '') + (o.status === 'revision' && o.revisionNote ? '<div class="callout warn" style="margin-top:10px">' + T('طلب تعديل: ', 'Revision request: ') + esc(o.revisionNote) + '</div>' : '') +
    '<div class="row" style="margin-top:12px">' + confirmBtn + (canDeliver ? '<label class="ab pri" style="cursor:pointer"><input type="file" data-upload="deliver" multiple hidden>' + icon('up') + T('رفع الملفات النهائية وتسليمها', 'Upload and deliver files') + '</label>' : '') + '</div>' +
    '<form data-form="status" class="row" style="margin-top:14px"><select class="in" name="status" style="max-width:240px">' + Object.keys(STATUS).map(k => '<option value="' + k + '"' + (k === o.status ? ' selected' : '') + '>' + L(STATUS[k]) + '</option>').join('') + '</select><button class="ab line" type="submit">' + T('تحديث الحالة', 'Update status') + '</button></form>' +
    '<p class="note" style="margin-top:10px">' + T('العميل يرى كل تغيير فوراً في بوابته.', 'The client sees every change instantly in their portal.') + '</p></div>';
}
async function loadAdminData() {
  const [o, r] = await Promise.all([api.listAllOrders().catch(() => []), api.listAllReviews().catch(() => [])]);
  S.orders = o.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); S.reviews = r;
}
async function renderAdmin(h) {
  loading(); await loadAdminData();
  if (h === 'admin') return adminHome();
  if (h === 'admin-orders') return adminOrders();
  if (h === 'admin-clients') return adminClients();
  if (h === 'admin-reviews') return adminReviews();
  if (h === 'admin-settings') return adminSettings();
  if (h.startsWith('admin-order-')) return orderView(h.slice(12), true);
  location.hash = 'admin';
}
function adminHome() {
  const O = S.orders, c = s => O.filter(o => o.status === s).length;
  const rev = O.filter(o => o.paymentConfirmed).reduce((a, o) => a + (+(o.pkg || {}).usd || 0), 0);
  const pend = S.reviews.filter(r => r.status === 'pending').length;
  const k = [[T('بانتظار الدفع', 'Awaiting payment'), c('awaiting_payment')], [T('دفعات للتحقق', 'Payments to verify'), c('payment_review')], [T('قيد العمل', 'In progress'), c('in_progress') + c('revision')], [T('بانتظار رد العميل', 'Awaiting client'), c('delivered')], [T('مكتملة', 'Completed'), c('completed')], [T('الإيرادات المؤكدة', 'Confirmed revenue'), '$' + rev]];
  const max = Math.max(1, ...Object.keys(STATUS).map(c));
  const body = '<div class="kpis">' + k.map(x => '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</div>' +
    (c('payment_review') ? '<div class="callout" style="margin-top:16px">' + T('لديك ' + c('payment_review') + ' دفعة بانتظار التحقق. راجعها في PayPal ثم أكّدها من صفحة الطلب.', c('payment_review') + ' payment(s) waiting. Check PayPal, then confirm on the order page.') + ' <a href="#admin-orders" data-act="filter" data-f="payment_review">' + T('عرضها', 'View') + '</a></div>' : '') +
    (pend ? '<div class="callout warn" style="margin-top:12px">' + T(pend + ' رأي بانتظار المراجعة.', pend + ' review(s) waiting for approval.') + ' <a href="#admin-reviews">' + T('مراجعة', 'Review') + '</a></div>' : '') +
    '<div class="grid2" style="margin-top:16px"><div><div class="card"><h3>' + T('آخر الطلبات', 'Latest orders') + '</h3>' + (O.length ? '<div class="olist" style="margin-top:12px">' + O.slice(0, 6).map(o => orderCard(o, true)).join('') + '</div>' : '<p class="sub" style="margin-top:8px">' + T('لا توجد طلبات بعد. شارك رابط موقعك لتبدأ.', 'No orders yet. Share your site link to get started.') + '</p>') + '</div></div>' +
    '<div><div class="card"><h3>' + T('الطلبات حسب الحالة', 'Orders by status') + '</h3><div class="bars">' + Object.keys(STATUS).map(s => '<div class="r"><span>' + L(STATUS[s]) + '</span><div class="t"><i style="width:' + (c(s) / max * 100) + '%"></i></div><b>' + c(s) + '</b></div>').join('') + '</div></div><div class="card"><h3>' + T('الموقع', 'Website') + '</h3><p class="sub" style="margin-top:6px">' + T('عدّل الباقات والأسعار ووسائل التواصل من الإعدادات.', 'Edit packages, prices and contacts in settings.') + '</p><div class="row" style="margin-top:12px"><a class="ab line" href="#admin-settings">' + icon('gear') + T('الإعدادات', 'Settings') + '</a><a class="ab line" href="#top">' + icon('site') + T('عرض الموقع', 'View site') + '</a></div></div></div></div>';
  shell({ admin: true, active: 'admin', title: T('لوحة التحكم', 'Dashboard'), sub: T('كل ما يحدث في منصتك.', 'Everything happening on your platform.'), body });
}
function adminOrders() {
  const q = S.aq.trim().toLowerCase();
  const list = S.orders.filter(o => (S.af === 'all' || o.status === S.af) && (!q || [o.id, shortId(o.id), o.clientName, o.clientEmail, o.clientPhone].join(' ').toLowerCase().includes(q)));
  const h = ['#', T('العميل', 'Client'), T('الباقة', 'Package'), T('المبلغ', 'Amount'), T('الحالة', 'Status'), T('الدفع', 'Payment'), T('آخر تحديث', 'Updated')];
  const body = '<div class="filters">' + ['all'].concat(Object.keys(STATUS)).map(s => '<button class="fchip' + (S.af === s ? ' on' : '') + '" type="button" data-act="filter" data-f="' + s + '">' + (s === 'all' ? T('الكل', 'All') : L(STATUS[s])) + ' <span class="note">' + (s === 'all' ? S.orders.length : S.orders.filter(o => o.status === s).length) + '</span></button>').join('') + '</div>' +
    '<div class="card" style="padding:0"><div style="padding:14px"><input class="in" type="search" id="aq" value="' + esc(S.aq) + '" placeholder="' + T('ابحث بالاسم أو البريد أو رقم الطلب', 'Search name, email or order #') + '"></div><div class="scroll"><table class="ltab stack"><thead><tr>' + h.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
    (list.length ? list.map(o => '<tr class="click" data-act="open-order" data-id="' + esc(o.id) + '"><td data-l="#"><b>' + shortId(o.id) + '</b>' + (o.unreadAdmin ? ' <span class="cnt" style="display:inline-flex">' + o.unreadAdmin + '</span>' : '') + '</td><td data-l="' + h[1] + '">' + esc(o.clientName || o.clientEmail) + '</td><td data-l="' + h[2] + '">' + esc(L((o.pkg || {}).name)) + '</td><td data-l="' + h[3] + '" class="num">$' + esc((o.pkg || {}).usd) + '</td><td data-l="' + h[4] + '">' + pill(o.status) + '</td><td data-l="' + h[5] + '">' + (o.paymentConfirmed ? '✓ ' + T('مؤكد', 'Confirmed') : esc(((o.payment || {}).status) || 'unpaid')) + '</td><td data-l="' + h[6] + '" class="num">' + fmtD(o.updatedAt) + '</td></tr>').join('') : '<tr><td colspan="7" class="note" style="padding:20px">' + T('لا توجد طلبات مطابقة.', 'No matching orders.') + '</td></tr>') + '</tbody></table></div></div>';
  shell({ admin: true, active: 'admin-orders', title: T('الطلبات', 'Orders'), body });
  const inp = $('#aq'); if (inp) { inp.addEventListener('input', () => { S.aq = inp.value; clearTimeout(adminOrders.t); adminOrders.t = setTimeout(() => { adminOrders(); const n = $('#aq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }); }
}
async function adminClients() {
  let users = []; try { users = await api.listUsers(); } catch (e) {}
  const h = [T('الاسم', 'Name'), T('البريد', 'Email'), T('واتساب', 'WhatsApp'), T('الدولة', 'Country'), T('الطلبات', 'Orders'), T('المدفوع', 'Paid'), T('انضم', 'Joined')];
  const rows = users.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(u => { const os = S.orders.filter(o => o.uid === u.uid); const paid = os.filter(o => o.paymentConfirmed).reduce((a, o) => a + (+(o.pkg || {}).usd || 0), 0);
    return '<tr><td data-l="' + h[0] + '"><b>' + esc(u.name || '—') + '</b></td><td data-l="' + h[1] + '"><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + '</a></td><td data-l="' + h[2] + '">' + (u.phone ? '<a href="' + esc(wa(T('مرحباً ', 'Hello ') + (u.name || ''), u.phone)) + '" dir="ltr">' + esc(u.phone) + '</a>' : '—') + '</td><td data-l="' + h[3] + '">' + esc(optLabel(COUNTRIES, u.country)) + '</td><td data-l="' + h[4] + '" class="num">' + os.length + '</td><td data-l="' + h[5] + '" class="num">$' + paid + '</td><td data-l="' + h[6] + '" class="num">' + fmtD(u.createdAt) + '</td></tr>'; }).join('');
  shell({ admin: true, active: 'admin-clients', title: T('العملاء', 'Clients'), sub: users.length + ' ' + T('حساب', 'accounts'), body: '<div class="card" style="padding:0"><div class="scroll"><table class="ltab stack"><thead><tr>' + h.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="note" style="padding:20px">' + T('لا يوجد عملاء بعد.', 'No clients yet.') + '</td></tr>') + '</tbody></table></div></div>' });
}
function adminReviews() {
  const R = S.reviews.sort((a, b) => (b.at || 0) - (a.at || 0));
  const body = R.length ? '<div class="olist">' + R.map(r => '<div class="card" style="margin:0"><div class="row" style="justify-content:space-between"><div><b>' + esc(r.name) + '</b> <span class="note">' + esc(optLabel(COUNTRIES, r.country)) + ' · ' + esc(L(r.pkgName)) + ' · ' + fmtD(r.at) + '</span></div>' + (r.status === 'approved' ? '<span class="pill s-completed">' + T('منشور', 'Published') + '</span>' : '<span class="pill s-awaiting_payment">' + T('بانتظار المراجعة', 'Pending') + '</span>') + '</div><div class="stars" style="color:#ffb400;margin-top:6px">' + '★'.repeat(+r.stars || 0) + '</div><p style="margin-top:6px">' + esc(r.text) + '</p>' + (r.consent ? '' : '<p class="note" style="margin-top:6px">' + T('العميل لم يوافق على النشر.', 'The client did not consent to publishing.') + '</p>') +
    '<div class="row" style="margin-top:12px">' + (r.status === 'approved' ? '<button class="ab sm line" type="button" data-act="rev-hide" data-id="' + esc(r.id) + '">' + T('إخفاء', 'Hide') + '</button>' : (r.consent ? '<button class="ab sm okb" type="button" data-act="rev-ok" data-id="' + esc(r.id) + '">' + T('نشر', 'Publish') + '</button>' : '')) + '<button class="ab sm bad" type="button" data-act="rev-del" data-id="' + esc(r.id) + '">' + T('حذف', 'Delete') + '</button></div></div>').join('') + '</div>' : '<div class="card"><p class="sub">' + T('تصل الآراء من العملاء بعد اكتمال طلباتهم.', 'Reviews arrive from clients once their orders are complete.') + '</p></div>';
  shell({ admin: true, active: 'admin-reviews', title: T('الآراء', 'Reviews'), sub: T('تنشر فقط الآراء الحقيقية التي وافق أصحابها على نشرها.', 'Only real reviews whose authors consented are published.'), body });
}
function adminSettings() {
  const s = S.settings, pk = s.packages || [];
  const pe = (p, i) => '<div class="card"><div class="row" style="justify-content:space-between"><h3>' + esc(L(p.name)) + '</h3><label class="chk" style="margin:0"><input type="checkbox" name="active' + i + '"' + (p.active !== false ? ' checked' : '') + '><span>' + T('معروضة', 'Active') + '</span></label></div>' +
    '<div class="cols2"><div class="fld"><label>' + T('الاسم بالعربية', 'Name (Arabic)') + '</label><input class="in" name="na' + i + '" value="' + esc(p.name[0]) + '"></div><div class="fld"><label>' + T('الاسم بالإنجليزية', 'Name (English)') + '</label><input class="in" name="ne' + i + '" value="' + esc(p.name[1]) + '" dir="ltr"></div>' +
    '<div class="fld"><label>' + T('السعر الحالي ($)', 'Current price ($)') + '</label><input class="in" name="usd' + i + '" type="number" min="1" step="1" value="' + esc(p.usd) + '" dir="ltr"></div><div class="fld"><label>' + T('السعر بعد الإطلاق ($)', 'Price after launch ($)') + '</label><input class="in" name="later' + i + '" type="number" min="0" step="1" value="' + esc(p.later || 0) + '" dir="ltr"></div>' +
    '<div class="fld"><label>' + T('أيام التسليم', 'Delivery days') + '</label><input class="in" name="days' + i + '" type="number" min="1" value="' + esc(p.days) + '" dir="ltr"></div><div class="fld"><label>' + T('عدد التعديلات', 'Revisions') + '</label><input class="in" name="rev' + i + '" type="number" min="0" value="' + esc(p.revisions) + '" dir="ltr"></div>' +
    '<div class="fld"><label>' + T('لمن (عربي)', 'For whom (Arabic)') + '</label><input class="in" name="fa' + i + '" value="' + esc(p.for[0]) + '"></div><div class="fld"><label>' + T('لمن (إنجليزي)', 'For whom (English)') + '</label><input class="in" name="fe' + i + '" value="' + esc(p.for[1]) + '" dir="ltr"></div></div>' +
    '<div class="fld"><label>' + T('المميزات: سطر لكل ميزة بصيغة "عربي | English"', 'Features: one per line as "Arabic | English"') + '</label><textarea class="in" name="feat' + i + '">' + esc((p.f || []).map(f => f[0] + ' | ' + f[1]).join('\n')) + '</textarea></div>' +
    '<div class="cols2"><div class="fld"><label>' + T('شارة مميزة (عربي، اختياري)', 'Highlight tag (Arabic, optional)') + '</label><input class="in" name="ga' + i + '" value="' + esc(p.flag ? p.flag[0] : '') + '"></div><div class="fld"><label>' + T('شارة مميزة (إنجليزي)', 'Highlight tag (English)') + '</label><input class="in" name="ge' + i + '" value="' + esc(p.flag ? p.flag[1] : '') + '" dir="ltr"></div></div></div>';
  const body = '<form data-form="settings"><div class="card"><h3>' + T('عام', 'General') + '</h3><div class="cols2"><div class="fld"><label>' + T('شريط الإعلان (عربي)', 'Banner (Arabic)') + '</label><input class="in" name="ba" value="' + esc(s.banner[0]) + '"></div><div class="fld"><label>' + T('شريط الإعلان (إنجليزي)', 'Banner (English)') + '</label><input class="in" name="be" value="' + esc(s.banner[1]) + '" dir="ltr"></div><div class="fld"><label>' + T('رقم واتساب (بدون +)', 'WhatsApp (no +)') + '</label><input class="in" name="wa" value="' + esc(s.whatsapp) + '" dir="ltr"></div><div class="fld"><label>' + T('البريد الإلكتروني', 'Email') + '</label><input class="in" name="em" type="email" value="' + esc(s.email) + '" dir="ltr"></div></div><div class="fld"><label>' + T('رابط PayPal للدفع اليدوي', 'PayPal link for manual payment') + '</label><input class="in" name="pl" type="url" value="' + esc(s.paypalLink) + '" dir="ltr"></div></div>' +
    '<h3 style="margin:24px 0 12px">' + T('الباقات والأسعار', 'Packages and prices') + '</h3><div class="pkedit">' + pk.map(pe).join('') + '</div>' +
    '<div class="row" style="margin-top:18px;position:sticky;bottom:80px"><button class="ab pri" type="submit">' + T('حفظ ونشر على الموقع', 'Save and publish to site') + '</button><button class="ab line" type="button" data-act="settings-reset">' + T('استعادة الإعدادات الأصلية', 'Restore defaults') + '</button>' + (MODE === 'demo' ? '<button class="ab bad" type="button" data-act="demo-reset">' + T('مسح كل البيانات التجريبية', 'Wipe demo data') + '</button>' : '') + '</div><div class="msgout"></div></form>';
  shell({ admin: true, active: 'admin-settings', title: T('إعدادات الموقع', 'Site settings'), sub: T('التغييرات تظهر على الموقع فور الحفظ.', 'Changes go live on the site as soon as you save.'), body });
}

/* =========================== actions =========================== */
const ACT = {
  lang: () => setLang(S.lang === 'ar' ? 'en' : 'ar'),
  go: a => { location.hash = a.dataset.to; },
  noha: () => { const b = $('#nbox'); if (b.classList.contains('open')) b.classList.remove('open'); else openNoha(); },
  'noha-close': () => $('#nbox').classList.remove('open'),
  ats: atsCheck,
  'ats-clear': () => { $('#cv').value = ''; $('#jd').value = ''; $('#atsOut').innerHTML = '<h3>' + T('جاهز للفحص', 'Ready') + '</h3><p class="note" style="margin-top:8px">' + T('الصق النصين ثم اضغط "ابدأ الفحص".', 'Paste both texts, then press "Run the check".') + '</p>'; },
  order: a => { try { sessionStorage.setItem('gcb-pick', a.dataset.k); } catch (e) {} S.wiz = null; if (S.user) location.hash = 'new'; else { S.after = 'new'; location.hash = 'register'; } },
  google: async a => { a.disabled = true; try { await api.signInGoogle(); } catch (e) { if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') toast(errMsg(e)); } a.disabled = false; },
  'demo-admin': async () => { await api.demoAdmin(); },
  signout: async () => { await api.signOut(); S.orders = []; S.wiz = null; location.hash = 'top'; },
  resend: async () => { try { await api.resendVerification(); toast(T('أرسلنا رسالة التحقق.', 'Verification email sent.')); } catch (e) { toast(errMsg(e)); } },
  'wiz-back': () => { S.wiz.step = Math.max(1, S.wiz.step - 1); portalNew(); },
  'wiz-rm': a => { S.wiz.files.splice(+a.dataset.i, 1); portalNew(); },
  'demo-pay': async () => { const o = S.cur && S.cur.o; if (!o) return; await api.updateOrder(o.id, { status: 'payment_review', payment: { method: 'card (demo)', status: 'captured', ref: 'DEMO-' + now().toString(36).toUpperCase(), amount: +o.pkg.usd, payer: S.user.email, at: now() }, timeline: (o.timeline || []).concat([{ s: 'payment_review', at: now() }]), unreadAdmin: (o.unreadAdmin || 0) + 1 }); toast(T('تم الدفع (محاكاة).', 'Paid (simulated).')); },
  approve: async () => { const o = S.cur.o; if (!(await confirmBox(T('اعتماد الملفات وإنهاء الطلب؟', 'Approve the files and complete the order?'), T('اعتماد', 'Approve')))) return; await api.updateOrder(o.id, { status: 'completed', timeline: (o.timeline || []).concat([{ s: 'completed', at: now() }]), unreadAdmin: (o.unreadAdmin || 0) + 1 }); toast(T('تم! نتمنى لك التوفيق.', 'Done! Best of luck.')); },
  'show-rev': () => { const f = $('#revForm'); f.classList.remove('hidden'); f.querySelector('textarea').focus(); },
  'confirm-pay': async () => { const o = S.cur.o; await api.updateOrder(o.id, { paymentConfirmed: true, payment: Object.assign({}, o.payment, { status: 'confirmed', confirmedAt: now() }), status: 'in_progress', timeline: (o.timeline || []).concat([{ s: 'in_progress', at: now() }]), unreadClient: (o.unreadClient || 0) + 1 }); await api.sendMessage(o.id, { by: 'admin', text: T('تم تأكيد الدفع، وبدأت العمل على ملفك الآن.', 'Payment confirmed. I have started working on your file.') }); toast(T('تم تأكيد الدفع.', 'Payment confirmed.')); },
  'cancel-order': async () => { const o = S.cur.o; if (!(await confirmBox(T('إلغاء هذا الطلب؟', 'Cancel this order?'), T('إلغاء الطلب', 'Cancel order')))) return; await api.updateOrder(o.id, { status: 'cancelled', timeline: (o.timeline || []).concat([{ s: 'cancelled', at: now() }]), unreadClient: (o.unreadClient || 0) + 1 }); },
  'delete-order': async () => { const o = S.cur.o; if (!(await confirmBox(T('حذف الطلب نهائياً؟ لا يمكن التراجع.', 'Delete this order permanently? This cannot be undone.'), T('حذف', 'Delete')))) return; clearSubs(); await api.deleteOrder(o.id); toast(T('تم الحذف.', 'Deleted.')); location.hash = 'admin-orders'; },
  filter: a => { S.af = a.dataset.f; if (S.route === 'admin-orders') adminOrders(); else location.hash = 'admin-orders'; },
  'open-order': a => { location.hash = 'admin-order-' + a.dataset.id; },
  'rev-ok': async a => { await api.updateReview(a.dataset.id, { status: 'approved' }); await loadAdminData(); adminReviews(); refreshPublic(); },
  'rev-hide': async a => { await api.updateReview(a.dataset.id, { status: 'pending' }); await loadAdminData(); adminReviews(); refreshPublic(); },
  'rev-del': async a => { if (!(await confirmBox(T('حذف هذا الرأي؟', 'Delete this review?'), T('حذف', 'Delete')))) return; await api.deleteReview(a.dataset.id); await loadAdminData(); adminReviews(); refreshPublic(); },
  'settings-reset': async () => { if (!(await confirmBox(T('استعادة الباقات والأسعار الأصلية؟', 'Restore the original packages and prices?')))) return; S.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); await api.saveSettings(S.settings); renderLanding(); adminSettings(); toast(T('تمت الاستعادة.', 'Restored.')); },
  'demo-reset': async () => { if (!(await confirmBox(T('مسح كل الحسابات والطلبات التجريبية؟', 'Wipe all demo accounts and orders?'), T('مسح', 'Wipe')))) return; await api.resetDemo(); S.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); S.reviews = []; renderLanding(); location.hash = 'top'; }
};
const FORM = {
  async login(f) { const out = f.querySelector('.msgout'); out.innerHTML = ''; try { await api.signInEmail(f.email.value.trim(), f.pw.value); } catch (e) { out.innerHTML = '<p class="err">' + errMsg(e) + '</p>'; } },
  async register(f) { const out = f.querySelector('.msgout'); out.innerHTML = ''; if (f.pw.value.length < 8) { out.innerHTML = '<p class="err">' + errMsg({ code: 'auth/weak-password' }) + '</p>'; return; } try { await api.register({ name: f.name.value.trim(), email: f.email.value.trim(), pw: f.pw.value, phone: f.phone.value.trim(), country: f.country.value }); } catch (e) { out.innerHTML = '<p class="err">' + errMsg(e) + '</p>'; } },
  async reset(f) { const out = f.querySelector('.msgout'); try { await api.resetPassword(f.email.value.trim()); out.innerHTML = '<p class="okmsg">' + T('إذا كان البريد مسجلاً فستصلك رسالة لإعادة التعيين.', 'If this email is registered, a reset link is on its way.') + '</p>'; } catch (e) { out.innerHTML = '<p class="err">' + errMsg(e) + '</p>'; } },
  async profile(f) { const d = { name: f.name.value.trim(), phone: f.phone.value.trim(), country: f.country.value }; try { await api.saveProfile(S.user.uid, d); S.profile = Object.assign({}, S.profile, d); f.querySelector('.msgout').innerHTML = '<p class="okmsg">' + T('تم الحفظ.', 'Saved.') + '</p>'; } catch (e) { f.querySelector('.msgout').innerHTML = '<p class="err">' + errMsg(e) + '</p>'; } },
  wiz1(f) { const k = (f.querySelector('input[name=k]:checked') || {}).value; if (!k) { f.querySelector('.msgout').innerHTML = '<p class="err">' + T('اختر باقة.', 'Choose a package.') + '</p>'; return; } S.wiz.k = k; S.wiz.step = 2; portalNew(); },
  wiz2(f) { const d = S.wiz.d; ['country', 'level', 'roles', 'cvlang', 'linkedin', 'notes', 'time'].forEach(k => { if (f[k]) d[k] = f[k].value.trim(); }); S.wiz.step = 3; portalNew(); },
  wiz3(f) { S.wiz.agree = f.agree.checked; submitWizard(f); },
  async msg(f) {
    const text = f.text.value.trim(); if (!text || !S.cur || !S.cur.o) return; const o = S.cur.o, admin = S.cur.admin; f.text.value = '';
    try { await api.sendMessage(o.id, { by: admin ? 'admin' : 'client', name: admin ? '' : ((S.profile && S.profile.name) || ''), text }); await api.updateOrder(o.id, admin ? { unreadClient: (o.unreadClient || 0) + 1, lastMessage: text.slice(0, 120) } : { unreadAdmin: (o.unreadAdmin || 0) + 1, lastMessage: text.slice(0, 120) }); }
    catch (e) { f.text.value = text; toast(errMsg(e)); }
  },
  async revision(f) { const o = S.cur.o, note = f.note.value.trim(); if (!note) return; await api.updateOrder(o.id, { status: 'revision', revisionsUsed: (o.revisionsUsed || 0) + 1, revisionNote: note, timeline: (o.timeline || []).concat([{ s: 'revision', at: now() }]), unreadAdmin: (o.unreadAdmin || 0) + 1 }); await api.sendMessage(o.id, { by: 'client', name: (S.profile && S.profile.name) || '', text: T('طلب تعديل: ', 'Revision request: ') + note }); toast(T('أرسلنا طلب التعديل لمحمد.', 'Revision request sent to Mohammed.')); },
  async review(f) {
    const o = S.cur.o, stars = +((f.querySelector('input[name=stars]:checked') || {}).value || 0), text = f.text.value.trim(), out = f.querySelector('.msgout');
    if (!stars || !text) { out.innerHTML = '<p class="err">' + T('اختر التقييم واكتب رأيك.', 'Pick a rating and write your review.') + '</p>'; return; }
    await api.createReview({ uid: S.user.uid, orderId: o.id, name: firstName() || T('عميل', 'Client'), country: o.details && o.details.country || '', pkgName: o.pkg.name, stars, text, consent: f.ok.checked });
    await api.updateOrder(o.id, { reviewed: true, unreadAdmin: (o.unreadAdmin || 0) + 1 }); toast(T('شكراً على رأيك!', 'Thanks for your review!'));
  },
  async status(f) { const o = S.cur.o, s = f.status.value; if (s === o.status) return; await api.updateOrder(o.id, { status: s, timeline: (o.timeline || []).concat([{ s, at: now() }]), unreadClient: (o.unreadClient || 0) + 1 }); toast(T('تم تحديث الحالة.', 'Status updated.')); },
  async notes(f) { await api.saveNotes(S.cur.o.id, f.text.value); toast(T('تم حفظ الملاحظات.', 'Notes saved.')); },
  async settings(f) {
    const s = JSON.parse(JSON.stringify(S.settings)), g = n => f.elements[n] ? f.elements[n].value.trim() : '';
    s.banner = [g('ba'), g('be')]; s.whatsapp = g('wa').replace(/\D/g, ''); s.email = g('em'); s.paypalLink = /^https:\/\//.test(g('pl')) ? g('pl') : s.paypalLink;
    s.packages = (s.packages || []).map((p, i) => Object.assign({}, p, { active: f.elements['active' + i].checked, name: [g('na' + i), g('ne' + i)], usd: Math.max(1, +g('usd' + i) || p.usd), later: Math.max(0, +g('later' + i) || 0), days: Math.max(1, +g('days' + i) || p.days), revisions: Math.max(0, +g('rev' + i) || 0), for: [g('fa' + i), g('fe' + i)],
      f: g('feat' + i).split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]).map(x => [x[0], x[1] || x[0]]), flag: g('ga' + i) ? [g('ga' + i), g('ge' + i) || g('ga' + i)] : null }));
    try { await api.saveSettings(s); S.settings = s; renderLanding(); f.querySelector('.msgout').innerHTML = '<p class="okmsg">' + T('تم الحفظ والنشر على الموقع.', 'Saved and published to the site.') + '</p>'; toast(T('تم الحفظ.', 'Saved.')); } catch (e) { f.querySelector('.msgout').innerHTML = '<p class="err">' + errMsg(e) + '</p>'; }
  }
};
async function uploadTo(kind, files) {
  const o = S.cur && S.cur.o; if (!o) return;
  const max = CONFIG.maxUploadMB * 1048576, list = Array.from(files).filter(f => f.size <= max);
  if (list.length < files.length) toast(T('تم تجاهل ملفات أكبر من ', 'Skipped files over ') + CONFIG.maxUploadMB + ' MB');
  if (!list.length) return;
  toast(T('جارٍ الرفع…', 'Uploading…'));
  try {
    const metas = [];
    for (const f of list) { const base = kind === 'deliver' ? 'deliverables/' : 'clients/'; const m = await api.upload(base + o.uid + '/' + o.id + '/' + now() + '-' + safeName(f.name), f); m.by = kind === 'deliver' ? 'admin' : 'client'; m.kind = kind === 'receipt' ? 'receipt' : kind === 'deliver' ? 'final' : 'doc'; metas.push(m); }
    if (kind === 'deliver') {
      await api.updateOrder(o.id, { deliverables: (o.deliverables || []).concat(metas), status: 'delivered', timeline: (o.timeline || []).concat([{ s: 'delivered', at: now() }]), unreadClient: (o.unreadClient || 0) + 1 });
      await api.sendMessage(o.id, { by: 'admin', text: T('رفعت ملفاتك النهائية. راجعها واعتمدها أو اطلب تعديلاً.', 'I have uploaded your final files. Review them, then approve or request a revision.') });
    } else if (kind === 'receipt') {
      await api.updateOrder(o.id, { files: (o.files || []).concat(metas), status: 'payment_review', payment: { method: 'paypal-link', status: 'receipt', at: now() }, timeline: (o.timeline || []).concat([{ s: 'payment_review', at: now() }]), unreadAdmin: (o.unreadAdmin || 0) + 1 });
    } else await api.updateOrder(o.id, { files: (o.files || []).concat(metas), unreadAdmin: (o.unreadAdmin || 0) + 1 });
    toast(T('تم الرفع.', 'Uploaded.'));
  } catch (e) { console.error(e); toast(errMsg(e)); }
}

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const fn = ACT[a.dataset.act]; if (!fn) return;
  if (a.tagName === 'A' || a.tagName === 'TR') e.preventDefault();
  Promise.resolve(fn(a, e)).catch(err => { console.error(err); toast(errMsg(err)); });
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const fn = FORM[f.dataset.form]; if (fn) Promise.resolve(fn(f)).catch(err => { console.error(err); toast(errMsg(err)); });
});
document.addEventListener('change', e => {
  const i = e.target.closest('input[data-upload]'); if (!i || !i.files.length) return;
  if (i.dataset.upload === 'wiz') addWizFiles(i.files); else uploadTo(i.dataset.upload, i.files);
  i.value = '';
});
document.addEventListener('dragover', e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest('[data-drop]'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer.files.length) addWizFiles(e.dataTransfer.files); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#nbox').classList.remove('open'); if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click(); });
window.addEventListener('hashchange', route);

/* =========================== Noha =========================== */
const N = { ai: null, step: null, d: {}, hist: [], busy: false, started: false };
const nlog = $('#nlog'), nchips = $('#nchips');
const norm = s => String(s).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
function nadd(who, text, html) { const d = document.createElement('div'); d.className = 'msg ' + who; d.dir = 'auto'; if (html) d.innerHTML = html; else d.textContent = text; nlog.appendChild(d); nlog.scrollTop = nlog.scrollHeight; return d; }
function setChips(list) { nchips.innerHTML = ''; (list || []).forEach(c => { let b; if (c.href) { b = document.createElement('a'); b.href = c.href; b.className = 'chipb' + (c.wa ? ' wa' : ''); } else { b = document.createElement('button'); b.type = 'button'; b.className = 'chipb'; b.addEventListener('click', () => { nadd('me', c.label); setChips([]); c.fn(); }); } b.textContent = c.label; nchips.appendChild(b); }); }
function say(text, list, html) { const t = nadd('bot', '…'); setTimeout(() => { if (html) t.innerHTML = esc(text) + html; else t.textContent = text; nlog.scrollTop = nlog.scrollHeight; setChips(list || mainChips()); }, 350); }
const waChip = () => ({ label: T('تحدث مع محمد على واتساب', 'Talk to Mohammed on WhatsApp'), href: wa(T('مرحباً محمد، أريد الاستفسار عن خدماتك.', 'Hello Mohammed, I would like to ask about your services.')), wa: true });
function mainChips() { return [{ label: T('ساعديني أختار باقة', 'Help me choose'), fn: startIntake }, { label: T('الأسعار', 'Prices'), fn: () => reply('price') }, { label: T('كيف أطلب؟', 'How do I order?'), fn: () => reply('start') }, waChip()]; }
const pn = p => L(p.name), pp = p => '$' + p.usd + ' (≈ ' + sar(p.usd) + ' ' + T('ر.س', 'SAR') + ')';
const P = k => pkgBy(k) || pkgs()[0];
const A = {
  greet: () => T('أهلاً بك! أنا نُهى، المساعدة الرقمية لمحمد. أشرح لك الباقات والأسعار، أو أسألك ثلاثة أسئلة وأقترح الأنسب لك.', 'Hi! I’m Noha, Mohammed’s digital assistant. I can explain packages and prices, or ask three quick questions and suggest the best fit.'),
  price: () => T('الأسعار الحالية:\n', 'Current prices:\n') + pkgs().map(p => '• ' + pn(p) + ': ' + pp(p)).join('\n') + T('\nالدفع ', '\nPayment ') + PAYBY() + T(' من بوابتك.', ' from your portal.'),
  pay: () => CARDS() ? T('من بوابتك بعد إرسال الطلب: بالبطاقة البنكية أو PayPal بالدولار، أو عبر رابط PayPal ثم رفع الإيصال. يبدأ العمل بعد تأكيد الدفع.', 'From your portal after you submit: by bank card or PayPal in USD, or via the PayPal link and uploading the receipt. Work starts once payment is confirmed.') : T('من بوابتك بعد إرسال الطلب: تدفع المبلغ بالدولار عبر رابط PayPal أو رمز QR، ثم ترفع لقطة الإيصال في صفحة طلبك. يبدأ العمل بعد أن يؤكد محمد استلام الدفع.', 'From your portal after you submit: pay the amount in USD via the PayPal link or QR code, then upload the receipt screenshot on your order page. Work starts once Mohammed confirms the payment.'),
  refund: () => T('استرداد كامل إذا ألغيت قبل بدء العمل. بعد البدء نصلح ما لا يعجبك عبر التعديلات المجانية.', 'Full refund if you cancel before work starts. After that, free revisions fix anything you dislike.'),
  time: () => pkgs().map(p => pn(p) + ': ' + (p.k === 'session' ? T('موعد خلال ' + p.days + ' أيام', 'booked within ' + p.days + ' days') : T(p.days + ' أيام عمل', p.days + ' working days'))).join('\n'),
  track: () => T('بعد التسجيل تتابع طلبك من بوابتك في خمس محطات: تسجيل الوصول، التفتيش (الدفع)، الصعود (العمل)، في الجو (التسليم)، الهبوط (الاكتمال). وتراسل محمد داخل الطلب.', 'After signing up you track your order in five stages: check-in, security (payment), boarding (work), in flight (delivery), landed (complete), and message Mohammed inside the order.'),
  ats: () => T('ATS نظام آلي تستخدمه الشركات لفرز السير قبل أن يراها إنسان. جرّب الفحص المجاني في الموقع لترى نسبة تطابق سيرتك.', 'ATS is software employers use to filter CVs before a human sees them. Try the free check on this page to see your match.'),
  li: () => T('باقة "' + pn(P('cvli')) + '" تشمل إعادة كتابة LinkedIn مع السيرة وخطاب التغطية، بسعر ' + pp(P('cvli')) + '.', 'The "' + pn(P('cvli')) + '" package includes a LinkedIn rewrite with your CV and cover letter, at ' + pp(P('cvli')) + '.'),
  interview: () => T('للمقابلة القريبة: ' + pn(P('session')) + ' ' + pp(P('session')) + '. وللتحضير الكامل: ' + pn(P('plan')) + ' ' + pp(P('plan')) + '.', 'For an interview soon: ' + pn(P('session')) + ' ' + pp(P('session')) + '. For full prep: ' + pn(P('plan')) + ' ' + pp(P('plan')) + '.'),
  guarantee: () => T('بصراحة: لا أحد يستطيع ضمان وظيفة لأن القرار لصاحب العمل. ما يلتزم به محمد هو سيرة أقوى، وخطة مدروسة، وتحضير جيد.', 'Honestly: nobody can guarantee a job, because the employer decides. Mohammed commits to a stronger CV, a clear plan and solid prep.'),
  fake: () => T('لا. لا نضيف خبرات أو شهادات غير حقيقية. نكتب خبرتك الحقيقية بأقوى صياغة.', 'No. We never add experience or certificates you don’t have. We write your real experience at its strongest.'),
  privacy: () => T('ملفاتك في بوابتك المحمية، لا يراها غيرك وغير محمد، ولا تُشارك مع أحد.', 'Your files sit in your protected portal, visible only to you and Mohammed, never shared.'),
  about: () => T('محمد عبد الماجد إبراهيم مختص موارد بشرية واستقطاب، عمل في الاستقطاب بالسعودية على Oracle ATS وLinkedIn Recruiter، ويعمل حالياً مع UNDP، وتخرج بمرتبة الشرف الأولى مع امتياز في الموارد البشرية.', 'Mohammed Abdelmagid Ibrahim is an HR and talent acquisition specialist who recruited in Saudi Arabia on Oracle ATS and LinkedIn Recruiter, currently works with UNDP, and graduated First Class with Distinction in HR.'),
  start: () => T('1) اضغط "ابدأ طلبك" وسجّل بحساب Google أو بريدك. 2) اختر الباقة واملأ التفاصيل وارفع سيرتك. 3) ادفع ' + PAYBY() + '. 4) تابع طلبك واستلم ملفاتك من بوابتك.', '1) Tap "Start your order" and sign in with Google or email. 2) Pick a package, fill in details, upload your CV. 3) Pay ' + PAYBY() + '. 4) Track and receive your files in the portal.'),
  noha: () => T('أنا نُهى، مساعدة رقمية ولست إنسانة. أجيب وأقترح، ومحمد هو من يعمل على ملفك.', 'I’m Noha, a digital assistant, not a human. I answer and suggest; Mohammed works on your file.'),
  thanks: () => T('العفو! أنا هنا متى احتجت.', 'You’re welcome! I’m here whenever you need.')
};
const INT = [['greet', ['السلام', 'مرحبا', 'اهلا', 'هلا', 'hello', 'hi ', 'hey']], ['price', ['سعر', 'اسعار', 'بكم', 'تكلف', 'ريال', 'دولار', 'price', 'cost', 'how much']], ['pay', ['دفع', 'ادفع', 'بايبال', 'باي بال', 'paypal', 'بطاقه', 'فيزا', 'مدى', 'pay', 'card', 'visa']], ['refund', ['استرداد', 'استرجاع', 'refund']], ['time', ['مده', 'متي', 'كم يوم', 'تسليم', 'delivery', 'how long']], ['track', ['تتبع', 'متابعه', 'بوابه', 'حالة الطلب', 'track', 'portal', 'status']], ['ats', ['ats', 'فرز', 'ترفض', 'رفض', 'لا يردون', 'rejected', 'no response']], ['li', ['لينكد', 'لنكد', 'linkedin']], ['interview', ['مقابله', 'انترفيو', 'interview']], ['guarantee', ['ضمان', 'تضمن', 'guarantee']], ['fake', ['مزيف', 'وهمي', 'fake']], ['privacy', ['خصوصيه', 'بياناتي', 'privacy', 'data']], ['about', ['من هو', 'خبرته', 'who is', 'about']], ['start', ['احجز', 'ابدا', 'كيف اطلب', 'طلب', 'تسجيل', 'book', 'start', 'order', 'sign up']], ['noha', ['نهي', 'روبوت', 'بوت', 'ذكاء', 'bot', 'human', 'ai ']], ['thanks', ['شكرا', 'مشكور', 'thank']]];
function reply(k) { say(A[k](), k === 'start' || k === 'price' ? [{ label: T('ابدأ طلبك الآن', 'Start your order'), href: '#register' }].concat(mainChips().slice(0, 3)) : null); }
function scripted(q) {
  const n = ' ' + norm(q) + ' ';
  if (/انسب|اي باقه|انصح|اختار|which package|recommend|suggest/.test(n)) return startIntake();
  let best = null, bs = 0; for (const [k, kws] of INT) { let s = 0; for (const w of kws) if (n.includes(norm(w))) s += w.length > 3 ? 2 : 1; if (s > bs) { bs = s; best = k; } }
  const c = BOARD.find(b => b.kw.some(k => n.includes(norm(k))));
  if (best && !['greet', 'thanks', 'about'].includes(best)) return say(A[best]() + (c ? '\n\n' + L(c.c) + ': ' + L(c.n) : ''));
  if (c) return say(L(c.c) + ' (' + L(c.p) + '): ' + L(c.n) + T(' هل أقترح لك باقة؟', ' Shall I suggest a package?'), [{ label: T('نعم', 'Yes'), fn: () => { N.d = { c }; askLevel(); } }, waChip()]);
  if (best) return reply(best);
  say(T('سؤال مهم، ولا أريد أن أعطيك إجابة غير دقيقة. محمد يجيبك بنفسه على واتساب، أو أساعدك في اختيار الباقة.', 'Good question, and I don’t want to guess. Mohammed can answer on WhatsApp, or I can help you choose a package.'));
}
const NEEDS = [{ k: 'cv', l: ['أتقدم ولا يصلني رد', 'I apply but hear nothing'], p: 'cv' }, { k: 'li', l: ['أريد أن يجدني المُوظِّفون', 'I want recruiters to find me'], p: 'cvli' }, { k: 'int', l: ['عندي مقابلة قريبة', 'I have an interview soon'], p: 'session' }, { k: 'full', l: ['أريد خطة كاملة', 'I want a full plan'], p: 'plan' }, { k: 'unsure', l: ['لست متأكداً', 'Not sure'], p: 'cvli' }];
function startIntake() { N.d = {}; say(T('ممتاز. إلى أي دولة تريد أن تصل؟', 'Great. Which country are you aiming for?'), BOARD.map(b => ({ label: L(b.c), fn: () => { N.d.c = b; askLevel(); } })).concat([{ label: T('أكثر من دولة', 'Several'), fn: () => { N.d.c = null; askLevel(); } }])); }
function askLevel() { say(T('وما مستوى خبرتك؟', 'Your experience level?'), LEVELS.map((l, i) => ({ label: T(l[1], l[2]), fn: () => { N.d.lv = i; askNeed(); } }))); }
function askNeed() { say(T('ما الذي يقلقك أكثر الآن؟', 'What worries you most right now?'), NEEDS.map(x => ({ label: L(x.l), fn: () => { N.d.need = x; recommend(); } }))); }
function recommend() {
  const x = N.d.need; let p = P(x.p); if (x.k === 'cv' && N.d.lv === 2) p = P('cvli');
  const why = { cv: T('لأن المشكلة غالباً أن نظام ATS يستبعد سيرتك قبل أن يراها أحد.', 'because the usual problem is ATS dropping your CV before anyone sees it.'), li: T('لأن مُوظِّفي الخليج يبحثون عن المرشحين في LinkedIn.', 'because Gulf recruiters search LinkedIn for candidates.'), int: T('لأنها تركز على مقابلتك مباشرة.', 'because it focuses directly on your interview.'), full: T('لأنها تغطي كل شيء حتى المقابلة.', 'because it covers everything up to the interview.'), unsure: T('لأنها الأكثر توازناً.', 'because it’s the most balanced.') }[x.k];
  const tip = N.d.c ? '\n' + L(N.d.c.c) + ': ' + L(N.d.c.n) : '';
  say(T('أنصحك بـ "' + pn(p) + '" بسعر ' + pp(p) + '، ' + why + tip, 'I recommend "' + pn(p) + '" at ' + pp(p) + ', ' + why + tip), [{ label: T('اطلبها الآن', 'Order it now'), fn: () => { try { sessionStorage.setItem('gcb-pick', p.k); } catch (e) {} S.wiz = null; $('#nbox').classList.remove('open'); if (S.user) location.hash = 'new'; else { S.after = 'new'; location.hash = 'register'; } } }, waChip()]);
}
function nohaMode() { $('#nmode').textContent = N.ai ? T('مساعدة ذكية بالذكاء الاصطناعي', 'AI assistant') : T('مساعدة محمد الرقمية · تجيب فوراً', 'Mohammed’s digital assistant'); }
function facts() { return 'PACKAGES (USD, SAR at 3.75): ' + pkgs().map(p => p.name[1] + ' $' + p.usd + ' (' + p.days + ' days, ' + (p.revisions || 0) + ' revisions): ' + (p.f || []).map(f => f[1]).join('; ')).join(' | ') + '. HOW TO ORDER: sign up in the client portal (Google or email), choose a package, fill details, upload CV, ' + (CARDS() ? 'pay by card or PayPal (or PayPal link + receipt).' : 'pay in USD via the PayPal link or QR code, then upload the receipt; card checkout is not available yet.') + ' Track the order in 5 stages, chat with Mohammed inside the order, download files, request revisions. Full refund before work starts. No job guarantee. Never fake experience. Contact WhatsApp +' + S.settings.whatsapp + ', email ' + S.settings.email + '. COUNTRIES: ' + BOARD.map(b => b.c[1] + ': ' + b.n[1]).join(' | ') + '. ABOUT: Mohammed Abdelmagid Ibrahim, HR and talent acquisition specialist; recruited in Saudi Arabia on Oracle ATS and LinkedIn Recruiter; currently administrative and client relations support at UNDP; BBA HRM First Class with Distinction; HRCI professional certificate; former aviation operations and security officer.'; }
async function aiAnswer(q) {
  N.busy = true; const t = nadd('bot', '…'); setChips([]);
  const conv = N.hist.slice(-10).map(([w, x]) => (w === 'c' ? 'Client: ' : 'Noha: ') + x).join('\n');
  const prompt = 'You are Noha (نُهى), the digital assistant on the website of Mohammed Abdelmagid Ibrahim, who helps job seekers land jobs in the Gulf. You are an AI assistant, not a human; say so if asked. Reply in the client’s language, warm, professional, under 90 words. Take the client seriously: understand their goal, ask ONE useful question when needed, recommend one package with price. Use only these facts; never invent prices, results, reviews or credentials; never promise a job; never help fake experience. Encourage them to start in the client portal. Plain text.\nFACTS: ' + facts() + '\n' + conv + '\nClient: ' + q + '\nNoha:';
  try { const r = await N.ai(prompt, { cache: false, modelTier: 'quick', onText: ({ text }) => { t.textContent = text; nlog.scrollTop = nlog.scrollHeight; } }); const x = (r && r.text || '').trim(); t.textContent = x || '…'; N.hist.push(['c', q], ['n', x]); setChips(mainChips()); }
  catch (e) { t.remove(); if (e && (e.code === 'not_granted' || e.code === 'rate_limited')) { N.ai = null; nohaMode(); } scripted(q); }
  N.busy = false;
}
function openNoha() { $('#nbox').classList.add('open'); $('#ninput').focus(); if (!N.started) { N.started = true; say(A.greet()); } }
$('#nform').addEventListener('submit', e => { e.preventDefault(); const i = $('#ninput'), q = i.value.trim(); if (!q || N.busy) return; i.value = ''; nadd('me', q); if (N.ai) aiAnswer(q); else { N.hist.push(['c', q]); scripted(q); } });
try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('sample').then(s => { if (s) { N.ai = s; nohaMode(); } }).catch(() => {}); } catch (e) {}

/* =========================== boot =========================== */
async function refreshPublic() { try { S.reviews = await api.listApprovedReviews(); } catch (e) { S.reviews = []; } renderLanding(); }
(async function boot() {
  setLang(S.lang);
  try { await init(); } catch (e) { console.error(e); toast(T('تعذر الاتصال بالخادم.', 'Could not reach the server.')); return; }
  try { S.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), await api.getSettings()); } catch (e) {}
  await refreshPublic();
  let firstAuth = true;
  api.onAuth(async u => {
    S.user = u;
    if (u) { try { S.profile = await api.getProfile(u.uid); if (!S.profile) { S.profile = { uid: u.uid, email: u.email, name: u.name || '', phone: '', country: '', createdAt: now() }; await api.saveProfile(u.uid, S.profile); } } catch (e) { S.profile = { name: u.name }; } }
    else S.profile = null;
    renderLanding();
    if (firstAuth) { firstAuth = false; S.ready = true; route(); return; }
    if (u && ['login', 'register', 'reset'].includes(S.route)) { const to = S.after || (u.isAdmin ? 'admin' : 'portal'); S.after = ''; location.hash = to; }
    else if (!u && !LANDING.includes(S.route)) location.hash = 'login';
    else route();
  });
})();
