// تطبيق متابعة الملفات
import { FIREBASE_CONFIG, GOOGLE_CLIENT_ID } from './firebase-config.js';

const FB_VER = '10.14.1';
const FB = `https://www.gstatic.com/firebasejs/${FB_VER}`;
const WEEK = 7 * 24 * 3600 * 1000;

/* ================= البيانات الافتراضية ================= */
const items = (prefix, names) => names.map((n, i) => ({ id: `${prefix}${i + 1}`, name: n }));
const gradeStage = (id, name) => ({
  id, name, style: 'items', groups: [
    { name: 'عربي', items: items('ar', ['قراءة', 'قواعد', 'إملاء', 'تعبير']) },
    { name: 'أجنبي', items: items('en', ['Grammar', 'Reading', 'Dictation', 'Writing']) },
    { name: 'رياضيات', items: items('ma', ['بطاقة 1', 'بطاقة 2']) },
    { name: 'علوم', items: items('sc', ['بطاقة 1', 'بطاقة 2']) }
  ]
});
const boxStage = (id, name, n) => ({
  id, name, style: 'boxes', groups: [{ name: '', items: items('b', Array.from({ length: n }, (_, i) => String(i + 1))) }]
});

const DEFAULT_SETTINGS = () => ({
  files: [
    { id: 'arts', name: 'الفنون', stages: [{ id: 'cards', name: 'البطاقات', style: 'chips', editable: true, groups: [{ name: '', items: items('a', ['تمازج الألوان', 'الألوان الحارة', 'الألوان الباردة', 'التجعيد', 'التنقيط']) }] }] },
    { id: 'training', name: 'التدريب', stages: [boxStage('k2', 'روضة ثانية', 10), gradeStage('g1', 'الصف الأول'), gradeStage('g2', 'الصف الثاني'), gradeStage('g3', 'الصف الثالث')] },
    { id: 'prep', name: 'التحضير', hasAxis: true, stages: [boxStage('k3', 'روضة ثالثة', 10), gradeStage('g1', 'الصف الأول'), gradeStage('g2', 'الصف الثاني'), gradeStage('g3', 'الصف الثالث')] }
  ],
  years: [{ id: 'y2026', name: '2026-2027' }],
  currentYear: 'y2026',
  lastBackup: 0,
  lastDriveBackup: 0,
  nextId: 1,
  grading: DEFAULT_GRADING()
});

/* ================= ألوان الملفات ================= */
// كل ملف إلو لون، لتعرف المعلمة على أي ملف عم تعلّم حتى لو نزلت لتحت
const PALETTE = {
  coral: { name: 'برتقالي', c: '#b9502a', soft: '#fbe3d8', bg: '#fff8f4', line: '#efc6b4' },
  blue: { name: 'أزرق', c: '#2f6fb3', soft: '#dceafa', bg: '#f5f9fe', line: '#b9d3f0' },
  green: { name: 'أخضر', c: '#2a7d52', soft: '#dcf1e4', bg: '#f4fbf7', line: '#b5dec5' },
  purple: { name: 'بنفسجي', c: '#8e4aa3', soft: '#f3e6f5', bg: '#fbf6fb', line: '#e0cbe6' },
  teal: { name: 'فيروزي', c: '#137f7f', soft: '#d9f1f0', bg: '#f3fbfb', line: '#b1dedc' },
  rose: { name: 'زهري', c: '#b8386a', soft: '#fbe1eb', bg: '#fef6f9', line: '#f0bcd0' },
  amber: { name: 'عسلي', c: '#9a6200', soft: '#fbecd0', bg: '#fffaf1', line: '#ecd29e' },
  indigo: { name: 'نيلي', c: '#4b52b5', soft: '#e2e4fa', bg: '#f6f7fe', line: '#c3c7f0' }
};
const PALETTE_KEYS = Object.keys(PALETTE);
const DEFAULT_COLOR = { arts: 'coral', training: 'blue', prep: 'green' };
function fileColor(f) {
  if (PALETTE[f.color]) return PALETTE[f.color];
  if (DEFAULT_COLOR[f.id]) return PALETTE[DEFAULT_COLOR[f.id]];
  const i = files().indexOf(f);
  return PALETTE[PALETTE_KEYS[(i < 0 ? 0 : i) % PALETTE_KEYS.length]];
}
const themeVars = (f) => { const p = fileColor(f); return `--fc:${p.c};--fc-soft:${p.soft};--fc-bg:${p.bg};--fc-line:${p.line}`; };

/* ================= العلامات على 20 ================= */
// الأوزان بالمية لكل ملف. الملف اللي ما إلو وزن (أو وزنه 0) ما بيدخل بالعلامة.
function DEFAULT_GRADING() { return { weights: { arts: 35, training: 45, prep: 20 }, min: 8, max: 20 }; }
const grading = () => S.settings.grading || DEFAULT_GRADING();
const fmtGrade = (g) => g == null ? '—' : String(g).replace(/\.0$/, '');
// كل طالبة بتنقارن بأعلى طالبة بكل ملف، وبعدين منجمع النسب حسب الأوزان
function computeGrades() {
  const g = grading(), studs = studentList(), fs = files();
  const maxes = Object.fromEntries(fs.map((f) => [f.id, Math.max(0, ...studs.map((s) => fileCount(s, f).done))]));
  const wsum = fs.reduce((a, f) => a + (Number(g.weights?.[f.id]) || 0), 0);
  const rows = studs.map((s) => {
    const parts = fs.map((f) => {
      const c = fileCount(s, f), w = Number(g.weights?.[f.id]) || 0;
      return { f, done: c.done, total: c.total, w, rel: maxes[f.id] ? Math.min(1, c.done / maxes[f.id]) : 0 };
    });
    const score = wsum ? parts.reduce((a, p) => a + p.w * p.rel, 0) / wsum : 0;
    const grade = score > 0 ? Math.round((g.min + (g.max - g.min) * score) * 2) / 2 : null;
    return { s, parts, score, grade, rank: null };
  });
  const graded = rows.filter((r) => r.grade != null).sort((a, b) => b.score - a.score);
  graded.forEach((r, i) => { r.rank = i && Math.abs(r.score - graded[i - 1].score) < 1e-9 ? graded[i - 1].rank : i + 1; });
  return { rows, graded, maxes, wsum, g };
}

// أسماء الطالبات مش محطوطة بالكود لأنو الكود عام على GitHub.
// بتنضاف من شاشة الطالبات، أو باسترجاع ملف students-initial.json من "النسخ الاحتياطي".
const DEFAULT_STUDENTS = [];
const seedStudents = () => Object.fromEntries(DEFAULT_STUDENTS.map(([name, axis], i) => [`s${i + 1}`, { name, axis, order: i + 1, p: {}, notes: {}, updated: 0 }]));
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ================= الحالة ================= */
const S = { settings: null, students: {}, mode: 'local', user: null, pending: 0, ready: false };
const ui = {
  view: 'files', fileId: 'training', stageId: null, open: null, search: '', profile: null,
  compareFile: null, missStage: null, missItem: null
};
let backend = null;

/* ================= أدوات ================= */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => document.querySelector(sel);
const fmtDate = (t) => t ? new Date(t).toLocaleDateString('ar-LB', { year: 'numeric', month: 'long', day: 'numeric' }) : 'أبداً';
const fmtDateTime = (t) => t ? new Date(t).toLocaleString('ar-LB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const pct = (d, t) => t ? Math.round((d / t) * 100) : 0;
const pctClass = (p) => p >= 100 ? 'pct-done' : p >= 70 ? 'pct-high' : p >= 40 ? 'pct-mid' : 'pct-low';
const barClass = (p) => p >= 70 ? '' : p >= 40 ? 'mid' : 'low';
// النسبة بصندوق لحالها، لتطلع "60%" مش "%60" بالـPDF
const pcHTML = (p) => `<span class="pc">${p}%</span>`;
const bar = (p) => `<div class="bar ${barClass(p)}" role="img" aria-label="${p}%"><i style="width:${Math.min(p, 100)}%"></i></div>`;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }

const files = () => S.settings.files;
const fileById = (id) => files().find((f) => f.id === id);
const stageItems = (stage) => stage.groups.flatMap((g) => g.items);
const isDone = (st, f, s, i) => !!st?.p?.[f]?.[s]?.[i];
const stageCount = (st, file, stage) => { const its = stageItems(stage); return { done: its.filter((it) => isDone(st, file.id, stage.id, it.id)).length, total: its.length }; };
const fileCount = (st, file) => file.stages.reduce((a, s) => { const c = stageCount(st, file, s); return { done: a.done + c.done, total: a.total + c.total }; }, { done: 0, total: 0 });
const overall = (st) => files().reduce((a, f) => { const c = fileCount(st, f); return { done: a.done + c.done, total: a.total + c.total }; }, { done: 0, total: 0 });
const studentList = () => Object.entries(S.students).map(([id, s]) => ({ id, ...s })).sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name, 'ar'));
const yearName = () => (S.settings.years.find((y) => y.id === S.settings.currentYear) || {}).name || '';
// "2026-2027" بلا مسافات حول الشرطة، لتبيّن بالترتيب الصح بين النص العربي
const yearHTML = () => `<bdi dir="ltr">${esc(yearName().replace(/\s*-\s*/g, '-'))}</bdi>`;
const lastAnyBackup = () => Math.max(S.settings.lastBackup || 0, S.settings.lastDriveBackup || 0);

/* ================= التخزين المحلي ================= */
class LocalBackend {
  constructor() { this.key = 'ft-data-v1'; }
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key)); } catch { }
    if (!d) { const st = DEFAULT_SETTINGS(); d = { settings: st, years: { [st.currentYear]: seedStudents() } }; }
    this.d = d;
    S.settings = d.settings;
    S.students = d.years[d.settings.currentYear] || (d.years[d.settings.currentYear] = {});
    this.save();
  }
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { toast('ما قدرت إحفظ على الجهاز'); } }
  async start(onChange) { this.load(); onChange(); }
  setTick() { this.save(); }
  setNote() { this.save(); }
  saveStudent() { this.save(); }
  deleteStudent(sid) { delete S.students[sid]; this.save(); }
  saveSettings() { this.d.settings = S.settings; this.save(); }
  async switchYear(yid, copyFrom) {
    if (!this.d.years[yid]) this.d.years[yid] = copyFrom || {};
    S.settings.currentYear = yid; this.d.settings = S.settings;
    S.students = this.d.years[yid]; this.save();
  }
  async exportAll() { return { app: 'file-tracker', version: 1, exportedAt: Date.now(), settings: S.settings, years: this.d.years }; }
  async importAll(data) {
    this.d = { settings: data.settings, years: data.years };
    S.settings = this.d.settings;
    S.students = this.d.years[S.settings.currentYear] || (this.d.years[S.settings.currentYear] = {});
    this.save();
  }
}

/* ===== الدخول المباشر بحساب Google (بلا firebaseapp.com) ===== */
let gisReady = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisReady) gisReady = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = res; s.onerror = () => { gisReady = null; rej(new Error('ما قدرنا نحمّل صفحة Google، تأكدي من الإنترنت')); };
    document.head.appendChild(s);
  });
  return gisReady;
}
async function gisToken(scope, hint) {
  await loadGis();
  return new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope, hint,
      prompt: hint ? '' : 'select_account',
      callback: (r) => r.error ? rej(Object.assign(new Error(r.error_description || r.error), { code: r.error })) : res(r),
      error_callback: (e) => rej(Object.assign(new Error(e.message || e.type), { code: e.type }))
    });
    c.requestAccessToken();
  });
}

/* ================= Firebase ================= */
class FirebaseBackend {
  async init() {
    const [{ initializeApp }, auth, fs] = await Promise.all([
      import(`${FB}/firebase-app.js`), import(`${FB}/firebase-auth.js`), import(`${FB}/firebase-firestore.js`)
    ]);
    this.A = auth; this.F = fs;
    this.app = initializeApp(FIREBASE_CONFIG);
    this.auth = auth.getAuth(this.app);
    this.db = fs.initializeFirestore(this.app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    if (GOOGLE_CLIENT_ID) loadGis().catch(() => { });
  }
  provider(withDrive) {
    const p = new this.A.GoogleAuthProvider();
    if (withDrive) p.addScope('https://www.googleapis.com/auth/drive.file');
    p.setCustomParameters({ prompt: 'select_account' });
    return p;
  }
  async signIn() {
    if (GOOGLE_CLIENT_ID) {
      const r = await gisToken('openid email profile');
      await this.A.signInWithCredential(this.auth, this.A.GoogleAuthProvider.credential(null, r.access_token));
      return;
    }
    try { await this.A.signInWithPopup(this.auth, this.provider(false)); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-environment') await this.A.signInWithRedirect(this.auth, this.provider(false));
      else throw e;
    }
  }
  signOut() { return this.A.signOut(this.auth); }
  onAuth(cb) { this.A.getRedirectResult(this.auth).catch(() => { }); return this.A.onAuthStateChanged(this.auth, cb); }
  userRef() { return this.F.doc(this.db, 'users', S.user.uid); }
  studentsCol(yid) { return this.F.collection(this.db, 'users', S.user.uid, 'years', yid, 'students'); }
  studentRef(sid, yid = S.settings.currentYear) { return this.F.doc(this.studentsCol(yid), sid); }
  track(promise) {
    S.pending++; refreshSync();
    promise.catch((e) => { console.error(e); toast('صار خطأ بالحفظ: ' + (e.code || e.message)); })
      .finally(() => { S.pending = Math.max(0, S.pending - 1); refreshSync(); });
  }
  async start(onChange) {
    const { onSnapshot, getDoc, setDoc } = this.F;
    const snap = await getDoc(this.userRef()).catch((e) => { if (e.code === 'permission-denied') throw e; return null; });
    // منعمل البيانات الافتراضية بس إذا السيرفر أكّد إنو الحساب جديد (مش من نسخة الجهاز وبلا نت)
    if (snap && !snap.exists() && !snap.metadata.fromCache) {
      // أول دخول: منعمل الإعدادات والطالبات الافتراضيين
      const st = DEFAULT_SETTINGS();
      S.settings = st;
      await setDoc(this.userRef(), { settings: JSON.stringify(st) });
      const studs = seedStudents();
      const b = this.F.writeBatch(this.db);
      Object.entries(studs).forEach(([id, s]) => b.set(this.studentRef(id, st.currentYear), s));
      await b.commit();
    }
    this.unsubSettings = onSnapshot(this.userRef(), (d) => {
      if (!d.exists()) return;
      const prevYear = S.settings?.currentYear;
      S.settings = JSON.parse(d.data().settings);
      if (prevYear !== S.settings.currentYear) this.listenYear(onChange);
      onChange();
    });
    await new Promise((r) => { const t = setInterval(() => { if (S.settings) { clearInterval(t); r(); } }, 30); });
    this.listenYear(onChange);
  }
  listenYear(onChange) {
    if (this.unsubYear) this.unsubYear();
    const yid = S.settings.currentYear;
    S.students = {};
    this.unsubYear = this.F.onSnapshot(this.studentsCol(yid), { includeMetadataChanges: false }, (qs) => {
      if (yid !== S.settings.currentYear) return;
      const next = {};
      qs.forEach((d) => { next[d.id] = d.data(); });
      S.students = next;
      onChange();
    });
  }
  setTick(sid, f, s, i, v) {
    const { updateDoc, FieldPath, deleteField } = this.F;
    this.track(updateDoc(this.studentRef(sid), new FieldPath('p', f, s, i), v ? true : deleteField(), 'updated', Date.now()));
  }
  setNote(sid, f, note) {
    const { updateDoc, FieldPath } = this.F;
    this.track(updateDoc(this.studentRef(sid), new FieldPath('notes', f), note, 'updated', Date.now()));
  }
  saveStudent(sid, data) { this.track(this.F.setDoc(this.studentRef(sid), data, { merge: true })); }
  deleteStudent(sid) { this.track(this.F.deleteDoc(this.studentRef(sid))); }
  saveSettings() { this.track(this.F.setDoc(this.userRef(), { settings: JSON.stringify(S.settings) })); }
  async switchYear(yid, copyFrom) {
    if (copyFrom) {
      const b = this.F.writeBatch(this.db);
      Object.entries(copyFrom).forEach(([id, s]) => b.set(this.studentRef(id, yid), s));
      this.track(b.commit());
    }
    S.settings.currentYear = yid;
    this.saveSettings();
  }
  async exportAll() {
    const years = {};
    for (const y of S.settings.years) {
      const qs = await this.F.getDocs(this.studentsCol(y.id));
      years[y.id] = {}; qs.forEach((d) => { years[y.id][d.id] = d.data(); });
    }
    return { app: 'file-tracker', version: 1, exportedAt: Date.now(), settings: S.settings, years };
  }
  async importAll(data) {
    const { writeBatch, getDocs } = this.F;
    // منمسح الطالبات الحاليين بالسنوات الموجودة بالنسخة، وبعدين منرجّع النسخة
    for (const yid of Object.keys(data.years)) {
      const qs = await getDocs(this.studentsCol(yid));
      let b = writeBatch(this.db), n = 0;
      for (const d of qs.docs) { b.delete(d.ref); if (++n % 400 === 0) { await b.commit(); b = writeBatch(this.db); } }
      for (const [sid, s] of Object.entries(data.years[yid])) { b.set(this.studentRef(sid, yid), s); if (++n % 400 === 0) { await b.commit(); b = writeBatch(this.db); } }
      await b.commit();
    }
    S.settings = data.settings;
    await this.F.setDoc(this.userRef(), { settings: JSON.stringify(S.settings) });
    this.listenYear(render);
  }
  async driveToken() {
    if (this.token && this.tokenExp > Date.now()) return this.token;
    if (GOOGLE_CLIENT_ID) {
      const r = await gisToken('https://www.googleapis.com/auth/drive.file', this.auth.currentUser?.email);
      this.token = r.access_token; this.tokenExp = Date.now() + (Number(r.expires_in || 3600) - 300) * 1000;
      return this.token;
    }
    const res = await this.A.reauthenticateWithPopup(this.auth.currentUser, this.provider(true));
    const cred = this.A.GoogleAuthProvider.credentialFromResult(res);
    this.token = cred.accessToken; this.tokenExp = Date.now() + 50 * 60 * 1000;
    return this.token;
  }
}

/* ================= الأفعال ================= */
function setTick(sid, f, s, i) {
  const st = S.students[sid]; if (!st) return;
  const v = !isDone(st, f, s, i);
  st.p = st.p || {}; st.p[f] = st.p[f] || {}; st.p[f][s] = st.p[f][s] || {};
  if (v) st.p[f][s][i] = true; else delete st.p[f][s][i];
  st.updated = Date.now();
  backend.setTick(sid, f, s, i, v);
  render();
}
function saveNote(sid, f, text) {
  const st = S.students[sid]; if (!st) return;
  const old = st.notes?.[f] || { text: '', history: [] };
  if ((old.text || '') === text) return;
  const history = [...(old.history || [])];
  if (old.text) history.unshift({ text: old.text, at: old.at || 0 });
  const note = { text, at: Date.now(), history: history.slice(0, 10) };
  st.notes = st.notes || {}; st.notes[f] = note; st.updated = Date.now();
  backend.setNote(sid, f, note);
  toast('انحفظت الملاحظة');
}
function addStudent(name) {
  name = name.trim(); if (!name) return;
  const order = Math.max(0, ...Object.values(S.students).map((s) => s.order || 0)) + 1;
  const sid = uid('s');
  S.students[sid] = { name, axis: '', order, p: {}, notes: {}, updated: Date.now() };
  backend.saveStudent(sid, S.students[sid]);
  toast('انضافت الطالبة');
  render();
}
function saveSettings() { backend.saveSettings(); render(); }

/* ================= النسخ الاحتياطي ================= */
const backupName = () => `متابعة-الملفات-${new Date().toISOString().slice(0, 10)}.json`;
async function downloadBackup() {
  const data = await backend.exportAll();
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = backupName(); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  S.settings.lastBackup = Date.now(); saveSettings();
  toast('انحفظت النسخة الاحتياطية على الجهاز');
}
async function restoreBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast('الملف مش نسخة احتياطية صالحة'); }
  if (data.app !== 'file-tracker' || !data.settings || !data.years) return toast('الملف مش نسخة احتياطية من هالتطبيق');
  const n = Object.values(data.years).reduce((a, y) => a + Object.keys(y).length, 0);
  if (!confirm(`رح نرجّع النسخة تبع ${fmtDate(data.exportedAt)} (${n} طالبة بكل السنوات).\nالمعلومات الحالية رح تتبدّل فيها. أكيد؟`)) return;
  await backend.importAll(data);
  toast('رجعت النسخة الاحتياطية');
  render();
}
async function driveBackup() {
  if (S.mode !== 'firebase') return toast('النسخ على Google Drive بيشتغل بعد ربط Firebase');
  try {
    toast('عم نحفظ على Google Drive…');
    const token = await backend.driveToken();
    const data = await backend.exportAll();
    const boundary = 'ftb' + Date.now();
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: backupName(), mimeType: 'application/json' })}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${boundary}--`;
    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` }, body
    });
    if (!res.ok) { backend.token = null; throw new Error('Drive ' + res.status); }
    S.settings.lastDriveBackup = Date.now(); saveSettings();
    toast('انحفظت نسخة على Google Drive');
  } catch (e) { console.error(e); toast('ما زبط الحفظ على Drive: ' + (e.code || e.message)); }
}
async function exportExcel() {
  toast('عم نجهّز ملف Excel…');
  if (!window.XLSX) {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); })
      .catch(() => toast('بدك إنترنت لأول مرة لتصدير Excel'));
    if (!window.XLSX) return;
  }
  const X = window.XLSX, wb = X.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  const studs = studentList();
  const sum = [['الطالبة', ...files().map((f) => `${f.name} %`), 'المجموع %']];
  studs.forEach((s) => sum.push([s.name, ...files().map((f) => { const c = fileCount(s, f); return pct(c.done, c.total); }), (() => { const c = overall(s); return pct(c.done, c.total); })()]));
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(sum), 'الملخص');
  const G = computeGrades(), gf = files().filter((f) => Number(G.g.weights?.[f.id]) > 0);
  const gsh = [['الترتيب', 'الطالبة', ...gf.map((f) => `${f.name} (منجز)`), ...gf.map((f) => `${f.name} % من الأعلى`), 'النتيجة الموزونة %', `العلامة /${G.g.max}`]];
  [...G.graded, ...G.rows.filter((r) => r.grade == null)].forEach((r) => {
    const pp = gf.map((f) => r.parts.find((p) => p.f.id === f.id));
    gsh.push([r.rank ?? '—', r.s.name, ...pp.map((p) => p.done), ...pp.map((p) => Math.round(p.rel * 100)), Math.round(r.score * 100), r.grade ?? '—']);
  });
  gsh.push([], ['أعلى إنجاز بالصف', '', ...gf.map((f) => G.maxes[f.id])], ['الأوزان', '', ...gf.map((f) => `${Math.round(G.g.weights[f.id] / G.wsum * 100)}%`)],
    ['طريقة الحساب', `نسبة كل ملف = إنجاز الطالبة ÷ أعلى إنجاز بالصف. العلامة = ${G.g.min} + (${G.g.max - G.g.min} × النتيجة الموزونة)، مدوّرة لأقرب نص علامة.`]);
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(gsh), 'العلامات');
  for (const f of files()) {
    const head = ['الطالبة'];
    if (f.hasAxis) head.push('المحور');
    f.stages.forEach((st) => stageItems(st).forEach((it) => head.push(`${st.name} - ${groupOf(st, it.id)}${it.name}`)));
    head.push('المنجز', 'المجموع', 'النسبة %', 'ملاحظات');
    const rows = [head];
    studs.forEach((s) => {
      const r = [s.name]; if (f.hasAxis) r.push(s.axis || '');
      f.stages.forEach((st) => stageItems(st).forEach((it) => r.push(isDone(s, f.id, st.id, it.id) ? '✓' : '')));
      const c = fileCount(s, f); r.push(c.done, c.total, pct(c.done, c.total), s.notes?.[f.id]?.text || '');
      rows.push(r);
    });
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), f.name.slice(0, 30));
  }
  X.writeFile(wb, `متابعة-الملفات-${yearName().replace(/\s/g, '')}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
/* ================= تقرير PDF للطالبة ================= */
// الـPDF بينعمل على جهاز المعلمة لحظة الكبس، وبيروح عالمشاركة أو التحميل مباشرة.
// ما بينحفظ ولا شي منه بالداتابيز. العلامة على 20 والترتيب ما بيطلعوا فيه.
const PDF_LIBS = [
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js'
];
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function loadPdfLibs() {
  if (!window.html2canvas) await loadScript(PDF_LIBS[0]);
  if (!window.jspdf) await loadScript(PDF_LIBS[1]);
}

function studentReportBlocks(s) {
  const c = overall(s), p = pct(c.done, c.total);
  const doneFiles = files().filter((f) => { const fc = fileCount(s, f); return fc.total && fc.done === fc.total; }).length;
  const today = new Date().toLocaleDateString('ar-LB', { year: 'numeric', month: 'long', day: 'numeric' });
  const head = `<div class="top pdf-top"><div class="top-row"><div><div class="sub">تقرير تقدّم الطالبة · ${yearHTML()}</div><h2>${esc(s.name)}</h2>${s.axis ? `<span class="badge">محور: ${esc(s.axis)}</span>` : ''}</div><div class="sub">${today}</div></div>
    <div class="stats">
      <div class="stat"><span class="label">التقدّم العام</span><span class="value ${pctClass(p)}">${pcHTML(p)}</span><span class="hint">بكل الملفات</span></div>
      <div class="stat"><span class="label">البنود المنجزة</span><span class="value">${c.done} <small style="font-size:15px;color:var(--muted)">من ${c.total}</small></span><span class="hint">بند</span></div>
      <div class="stat"><span class="label">ملفات مكتملة</span><span class="value">${doneFiles} <small style="font-size:15px;color:var(--muted)">من ${files().length}</small></span><span class="hint">ملف</span></div>
    </div></div>`;
  const blocks = [head, ...files().map((f) => filePanelHTML(s, f))];
  const notes = files().filter((f) => s.notes?.[f.id]?.text?.trim());
  if (notes.length) {
    blocks.push(`<div class="panel"><h3>ملاحظات المعلمة</h3>${notes.map((f) => `<div class="pdf-note" style="--fc:${fileColor(f).c}"><b><span class="dot"></span>ملف ${esc(f.name)}</b><div>${esc(s.notes[f.id].text.trim())}</div></div>`).join('')}</div>`);
  }
  return blocks;
}

async function makeStudentPdf(sid) {
  const s = S.students[sid] && { id: sid, ...S.students[sid] };
  if (!s) return;
  toast('عم نجهّز التقرير…');
  try { await loadPdfLibs(); } catch { return toast('بدك إنترنت لأول مرة لتطلّعي PDF'); }
  const sheet = document.createElement('div');
  sheet.className = 'pdf-sheet';
  sheet.innerHTML = studentReportBlocks(s).map((b) => `<div class="pdf-block">${b}</div>`).join('');
  document.body.appendChild(sheet);
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 210, H = 297, M = 10, GAP = 4, inner = W - 2 * M;
    const paintBg = () => { doc.setFillColor(251, 246, 251); doc.rect(0, 0, W, H, 'F'); };
    paintBg();
    let y = M;
    // كل بطاقة صورة لحالها، وإذا ما وسعت بالصفحة بتنزل عالصفحة اللي بعدها (ما بتنقصّ بالنص)
    for (const el of sheet.children) {
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: null, useCORS: true, logging: false });
      let w = inner, h = canvas.height * w / canvas.width;
      if (h > H - 2 * M) { h = H - 2 * M; w = canvas.width * h / canvas.height; }
      if (y + h > H - M && y > M) { doc.addPage(); paintBg(); y = M; }
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', M + (inner - w) / 2, y, w, h);
      y += h + GAP;
    }
    const blob = doc.output('blob');
    const name = `تقرير-${s.name.trim().replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-')}.pdf`;
    await deliverPdf(blob, name, s.name);
  } catch (e) { console.error(e); toast('ما زبط التقرير: ' + (e.message || e)); }
  finally { sheet.remove(); }
}

// على الموبايل بيفتح المشاركة (واتساب…)، وإذا ما بيقدر بيحمّل الملف عالجهاز
async function deliverPdf(blob, name, studentName) {
  const file = new File([blob], name, { type: 'application/pdf' });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  if (canShare) {
    try { await navigator.share({ files: [file], title: `تقرير ${studentName}` }); return; }
    catch (e) {
      if (e.name === 'AbortError') return;
      // إذا طوّل التجهيز والمتصفح ما سمح بالمشاركة، منسأل المعلمة تكبس مرة تانية
      pdfReady = { file, blob, name };
      modal(`<h3>التقرير جاهز</h3><div class="muted">${esc(studentName)}</div><div class="row"><button class="btn grow" data-act="pdf-share">مشاركة</button><button class="btn light grow" data-act="pdf-download">تحميل</button></div><button class="btn light" data-act="close-modal">إغلاق</button>`);
      return;
    }
  }
  downloadBlob(blob, name);
  toast('انحفظ التقرير عالجهاز');
}
let pdfReady = null;
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function groupOf(stage, itemId) { const g = stage.groups.find((g) => g.items.some((i) => i.id === itemId)); return g && g.name ? g.name + ' ' : ''; }

/* ================= الأيقونات ================= */
const ICON = {
  files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h6l2 2h8v13H4z"/></svg>',
  students: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 010 7M21 20c0-2.6-1.6-4.8-4-5.6"/></svg>',
  compare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  backup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 19h16"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" width="22" height="22"><path d="M9 6l6 6-6 6"/></svg>'
};
const NAV = [['files', 'الملفات'], ['students', 'الطالبات'], ['compare', 'المقارنة'], ['backup', 'النسخ الاحتياطي'], ['settings', 'الإعدادات']];

/* ================= العرض ================= */
function syncPill() {
  if (S.mode === 'local') return `<span class="pill" title="المعلومات محفوظة على هالجهاز بس">وضع محلي · على هالجهاز</span>`;
  if (S.pending > 0) return `<span class="pill warn">${S.pending} ${S.pending === 1 ? 'تعديل' : 'تعديلات'} بانتظار الإنترنت</span>`;
  return `<span class="pill ok">كل شي محفوظ</span>`;
}
function refreshSync() { const el = $('#sync'); if (el) el.innerHTML = syncPill(); }

function render() {
  if (!S.ready) return;
  const app = $('#app');
  const y = window.scrollY;
  const nav = (cls) => NAV.map(([v, l]) => `<button class="${(ui.view === v || (v === 'students' && ui.view === 'profile')) ? 'on' : ''}" data-act="nav" data-v="${v}">${ICON[v]}<span>${l}</span></button>`).join('');
  let body = '';
  if (ui.view === 'files') body = viewFiles();
  else if (ui.view === 'students') body = viewStudents();
  else if (ui.view === 'profile') body = viewProfile();
  else if (ui.view === 'compare') body = viewCompare();
  else if (ui.view === 'backup') body = viewBackup();
  else if (ui.view === 'settings') body = viewSettings();
  app.innerHTML = `<div class="shell">
    <aside class="side"><h1>متابعة الملفات</h1>${nav()}<div class="spacer"></div><div id="sync-side">${syncPill()}</div><div class="muted">${yearHTML()}</div></aside>
    <main class="main">${body}</main>
    <nav class="bottom-nav">${nav()}</nav>
  </div>`;
  window.scrollTo(0, y);
}

function header(title, sub, extra = '') {
  return `<div class="top"><div class="top-row"><div><div class="sub">${sub}</div><h2>${esc(title)}</h2></div><div id="sync">${syncPill()}</div></div>${extra}</div>`;
}

function backupBanner() {
  if (Date.now() - lastAnyBackup() < WEEK) return '';
  const never = !lastAnyBackup();
  return `<div class="banner"><div><b>${never ? 'ما في ولا نسخة احتياطية لهلّق' : 'مرق أسبوع بلا نسخة احتياطية'}</b><div class="muted" style="color:#6b4300">آخر نسخة: ${fmtDate(lastAnyBackup())}</div></div>
    <div class="row">${S.mode === 'firebase' ? '<button class="btn" data-act="drive">احفظ على Drive</button>' : ''}<button class="btn light" data-act="download">احفظ على الجهاز</button></div></div>`;
}

/* ---------- شاشة الملفات ---------- */
function viewFiles() {
  let file = fileById(ui.fileId) || files()[0];
  if (!file) return header('الملفات', yearHTML()) + `<div class="content"><div class="panel">ما في ملفات. ضيفي ملف من الإعدادات.</div></div>`;
  ui.fileId = file.id;
  let stage = file.stages.find((s) => s.id === ui.stageId) || file.stages[0];
  ui.stageId = stage.id;
  const studs = studentList();
  const counts = studs.map((s) => stageCount(s, file, stage));
  const totalDone = counts.reduce((a, c) => a + c.done, 0), totalAll = counts.reduce((a, c) => a + c.total, 0);
  const finished = counts.filter((c) => c.total && c.done === c.total).length;
  const avg = pct(totalDone, totalAll);

  const tabs = fileTabs(file.id, 'file');
  const chips = file.stages.length > 1 ? `<div class="chips">${file.stages.map((s) => `<button class="${s.id === stage.id ? 'on' : ''}" data-act="stage" data-id="${s.id}">${esc(s.name)}</button>`).join('')}</div>` : '';
  const stats = `<div class="stats">
    <div class="stat"><span class="label">معدّل الصف</span><span class="value ${pctClass(avg)}">${avg}%</span><span class="hint">${esc(stage.name)}</span></div>
    <div class="stat"><span class="label">خلّصوا المرحلة</span><span class="value">${finished} <small style="font-size:15px;color:var(--muted)">من ${studs.length}</small></span><span class="hint">طالبة</span></div>
    <div class="stat"><span class="label">بنود المرحلة</span><span class="value">${stageItems(stage).length}</span><span class="hint">لكل طالبة</span></div>
  </div>`;

  const cards = studs.map((s) => studentCard(s, file, stage)).join('');
  const table = stageTable(studs, file, stage);
  const strip = `<div class="file-strip" aria-hidden="true"><span class="dot"></span>ملف ${esc(file.name)}<span class="strip-stage">${esc(stage.name)}</span></div>`;
  return `<div class="ftheme" style="${themeVars(file)}">` + header(`ملف ${file.name}`, yearHTML(), tabs + chips + stats) + strip +
    `<div class="content">${backupBanner()}
      ${stage.editable ? `<div class="row"><span class="muted grow">${stageItems(stage).length} بطاقات</span><button class="linkish" data-act="nav" data-v="settings">إدارة البطاقات</button></div>` : ''}
      ${studs.length ? `<div class="view-cards list">${cards}</div><div class="view-table">${table}</div>` : `<div class="panel"><h3>ما في طالبات لهلّق</h3><div class="muted">استرجعي ملف قائمة الطالبات من "النسخ الاحتياطي"، أو ضيفي الطالبات وحدة وحدة.</div><div class="row"><button class="btn" data-act="nav" data-v="backup">استرجاع ملف</button><button class="btn light" data-act="nav" data-v="students">إضافة طالبة</button></div></div>`}
    </div></div>`;
}

// أزرار الملفات، كل زر بلون ملفه
function fileTabs(activeId, act, extra = '') {
  return `<div class="tabs" role="tablist">${files().map((f) => `<button class="ftab ${f.id === activeId ? 'on' : ''}" style="--tc:${fileColor(f).c}" data-act="${act}" data-id="${f.id}"><span class="dot"></span>${esc(f.name)}</button>`).join('')}${extra}</div>`;
}

function scoreHTML(c) {
  const p = pct(c.done, c.total);
  return `<span class="score ${pctClass(p)}">${c.done} <small>من ${c.total}</small> · ${pcHTML(p)}</span>`;
}

function ticksHTML(s, file, stage) {
  if (stage.style === 'boxes') {
    return `<div class="boxes">${stageItems(stage).map((it) => { const on = isDone(s, file.id, stage.id, it.id); return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${esc(stage.name)} ${esc(it.name)}" data-act="tick" data-sid="${s.id}" data-f="${file.id}" data-s="${stage.id}" data-i="${it.id}">${esc(it.name)}</button>`; }).join('')}</div>`;
  }
  return stage.groups.map((g) => `<div class="group">${g.name ? `<span class="gname">${esc(g.name)}</span>` : ''}${g.items.map((it) => {
    const on = isDone(s, file.id, stage.id, it.id);
    return `<button class="tick ${on ? 'on' : ''}" aria-pressed="${on}" data-act="tick" data-sid="${s.id}" data-f="${file.id}" data-s="${stage.id}" data-i="${it.id}"><span class="box"></span>${esc(it.name)}</button>`;
  }).join('')}</div>`).join('');
}

function notesHTML(s, file) {
  const n = s.notes?.[file.id];
  return `<div class="notes"><label for="n-${s.id}-${file.id}">ملاحظات ملف ${esc(file.name)}</label>
    <textarea id="n-${s.id}-${file.id}" data-act="note" data-sid="${s.id}" data-f="${file.id}" placeholder="اكتبي ملاحظة عن الطالبة…">${esc(n?.text || '')}</textarea>
    <div class="row"><span class="muted grow">${n?.at ? 'آخر تعديل: ' + fmtDateTime(n.at) : ''}</span>${n?.history?.length ? `<button class="linkish" data-act="history" data-sid="${s.id}" data-f="${file.id}">النسخ القديمة (${n.history.length})</button>` : ''}</div></div>`;
}

function studentCard(s, file, stage) {
  const c = stageCount(s, file, stage), open = ui.open === s.id, p = pct(c.done, c.total);
  return `<div class="card ${open ? 'open' : ''}">
    <button class="card-head" data-act="open" data-sid="${s.id}" aria-expanded="${open}">
      <div><div class="name">${esc(s.name)}</div>${file.hasAxis ? `<span class="badge">محور: ${esc(s.axis || 'غير محدّد')}</span>` : ''}</div>
      ${scoreHTML(c)}
    </button>
    ${bar(p)}
    ${open ? ticksHTML(s, file, stage) + notesHTML(s, file) : ''}
  </div>`;
}

function stageTable(studs, file, stage) {
  const its = stageItems(stage);
  const grouped = stage.groups.some((g) => g.name);
  const h1 = grouped ? `<tr><th></th>${file.hasAxis ? '<th></th>' : ''}${stage.groups.map((g) => `<th class="grp" colspan="${g.items.length}">${esc(g.name)}</th>`).join('')}<th></th><th></th></tr>` : '';
  const h2 = `<tr><th style="text-align:right">الطالبة</th>${file.hasAxis ? '<th>المحور</th>' : ''}${its.map((it) => `<th>${esc(it.name)}</th>`).join('')}<th>التقدّم</th><th>ملاحظة</th></tr>`;
  const rows = studs.map((s) => {
    const c = stageCount(s, file, stage);
    return `<tr><td class="nm"><button class="linkish" style="font-size:14px;color:var(--ink)" data-act="profile" data-sid="${s.id}">${esc(s.name)}</button></td>
      ${file.hasAxis ? `<td class="muted">${esc(s.axis || '—')}</td>` : ''}
      ${its.map((it) => { const on = isDone(s, file.id, stage.id, it.id); return `<td><button class="cb ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${esc(s.name)}: ${esc(it.name)}" data-act="tick" data-sid="${s.id}" data-f="${file.id}" data-s="${stage.id}" data-i="${it.id}"></button></td>`; }).join('')}
      <td style="min-width:130px">${scoreHTML(c)}</td>
      <td><button class="linkish" data-act="notemodal" data-sid="${s.id}" data-f="${file.id}">${s.notes?.[file.id]?.text ? 'عرض' : '+ إضافة'}</button></td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table>${h1}${h2}${rows}</table></div>`;
}

/* ---------- شاشة الطالبات ---------- */
function viewStudents() {
  return header('الطالبات', yearHTML(), `<label class="sr"><input type="search" id="search" placeholder="ابحثي باسم الطالبة" value="${esc(ui.search)}" aria-label="بحث"></label>`) +
    `<div class="content"><div class="list" id="student-list">${studentRows()}</div>
     <div class="panel"><h3>إضافة طالبة</h3><div class="row"><input type="text" id="new-student" class="grow" placeholder="الاسم الكامل"><button class="btn" data-act="add-student">إضافة</button></div></div></div>`;
}
function studentRows() {
  const q = ui.search.trim();
  const list = studentList().filter((s) => !q || s.name.includes(q));
  if (!list.length) return '<div class="panel muted">ما في نتائج</div>';
  const G = computeGrades(), gradeOf = Object.fromEntries(G.rows.map((r) => [r.s.id, r.grade]));
  return list.map((s) => {
    const c = overall(s), p = pct(c.done, c.total), gr = gradeOf[s.id];
    return `<button class="card" style="border:none;text-align:right" data-act="profile" data-sid="${s.id}">
      <div class="card-head"><div><div class="name">${esc(s.name)}</div>${s.axis ? `<span class="badge">محور: ${esc(s.axis)}</span>` : ''}</div><span class="score ${pctClass(p)}">${p}%${gr != null ? ` <small>· ${fmtGrade(gr)}/${G.g.max}</small>` : ''}</span></div>
      ${bar(p)}
      <div class="muted">${files().map((f) => { const fc = fileCount(s, f); return `<span style="color:${fileColor(f).c};font-weight:700">${esc(f.name)}</span>: ${fc.done} من ${fc.total}`; }).join(' · ')}</div>
    </button>`;
  }).join('');
}

/* ---------- صفحة الطالبة ---------- */
function viewProfile() {
  const s = S.students[ui.profile] && { id: ui.profile, ...S.students[ui.profile] };
  if (!s) { ui.view = 'students'; return viewStudents(); }
  const c = overall(s), p = pct(c.done, c.total);
  const back = `<button class="icon-btn" data-act="nav" data-v="students" aria-label="رجوع">${ICON.back}</button>`;
  const G = computeGrades(), gr = G.rows.find((r) => r.s.id === s.id);
  const stats = `<div class="stats">
    <div class="stat"><span class="label">التقدّم العام</span><span class="value ${pctClass(p)}">${p}%</span><span class="hint">${c.done} من ${c.total} بند</span></div>
    <div class="stat"><span class="label">العلامة</span><span class="value ${gr?.grade != null ? pctClass(gr.grade / G.g.max * 100) : ''}">${fmtGrade(gr?.grade)} <small style="font-size:15px;color:var(--muted)">/ ${G.g.max}</small></span><span class="hint">مقارنة بالرفيقات</span></div>
    <div class="stat"><span class="label">الترتيب</span><span class="value">${gr?.rank ?? '—'}</span><span class="hint">من ${G.graded.length} طالبة</span></div>
  </div>`;
  const cards = files().map((f) => filePanelHTML(s, f, notesHTML(s, f))).join('');
  const pdfBtn = `<button class="btn light" data-act="pdf" data-sid="${s.id}">تقرير PDF للطالبة</button>`;
  return header(s.name, `${yearHTML()}${s.axis ? ' · محور: ' + esc(s.axis) : ''}`, `<div class="row">${back}<div class="grow"></div>${pdfBtn}</div>` + stats) +
    `<div class="content">
      <div class="panel"><h3>معلومات الطالبة</h3>
        <label class="muted" for="p-name">الاسم</label><input type="text" id="p-name" value="${esc(s.name)}">
        <label class="muted" for="p-axis">المحور (ملف التحضير)</label><input type="text" id="p-axis" value="${esc(s.axis || '')}" list="axes">
        <datalist id="axes">${[...new Set(Object.values(S.students).map((x) => x.axis).filter(Boolean))].map((a) => `<option value="${esc(a)}">`).join('')}</datalist>
        <div class="row"><button class="btn" data-act="save-profile" data-sid="${s.id}">حفظ</button><div class="grow"></div><button class="btn danger" data-act="del-student" data-sid="${s.id}">حذف الطالبة</button></div>
        <div class="muted">آخر تعديل: ${fmtDateTime(s.updated)}</div>
      </div>
      ${gradeBreakdown(gr, G)}
      <div class="grid2">${cards}</div>
    </div>`;
}

// بطاقة ملف وحدة بصفحة الطالبة: كل مرحلة شو عاملة منها وشو ناقصها.
// نفس البطاقة بتنستعمل بالـPDF (بلا مربّع الملاحظات).
function filePanelHTML(s, f, extra = '') {
  const fc = fileCount(s, f), fp = pct(fc.done, fc.total);
  const stagesHTML = f.stages.map((st) => {
    const sc = stageCount(s, f, st), sp = pct(sc.done, sc.total);
    const miss = stageItems(st).filter((it) => !isDone(s, f.id, st.id, it.id));
    return `<div style="display:flex;flex-direction:column;gap:6px"><div class="row"><span class="grow">${esc(st.name)}</span>${scoreHTML(sc)}</div>${bar(sp)}
      ${miss.length && miss.length < sc.total ? `<div class="missing">${st.style === 'boxes' ? `<span>ناقصها ${miss.length} ${miss.length > 10 ? 'بطاقة' : 'بطاقات'}</span>` : miss.map((it) => `<span>${esc(groupOf(st, it.id))}${esc(it.name)}</span>`).join('')}</div>` : ''}
      ${miss.length === sc.total ? '<div class="muted">بعدها ما بلّشت</div>' : ''}</div>`;
  }).join('');
  return `<div class="panel ftheme-panel" style="${themeVars(f)}"><div class="row"><h3 class="grow"><span class="dot"></span>ملف ${esc(f.name)}</h3><span class="score ${pctClass(fp)}" style="font-size:20px">${pcHTML(fp)}</span></div>${stagesHTML}${extra}</div>`;
}

// شرح العلامة لطالبة: نسبتها من أعلى طالبة بكل ملف × وزن الملف
function gradeBreakdown(r, G) {
  if (!r) return '';
  if (!G.wsum) return `<div class="panel"><h3>العلامة</h3><div class="muted">ما في أوزان للملفات. حطّي الأوزان من الإعدادات.</div></div>`;
  if (r.grade == null) return `<div class="panel"><h3>العلامة</h3><div class="muted">ما في تقدّم مسجّل لهالطالبة بالملفات اللي إلها وزن، فما انحسبتلها علامة.</div></div>`;
  const lines = r.parts.filter((p) => p.w > 0).map((p) => `<tr><td class="nm"><span class="dot" style="--fc:${fileColor(p.f).c}"></span>${esc(p.f.name)}</td>
    <td>${p.done} <span class="muted">من أعلى ${G.maxes[p.f.id]}</span></td><td>${Math.round(p.rel * 100)}%</td><td>× ${Math.round(p.w / G.wsum * 100)}%</td></tr>`).join('');
  return `<div class="panel"><div class="row"><h3 class="grow">كيف انحسبت العلامة؟</h3><span class="score ${pctClass(r.grade / G.g.max * 100)}" style="font-size:20px">${fmtGrade(r.grade)} / ${G.g.max}</span></div>
    <div class="table-wrap" style="padding:0"><table><tr><th style="text-align:right">الملف</th><th>إنجازها</th><th>نسبتها من الأعلى</th><th>الوزن</th></tr>${lines}</table></div>
    <div class="muted">النتيجة ${Math.round(r.score * 100)}%، والعلامة = ${G.g.min} + (${G.g.max - G.g.min} × ${Math.round(r.score * 100)}%)، مدوّرة لأقرب نص علامة.</div></div>`;
}

/* ---------- المقارنة ---------- */
const GRADES_TAB = '__grades';
function viewGrades() {
  const G = computeGrades();
  const tabs = fileTabs(null, 'cmp-file', `<button class="ftab on" style="--tc:#8e4aa3" data-act="cmp-file" data-id="${GRADES_TAB}">العلامات</button>`);
  const avg = G.graded.length ? Math.round(G.graded.reduce((a, r) => a + r.grade, 0) / G.graded.length * 10) / 10 : null;
  const stats = `<div class="stats">
    <div class="stat"><span class="label">معدّل الصف</span><span class="value">${fmtGrade(avg)}</span><span class="hint">من ${G.g.max}</span></div>
    <div class="stat"><span class="label">أعلى علامة</span><span class="value pct-done">${fmtGrade(G.graded[0]?.grade)}</span><span class="hint">${esc(G.graded[0]?.s.name || '')}</span></div>
    <div class="stat"><span class="label">بلا علامة</span><span class="value">${G.rows.length - G.graded.length}</span><span class="hint">ما في تقدّم مسجّل</span></div>
  </div>`;
  const ordered = [...G.graded, ...G.rows.filter((r) => r.grade == null)];
  const rows = ordered.map((r) => `<button class="card" style="border:none;text-align:right" data-act="profile" data-sid="${r.s.id}">
      <div class="card-head"><div class="row"><span class="rank">${r.rank ?? '—'}</span><span class="name">${esc(r.s.name)}</span></div>
      <span class="score ${r.grade != null ? pctClass(r.grade / G.g.max * 100) : ''}" style="font-size:20px">${fmtGrade(r.grade)} <small>/ ${G.g.max}</small></span></div>
      <div class="grade-parts">${r.parts.filter((p) => p.w > 0).map((p) => `<span style="--fc:${fileColor(p.f).c}"><span class="dot"></span>${esc(p.f.name)} ${p.done}</span>`).join('')}</div>
    </button>`).join('');
  const weights = files().filter((f) => Number(G.g.weights?.[f.id]) > 0).map((f) => `${esc(f.name)} ${Math.round(G.g.weights[f.id] / G.wsum * 100)}%`).join(' · ');
  return header('المقارنة', yearHTML(), stats + tabs) +
    `<div class="content"><div class="panel"><div class="muted">كل طالبة بتنقارن بأعلى طالبة بكل ملف، وبعدين منجمع حسب الأوزان: ${weights || 'ما في أوزان'}. العلامات بتتحدّث لحالها مع كل علامة صح.</div>
      <div class="row"><button class="linkish" data-act="nav" data-v="settings">تعديل الأوزان</button></div></div>
      <div class="list">${rows}</div></div>`;
}

function viewCompare() {
  if (ui.compareFile === GRADES_TAB) return viewGrades();
  const studs = studentList();
  const file = fileById(ui.compareFile) || files()[0];
  if (!file) return header('المقارنة', yearHTML());
  ui.compareFile = file.id;
  const classAvg = files().map((f) => {
    const t = studs.reduce((a, s) => { const c = fileCount(s, f); return { d: a.d + c.done, t: a.t + c.total }; }, { d: 0, t: 0 });
    const p = pct(t.d, t.t);
    return `<div class="stat"><span class="label">معدّل ${esc(f.name)}</span><span class="value ${pctClass(p)}">${p}%</span><span class="hint">للصف كلّه</span></div>`;
  }).join('');
  const ranked = studs.map((s) => ({ s, c: fileCount(s, file) })).sort((a, b) => pct(b.c.done, b.c.total) - pct(a.c.done, a.c.total));
  const rows = ranked.map(({ s, c }, i) => {
    const p = pct(c.done, c.total);
    return `<button class="card" style="border:none;text-align:right;${p < 40 ? 'outline:2px solid #f4c3d6' : ''}" data-act="profile" data-sid="${s.id}">
      <div class="card-head"><div class="row"><span class="rank">${i + 1}</span><span class="name">${esc(s.name)}</span></div>${scoreHTML(c)}</div>${bar(p)}
      ${p < 40 ? '<span class="pill warn" style="align-self:flex-start">متأخرة</span>' : ''}</button>`;
  }).join('');

  // مين ناقصها شو
  const stage = file.stages.find((s) => s.id === ui.missStage) || file.stages[0];
  ui.missStage = stage.id;
  const its = stageItems(stage);
  const item = its.find((i) => i.id === ui.missItem) || its[0];
  ui.missItem = item?.id;
  const missing = item ? studs.filter((s) => !isDone(s, file.id, stage.id, item.id)) : [];
  const miss = `<div class="panel"><h3>مين ناقصها شو؟</h3>
    <div class="row"><select id="miss-stage" aria-label="المرحلة">${file.stages.map((s) => `<option value="${s.id}" ${s.id === stage.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <select id="miss-item" aria-label="البند">${its.map((i) => `<option value="${i.id}" ${i.id === item?.id ? 'selected' : ''}>${esc(groupOf(stage, i.id))}${esc(i.name)}</option>`).join('')}</select></div>
    <div><b style="font-size:18px">${missing.length}</b> <span class="muted">من ${studs.length} طالبة بعدهن ما خلّصوا هالبند</span></div>
    <div class="missing">${missing.map((s) => `<span>${esc(s.name)}</span>`).join('') || '<span style="background:#e6f4ec;color:#2f7d4f">كل الطالبات خلّصوه</span>'}</div></div>`;

  const tabs = fileTabs(file.id, 'cmp-file', `<button class="ftab" style="--tc:#8e4aa3" data-act="cmp-file" data-id="${GRADES_TAB}">العلامات</button>`);
  return `<div class="ftheme" style="${themeVars(file)}">` + header('المقارنة', yearHTML(), `<div class="stats">${classAvg}</div>` + tabs) +
    `<div class="content">${miss}<h3 class="section-title">ترتيب الطالبات بملف ${esc(file.name)}</h3><div class="list">${rows}</div></div></div>`;
}

/* ---------- النسخ الاحتياطي ---------- */
function viewBackup() {
  const fb = S.mode === 'firebase';
  return header('النسخ الاحتياطي والتصدير', yearHTML()) + `<div class="content">
    ${backupBanner()}
    <div class="stats">
      <div class="stat"><span class="label">آخر نسخة على الجهاز</span><span class="value" style="font-size:17px">${fmtDate(S.settings.lastBackup)}</span></div>
      <div class="stat"><span class="label">آخر نسخة على Drive</span><span class="value" style="font-size:17px">${fb ? fmtDate(S.settings.lastDriveBackup) : 'غير مفعّل'}</span></div>
      <div class="stat"><span class="label">الحفظ التلقائي</span><span class="value" style="font-size:17px">${fb ? 'Firebase' : 'هالجهاز بس'}</span></div>
    </div>
    <div class="panel"><h3>Google Drive</h3><div class="muted">بتحفظ نسخة كاملة على Drive تبعك. التطبيق بيذكّرك كل أسبوع.</div>
      <button class="btn" data-act="drive" ${fb ? '' : 'disabled'}>احفظ نسخة على Drive هلّق</button>${fb ? '' : '<div class="muted">بيشتغل بعد ربط Firebase وتسجيل الدخول.</div>'}</div>
    <div class="panel"><h3>نسخة على الجهاز (JSON)</h3><div class="muted">ملف فيه كل شي: الطالبات، العلامات، المحاور، الملاحظات، والإعدادات، لكل السنوات.</div>
      <div class="row"><button class="btn" data-act="download">احفظ نسخة</button><label class="btn light" style="display:inline-flex;align-items:center">استرجاع من ملف<input type="file" id="restore" accept="application/json,.json" class="hidden"></label></div></div>
    <div class="panel"><h3>تصدير Excel</h3><div class="muted">للقراءة والطباعة: صفحة ملخّص، وصفحة لكل ملف فيها كل البنود والنسب والملاحظات.</div>
      <button class="btn light" data-act="excel">تصدير ملف Excel</button></div>
  </div>`;
}

/* ---------- الإعدادات ---------- */
function viewSettings() {
  const fb = S.mode === 'firebase';
  const yearOpts = S.settings.years.map((y) => `<option value="${y.id}" ${y.id === S.settings.currentYear ? 'selected' : ''}>${esc(y.name)}</option>`).join('');
  const fileBlocks = files().map((f) => {
    const editable = f.stages.filter((s) => s.editable);
    const cur = fileColor(f);
    return `<div class="panel" style="border-top:6px solid ${cur.c}"><div class="row"><input type="text" value="${esc(f.name)}" data-act="rename-file" data-id="${f.id}" aria-label="اسم الملف" class="grow"><button class="btn danger" data-act="del-file" data-id="${f.id}">حذف</button></div>
      <div class="muted">${f.stages.map((s) => `${esc(s.name)} (${stageItems(s).length})`).join(' · ')}${f.hasAxis ? ' · فيه محور' : ''}</div>
      <div class="row" style="flex-wrap:wrap;gap:6px"><span class="muted">لون الملف:</span>${PALETTE_KEYS.map((k) => `<button class="swatch ${PALETTE[k] === cur ? 'on' : ''}" style="--sw:${PALETTE[k].c}" data-act="file-color" data-id="${f.id}" data-c="${k}" aria-label="${PALETTE[k].name}" title="${PALETTE[k].name}"></button>`).join('')}</div>
      ${editable.map((st) => `<div style="display:flex;flex-direction:column;gap:8px"><b>${esc(st.name)}</b>
        ${stageItems(st).map((it, i) => `<div class="item-row"><span class="num">${i + 1}.</span><input type="text" value="${esc(it.name)}" data-act="rename-item" data-f="${f.id}" data-s="${st.id}" data-i="${it.id}" aria-label="اسم البطاقة" class="grow"><button class="btn danger" style="padding:0 12px" data-act="del-item" data-f="${f.id}" data-s="${st.id}" data-i="${it.id}" aria-label="حذف ${esc(it.name)}">حذف</button></div>`).join('')}
        <div class="row"><input type="text" id="new-item-${f.id}-${st.id}" placeholder="اسم بطاقة جديدة" class="grow"><button class="btn" data-act="add-item" data-f="${f.id}" data-s="${st.id}">إضافة</button></div></div>`).join('')}
    </div>`;
  }).join('');
  return header('الإعدادات', yearHTML()) + `<div class="content">
    <h3 class="section-title">الحساب</h3>
    <div class="panel">${fb ? `<div>داخلة بحساب: <b>${esc(S.user?.email || '')}</b></div><button class="btn light" data-act="signout">تسجيل الخروج</button>` : `<div><b>وضع محلي:</b> المعلومات محفوظة على هالجهاز بس.</div><div class="muted">لتشتغلي على أكتر من جهاز ويكون في نسخ على Drive، لازم ينربط Firebase (الخطوات بملف README).</div>`}</div>

    <h3 class="section-title">السنة الدراسية</h3>
    <div class="panel"><label class="muted" for="year-sel">السنة المعروضة</label><select id="year-sel">${yearOpts}</select>
      <div class="muted">السنوات القديمة بتضلّ محفوظة، وفيكي ترجعي تفتحيها من هون.</div>
      <b>بلّشي سنة جديدة</b>
      <input type="text" id="new-year" placeholder="مثلاً: 2027-2028">
      <label class="row" style="font-size:14px"><input type="checkbox" id="copy-names" style="width:20px;height:20px"> انقلي أسماء الطالبات (بلا العلامات)</label>
      <button class="btn" data-act="new-year">إنشاء السنة الجديدة</button></div>

    <h3 class="section-title">العلامات</h3>
    ${gradingSettings()}

    <h3 class="section-title">الملفات والبطاقات</h3>
    <div class="grid2">${fileBlocks}</div>
    <div class="panel"><h3>إضافة ملف جديد</h3>
      <input type="text" id="nf-name" placeholder="اسم الملف">
      <label class="row" style="font-size:14px"><input type="checkbox" id="nf-axis" style="width:20px;height:20px"> فيه محور لكل طالبة</label>
      <label class="muted" for="nf-stages">المراحل: كل مرحلة بسطر.<br>رقم = مربّعات بلا أسماء، مثلاً: <b>روضة ثانية: 10</b><br>أسماء مفصولة بفاصلة = بطاقات بأسماء، مثلاً: <b>البطاقات: الرسم، القص، اللصق</b></label>
      <textarea id="nf-stages" placeholder="روضة ثانية: 10&#10;البطاقات: الرسم، القص، اللصق"></textarea>
      <button class="btn" data-act="add-file">إضافة الملف</button></div>
  </div>`;
}

function gradingSettings() {
  const g = grading();
  const sum = files().reduce((a, f) => a + (Number(g.weights?.[f.id]) || 0), 0);
  return `<div class="panel"><div class="muted">وزن كل ملف من العلامة بالمية. لما تزيدي ملفات جديدة، وزّعي الأوزان من جديد. الملف اللي وزنه 0 ما بيدخل بالعلامة.</div>
    ${files().map((f) => `<div class="item-row"><span class="dot" style="--fc:${fileColor(f).c}"></span><label class="grow" for="w-${f.id}">${esc(f.name)}</label>
      <input type="number" id="w-${f.id}" min="0" max="100" step="5" inputmode="numeric" value="${Number(g.weights?.[f.id]) || 0}" data-act="weight" data-id="${f.id}" style="width:90px"><span class="muted">%</span></div>`).join('')}
    <div class="${sum === 100 ? 'pill ok' : 'pill warn'}" style="align-self:flex-start">مجموع الأوزان: ${sum}%${sum === 100 ? '' : ' (الأفضل يكون 100%)'}</div>
    <div class="row"><label class="grow" for="g-min">أدنى علامة لمن عندها تقدّم</label><input type="number" id="g-min" min="0" step="1" inputmode="numeric" value="${g.min}" data-act="grade-min" style="width:90px"></div>
    <div class="row"><label class="grow" for="g-max">العلامة القصوى</label><input type="number" id="g-max" min="1" step="1" inputmode="numeric" value="${g.max}" data-act="grade-max" style="width:90px"></div>
    <button class="linkish" data-act="cmp-grades">شوفي العلامات</button></div>`;
}
function setGrading(fn) {
  const g = JSON.parse(JSON.stringify(grading()));
  g.weights = g.weights || {};
  fn(g);
  if (!(g.max > g.min)) return toast('العلامة القصوى لازم تكون أكبر من أدنى علامة');
  S.settings.grading = g; saveSettings(); toast('انحفظت إعدادات العلامات');
}

/* ================= الأحداث ================= */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, d = el.dataset;
  if (['note', 'rename-file', 'rename-item', 'weight', 'grade-min', 'grade-max'].includes(a)) return;
  switch (a) {
    case 'nav': ui.view = d.v; window.scrollTo(0, 0); render(); break;
    case 'file': ui.fileId = d.id; ui.stageId = null; ui.open = null; render(); break;
    case 'stage': ui.stageId = d.id; render(); break;
    case 'open': ui.open = ui.open === d.sid ? null : d.sid; render(); break;
    case 'tick': setTick(d.sid, d.f, d.s, d.i); break;
    case 'profile': ui.profile = d.sid; ui.view = 'profile'; window.scrollTo(0, 0); render(); break;
    case 'add-student': addStudent($('#new-student').value); break;
    case 'save-profile': {
      const st = S.students[d.sid]; st.name = $('#p-name').value.trim() || st.name; st.axis = $('#p-axis').value.trim(); st.updated = Date.now();
      backend.saveStudent(d.sid, { name: st.name, axis: st.axis, updated: st.updated }); toast('انحفظ'); render(); break;
    }
    case 'del-student':
      if (confirm(`حذف ${S.students[d.sid]?.name} مع كل علاماتها؟ (إذا عندك نسخة احتياطية فيكي ترجّعيها)`)) { backend.deleteStudent(d.sid); delete S.students[d.sid]; ui.view = 'students'; render(); }
      break;
    case 'cmp-file': ui.compareFile = d.id; ui.missStage = null; ui.missItem = null; render(); break;
    case 'cmp-grades': ui.compareFile = GRADES_TAB; ui.view = 'compare'; window.scrollTo(0, 0); render(); break;
    case 'file-color': fileById(d.id).color = d.c; saveSettings(); break;
    case 'download': downloadBackup(); break;
    case 'drive': driveBackup(); break;
    case 'excel': exportExcel(); break;
    case 'pdf': makeStudentPdf(d.sid); break;
    case 'pdf-share':
      if (pdfReady) navigator.share({ files: [pdfReady.file], title: pdfReady.name }).then(() => { $('#modal-root').innerHTML = ''; pdfReady = null; }).catch((err) => { if (err.name !== 'AbortError') toast('ما زبطت المشاركة، جرّبي "تحميل"'); });
      break;
    case 'pdf-download':
      if (pdfReady) { downloadBlob(pdfReady.blob, pdfReady.name); $('#modal-root').innerHTML = ''; pdfReady = null; toast('انحفظ التقرير عالجهاز'); }
      break;
    case 'history': showHistory(d.sid, d.f); break;
    case 'notemodal': showNoteModal(d.sid, d.f); break;
    case 'close-modal':
      // الكبس على الخلفية بس بيسكّر، مش الكبس جوّا النافذة
      if (el.classList.contains('modal-bg') && e.target !== el) return;
      $('#modal-root').innerHTML = ''; break;
    case 'restore-note': {
      const st = S.students[d.sid]; const h = st.notes[d.f].history[+d.idx];
      $('#modal-root').innerHTML = ''; saveNote(d.sid, d.f, h.text); render(); break;
    }
    case 'save-note-modal': saveNote(d.sid, d.f, $('#modal-note').value); $('#modal-root').innerHTML = ''; render(); break;
    case 'signout': if (confirm('تسجيل الخروج؟')) backend.signOut(); break;
    case 'switch-account': backend.signOut(); break;
    case 'signin': backend.signIn().catch((err) => toast('ما زبط الدخول: ' + (err.code || err.message))); break;
    case 'add-item': {
      const input = $(`#new-item-${d.f}-${d.s}`); const name = input.value.trim(); if (!name) return;
      const st = fileById(d.f).stages.find((s) => s.id === d.s);
      st.groups[0].items.push({ id: `i${S.settings.nextId++}`, name }); saveSettings(); toast('انضافت البطاقة'); break;
    }
    case 'del-item': {
      const st = fileById(d.f).stages.find((s) => s.id === d.s); const it = stageItems(st).find((i) => i.id === d.i);
      if (!confirm(`حذف بطاقة "${it.name}"؟ علاماتها عند الطالبات رح تختفي من الحساب.`)) return;
      st.groups.forEach((g) => { g.items = g.items.filter((i) => i.id !== d.i); }); saveSettings(); break;
    }
    case 'del-file': {
      const f = fileById(d.id);
      if (!confirm(`حذف ملف "${f.name}" من التطبيق؟`)) return;
      S.settings.files = files().filter((x) => x.id !== d.id); saveSettings(); break;
    }
    case 'add-file': addFile(); break;
    case 'new-year': newYear(); break;
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target, d = el.dataset;
  if (d.act === 'note') return saveNote(d.sid, d.f, el.value);
  if (d.act === 'rename-file') { const f = fileById(d.id); if (el.value.trim()) { f.name = el.value.trim(); saveSettings(); toast('انحفظ الاسم'); } return; }
  if (d.act === 'rename-item') { const st = fileById(d.f).stages.find((s) => s.id === d.s); const it = stageItems(st).find((i) => i.id === d.i); if (el.value.trim()) { it.name = el.value.trim(); saveSettings(); toast('انحفظ الاسم'); } return; }
  if (d.act === 'weight') return setGrading((g) => { g.weights[d.id] = Math.max(0, Math.min(100, Number(el.value) || 0)); });
  if (d.act === 'grade-min') return setGrading((g) => { g.min = Math.max(0, Number(el.value) || 0); });
  if (d.act === 'grade-max') return setGrading((g) => { g.max = Number(el.value) || 20; });
  if (el.id === 'restore' && el.files[0]) return restoreBackup(el.files[0]);
  if (el.id === 'miss-stage') { ui.missStage = el.value; ui.missItem = null; return render(); }
  if (el.id === 'miss-item') { ui.missItem = el.value; return render(); }
  if (el.id === 'year-sel') { await backend.switchYear(el.value); ui.open = null; render(); toast('انتقلنا لسنة ' + yearName()); }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'search') { ui.search = e.target.value; $('#student-list').innerHTML = studentRows(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'new-student') addStudent(e.target.value);
});

function addFile() {
  const name = $('#nf-name').value.trim(); const lines = $('#nf-stages').value.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!name || !lines.length) return toast('اكتبي اسم الملف ومرحلة وحدة عالأقل');
  const fid = `f${S.settings.nextId++}`;
  const stages = lines.map((line, k) => {
    const [sn, rest = ''] = line.split(/[:：]/); const sid = `st${k + 1}`;
    const n = parseInt(rest.trim(), 10);
    if (!isNaN(n) && /^\s*\d+\s*$/.test(rest)) return boxStage(sid, sn.trim(), Math.min(n, 60));
    const names = rest.split(/[،,]/).map((x) => x.trim()).filter(Boolean);
    return { id: sid, name: sn.trim(), style: 'chips', editable: true, groups: [{ name: '', items: names.map((nm) => ({ id: `i${S.settings.nextId++}`, name: nm })) }] };
  });
  S.settings.files.push({ id: fid, name, hasAxis: $('#nf-axis').checked, stages });
  saveSettings(); toast('انضاف الملف');
}

async function newYear() {
  const name = $('#new-year').value.trim(); if (!name) return toast('اكتبي اسم السنة');
  if (!confirm(`إنشاء سنة "${name}"؟ السنة الحالية بتضلّ محفوظة بالأرشيف.`)) return;
  const id = `y${Date.now().toString(36)}`;
  let copy = null;
  if ($('#copy-names').checked) copy = Object.fromEntries(Object.entries(S.students).map(([sid, s]) => [sid, { name: s.name, axis: '', order: s.order, p: {}, notes: {}, updated: Date.now() }]));
  S.settings.years.push({ id, name });
  await backend.switchYear(id, copy || {});
  ui.open = null; render(); toast('بلّشت السنة الجديدة');
}

function modal(html) { $('#modal-root').innerHTML = `<div class="modal-bg" data-act="close-modal"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`; }
function showHistory(sid, f) {
  const n = S.students[sid]?.notes?.[f]; if (!n) return;
  modal(`<h3>النسخ القديمة من الملاحظة</h3>${n.history.map((h, i) => `<div class="panel" style="background:var(--bg)"><div class="muted">${fmtDateTime(h.at)}</div><div style="white-space:pre-wrap">${esc(h.text)}</div><button class="linkish" data-act="restore-note" data-sid="${sid}" data-f="${f}" data-idx="${i}">رجّعي هالنسخة</button></div>`).join('')}<button class="btn light" data-act="close-modal">إغلاق</button>`);
}
function showNoteModal(sid, f) {
  const s = S.students[sid], file = fileById(f), n = s.notes?.[f];
  modal(`<h3>${esc(s.name)} · ملف ${esc(file.name)}</h3><textarea id="modal-note" style="min-height:140px" placeholder="اكتبي ملاحظة…">${esc(n?.text || '')}</textarea>
    <div class="row"><button class="btn" data-act="save-note-modal" data-sid="${sid}" data-f="${f}">حفظ</button><button class="btn light" data-act="close-modal">إلغاء</button>${n?.history?.length ? `<div class="grow"></div><button class="linkish" data-act="history" data-sid="${sid}" data-f="${f}">النسخ القديمة</button>` : ''}</div>`);
}

/* ================= التشغيل ================= */
function loginScreen(msg = '') {
  $('#app').innerHTML = `<div class="login"><div class="panel"><h1>متابعة الملفات</h1><div class="muted">فوتي بحساب Gmail تبعك لتلاقي معلوماتك على أي جهاز.</div>
    <button class="btn" data-act="signin" style="width:100%">الدخول بحساب Google</button>${msg ? `<div class="muted">${esc(msg)}</div>` : ''}</div></div>`;
}

async function boot() {
  const configured = !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
  const onChange = () => { S.ready = true; render(); };
  if (!configured) {
    S.mode = 'local'; backend = new LocalBackend(); await backend.start(onChange);
  } else {
    S.mode = 'firebase'; backend = new FirebaseBackend();
    try { await backend.init(); } catch (e) {
      console.error(e);
      $('#app').innerHTML = `<div class="login"><div class="panel"><h1>متابعة الملفات</h1><div>ما قدرنا نحمّل Firebase. تأكدي من الإنترنت وجرّبي مرة تانية.</div><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div></div>`;
      return;
    }
    backend.onAuth(async (user) => {
      S.user = user;
      if (!user) { S.ready = false; loginScreen(); return; }
      $('#app').innerHTML = '<div class="loading">عم نجيب معلوماتك…</div>';
      await backend.start(onChange).catch((e) => {
        console.error(e);
        if (e.code === 'permission-denied') {
          $('#app').innerHTML = `<div class="login"><div class="panel"><h1>متابعة الملفات</h1><div>الحساب <b>${esc(user.email || '')}</b> مش مسموح يفوت على هالتطبيق.</div><div class="muted">إذا هيدا غلط، اطلبي من المطوّر يزيد إيميلك.</div><button class="btn" data-act="switch-account" style="width:100%">الدخول بحساب تاني</button></div></div>`;
        } else loginScreen('صار خطأ: ' + (e.code || e.message));
      });
    });
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
window.addEventListener('online', refreshSync);
window.addEventListener('offline', refreshSync);
boot();
