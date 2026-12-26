// School Management app logic (moved from index.html).
// Renders into the #nav and #app elements that the React page provides.
import ADMIN_UNITS from '../data/admin-units.json';   // provinces → districts → communes (NCDD gazetteer)

let started = false;

export function initSchoolApp() {
  if (started) return;
  started = true;
/* ================= language ================= */
const LANG_KEY = 'schoolSystem.lang';
let lang = localStorage.getItem(LANG_KEY) || 'km';
const B = (en, km) => lang === 'km' ? km : en;
const KH = ['០','១','២','៣','៤','៥','៦','៧','៨','៩'];
const kh = n => String(n).split('').map(c => (/\d/.test(c) && lang === 'km') ? KH[+c] : c).join('');

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r025 = x => Math.round(x * 4) / 4;
const mean = arr => { const a = arr.filter(v => v != null && !isNaN(v)); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };
const fmt = v => v == null ? '-' : kh(v.toFixed(2));
const parseList = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const MAX_CLASS = 30;
// Today's date as YYYY-MM-DD in local time (ISO strings compare correctly as text)
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Split one CSV line. Commas inside double quotes stay in the field; "" is a literal quote.
function parseCsvLine(line) {
  const out = []; let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/* ================= curriculum rules (Module 19) =================
   Values come from the roadmap. Anything marked ASSUMPTION is not in the roadmap and must be checked. */
function mkLevel(id, n, extra) {
  return Object.assign({
    id, name: id,
    subjects: Array.from({ length: n }, (_, i) => 'Subject ' + (i + 1)),
    includePart: true,              // participation counts as one more item
    divisor: n + 1,
    scale: 'ten',                   // 'ten' = out of 10, 'fifty' = F..A out of 50
    sem1: ['11', '12', '1', '2'], exam1: '3',
    sem2: ['5', '6', '7'], exam2: '8',
    attBase: 8, penP: 0.25, penA: 0.5   // absence: base - penP*permitted - penA*unexcused
  }, extra || {});
}
// Subject lists come from the score workbooks on the school's desktop (monthly score sheets).
// Each item is one scored column; "group · item" keeps the parent subject visible.
// Participation (homework + participation) is always the last item and is not listed here.
const SUBJECTS = {
  K1: ['ចិត្តចលភាព', 'បុរេគណិត', 'បុរេសំណេរ', 'វិទ្យាសាស្ត្រ', 'សិល្បៈ', 'ល្បែង', 'កំណាព្យ', 'ចម្រៀង', 'រឿងនិទាន', 'សកម្មភាពប្រចាំថ្ងៃ'],
  Y1: ['ភាសាខ្មែរ · អំណាន', 'ភាសាខ្មែរ · សរសេរតាមអាន', 'ភាសាខ្មែរ · តែងសេចក្ដី', 'ភាសាខ្មែរ · អក្សរផ្ចង់',
       'គណិតវិទ្យា', 'វិទ្យាសាស្ត្រ',
       'សិក្សាសង្គម · សីលធម៌-ពលរដ្ឋ', 'សិក្សាសង្គម · ភូមិ-ប្រវត្តិវិទ្យា', 'សិក្សាសង្គម · គេហៈ-សិល្បៈ', 'សិក្សាសង្គម · អប់រំកាយ-កីឡា'],
  Y7: ['ភាសាខ្មែរ · តែងសេចក្ដី', 'ភាសាខ្មែរ · សរសេរតាមអាន', 'គណិតវិទ្យា',
       'វិទ្យាសាស្ត្រ · រូបវិទ្យា', 'វិទ្យាសាស្ត្រ · គីមីវិទ្យា', 'វិទ្យាសាស្ត្រ · ជីវវិទ្យា', 'វិទ្យាសាស្ត្រ · ផែនដីវិទ្យា',
       'សិក្សាសង្គម · សីលធម៌_ពលរដ្ឋវិជ្ជា', 'សិក្សាសង្គម · ភូមិវិទ្យា', 'សិក្សាសង្គម · ប្រវត្តិវិទ្យា',
       'ភាសាអង់គ្លេស', 'អប់រំកាយ និងកីឡា', 'កុំព្យូទ័រ'],
  Y9: ['ភាសាខ្មែរ · តែងសេចក្ដី', 'ភាសាខ្មែរ · សរសេរតាមអាន', 'គណិតវិទ្យា',
       'វិទ្យាសាស្ត្រ · រូបវិទ្យា', 'វិទ្យាសាស្ត្រ · គីមីវិទ្យា', 'វិទ្យាសាស្ត្រ · ជីវវិទ្យា', 'វិទ្យាសាស្ត្រ · ផែនដីវិទ្យា',
       'សិក្សាសង្គម · សីលធម៌_ពលរដ្ឋវិជ្ជា', 'សិក្សាសង្គម · ភូមិវិទ្យា', 'សិក្សាសង្គម · ប្រវត្តិវិទ្យា',
       'ភាសាអង់គ្លេស', 'អប់រំកាយនិងកីឡា', 'កុំព្យូទ័រ'],
  // Y12 sheet total formula leaves out "សេដ្ឋកិច្ចវិទ្យា" (economics) — listed here, flagged in Data checks
  Y12: ['ភាសាខ្មែរ · តែងសេចក្ដី', 'ភាសាខ្មែរ · សរសេរតាមអាន', 'គណិតវិទ្យា',
        'វិទ្យាសាស្ត្រ · រូបវិទ្យា', 'វិទ្យាសាស្ត្រ · គីមីវិទ្យា', 'វិទ្យាសាស្ត្រ · ជីវវិទ្យា', 'វិទ្យាសាស្ត្រ · ផែនដីវិទ្យា',
        'សិក្សាសង្គម · សីលធម៌_ពលរដ្ឋវិជ្ជា', 'សិក្សាសង្គម · ភូមិវិទ្យា', 'សិក្សាសង្គម · ប្រវត្តិវិទ្យា', 'សិក្សាសង្គម · សេដ្ឋកិច្ចវិទ្យា',
        'ភាសាអង់គ្លេស', 'អប់រំកាយ និងកីឡា', 'កុំព្យូទ័រ'],
  // Y10 (Y10A 2026–27 workbook): total formula includes economics; average divides by 16.5
  Y10: ['ភាសាខ្មែរ · តែងសេចក្ដី', 'ភាសាខ្មែរ · សរសេរតាមអាន', 'គណិតវិទ្យា',
        'វិទ្យាសាស្ត្រ · រូបវិទ្យា', 'វិទ្យាសាស្ត្រ · គីមីវិទ្យា', 'វិទ្យាសាស្ត្រ · ជីវវិទ្យា', 'វិទ្យាសាស្ត្រ · ផែនដីវិទ្យា',
        'សិក្សាសង្គម · សីលធម៌_ពលរដ្ឋវិជ្ជា', 'សិក្សាសង្គម · ភូមិវិទ្យា', 'សិក្សាសង្គម · ប្រវត្តិវិទ្យា', 'សិក្សាសង្គម · សេដ្ឋកិច្ចវិទ្យា',
        'ភាសាអង់គ្លេស', 'អប់រំកាយ និងកីឡា', 'កុំព្យូទ័រ']
};
function presetLevels() {
  return [
    mkLevel('K1', 0, { subjects: SUBJECTS.K1, divisor: 11 }),
    mkLevel('Y1', 0, { subjects: SUBJECTS.Y1, divisor: 11 }),
    // Y7+ : exam months 3 and 7, absence base 40 (ASSUMPTION: scaled to /8 for participation)
    mkLevel('Y7', 0, { subjects: SUBJECTS.Y7, divisor: 15, scale: 'fifty', sem2: ['5', '6'], exam2: '7', attBase: 40, penP: 4, penA: 8 }),
    mkLevel('Y9', 0, { subjects: SUBJECTS.Y9, divisor: 11.4, scale: 'fifty', sem2: ['5', '6'], exam2: '7', attBase: 40, penP: 2, penA: 3 }),
    mkLevel('Y12', 0, { subjects: SUBJECTS.Y12, divisor: 15, scale: 'fifty', sem2: ['5', '6'], exam2: '7', attBase: 40, penP: 1.25, penA: 2 }),
    // ASSUMPTION: Y10 absence penalties copied from Y12 (not in the roadmap)
    mkLevel('Y10', 0, { subjects: SUBJECTS.Y10, divisor: 16.5, scale: 'fifty', sem2: ['5', '6'], exam2: '7', attBase: 40, penP: 1.25, penA: 2 })
  ];
}
const lvMonths = lv => [...lv.sem1, lv.exam1, ...lv.sem2, lv.exam2];
const isExam = (lv, k) => k === lv.exam1 || k === lv.exam2;
const maxOf = lv => lv.scale === 'fifty' ? 50 : 10;
const GRADE_TEN = () => [B('Weak','ខ្សោយ'), B('Average','មធ្យម'), B('Fairly good','ល្អបង្គួរ'), B('Good','ល្អ'), B('Excellent','ល្អណាស់')];
const GRADE_FIFTY = ['F', 'E', 'D', 'C', 'B', 'A'];
const gradeLabels = lv => lv.scale === 'fifty' ? GRADE_FIFTY : GRADE_TEN();
function gradeIdx(lv, x) {
  if (x == null) return -1;
  const th = lv.scale === 'fifty' ? [25, 30, 35, 40, 45] : [5, 6.5, 8, 9.5];
  return th.filter(t => x >= t).length;
}
const gradeName = (lv, x) => { const i = gradeIdx(lv, x); return i < 0 ? '-' : gradeLabels(lv)[i]; };
const mLabel = (k, exam) => B('Month ', 'ខែ ') + kh(k) + (exam ? B(' (exam)', ' (ប្រឡង)') : '');

/* ================= state ================= */
function blank() {
  return {
    school: { name: '', code: '', address: '', year: '', start: '', end: '' },
    levels: presetLevels(),
    teachers: [], classes: [], students: [], holidays: [],
    monthly: {}, comments: {}, log: [], users: [], archive: []
  };
}
function migrate(s) {
  const presets = presetLevels();
  s.users = s.users || [];
  s.archive = s.archive || [];
  if (s.rulesVersion !== 2) {
    // Refresh the preset levels with the real subject lists; keep any custom levels the user added
    s.levels = presets.concat((s.levels || []).filter(l => !presets.some(p => p.id === l.id)));
    s.rulesVersion = 2;
  }
  s.levels = s.levels && s.levels.length ? s.levels : presets;
  // add any preset level that is missing (e.g. Y10) without touching levels the user already edited
  presets.forEach(p => { if (!s.levels.some(l => l.id === p.id)) s.levels.push(p); });
  s.school = Object.assign({ name: '', code: '', address: '', year: '', start: '', end: '' }, s.school || {});
  s.classes.forEach(c => { c.levelId = c.levelId || 'K1'; });
  s.students.forEach(st => {
    ['phone', 'parentPhone', 'note', 'father', 'mother', 'address', 'village', 'commune', 'district', 'province', 'dob', 'joined'].forEach(f => { if (st[f] == null) st[f] = ''; });
    st.status = st.status || 'active';
  });
  s.comments = s.comments || {};
  s.log = s.log || [];
  s.monthly = s.monthly || {};
  return s;
}
let state;
try { state = migrate(Object.assign(blank(), JSON.parse(localStorage.getItem('schoolSystem.v1')) || {})); }
catch (e) { state = migrate(blank()); }
const save = () => localStorage.setItem('schoolSystem.v1', JSON.stringify(state));
function logAct(msg) {
  state.log.unshift({ t: new Date().toLocaleString(), msg });
  state.log = state.log.slice(0, 200);
}

const ui = { page: 'dash', cls: '', mkey: 'm11', rcls: '', rsid: '', lvl: 'K1', newStudent: false, draft: {}, formError: '',
  pcls: '', ptgt: '', pyear: '', authErr: '', pvSid: '', pvErr: '', pvOk: false };

/* ================= lookups ================= */
const classById = id => state.classes.find(c => c.id === id);
const lvById = id => state.levels.find(l => l.id === id);
const lvOfClass = clsId => lvById((classById(clsId) || {}).levelId) || state.levels[0];
const studentsIn = clsId => state.students.filter(s => s.classId === clsId).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
const countIn = clsId => state.students.filter(s => s.classId === clsId).length;
function monthData(mkey, sid) { return (state.monthly[mkey] || {})[sid] || null; }
function getRec(mkey, sid) {
  state.monthly[mkey] = state.monthly[mkey] || {};
  state.monthly[mkey][sid] = state.monthly[mkey][sid] || { subj: [] };
  return state.monthly[mkey][sid];
}
function hasData(r) {
  return !!r && Object.keys(r).some(k => k === 'subj' ? r.subj.some(v => v != null) : r[k] != null);
}

/* ================= calculations =================
   Module 12 — same formulas for every level; level rules come from Module 19 */
function monthCalc(lv, mkey, sid) {
  const r = monthData(mkey, sid);
  if (!hasData(r)) return null;
  const att8 = clamp(lv.attBase - lv.penP * (r.P || 0) - lv.penA * (r.A || 0), 0, lv.attBase) * 8 / lv.attBase; // sick (S) not deducted
  const late = clamp(8 - (r.blue || 0) / 4 - (r.yellow || 0) / 3 - (r.red || 0) / 2, 0, 8);
  const card = clamp(7 + (r.praise || 0) / 4 - (r.punish || 0) / 4, 0, 10);
  const hw = r.hwTotal > 0 ? (r.hwDone || 0) / r.hwTotal * 10 : null;   // ASSUMPTION: out of 10
  const part = (() => { const p = mean([hw, att8, late, card]); return p == null ? null : r025(p); })();
  const subj = lv.subjects.map((_, i) => (r.subj || [])[i] ?? null);
  const entered = subj.filter(v => v != null).length;
  const complete = entered === lv.subjects.length;
  const total = subj.reduce((s, v) => s + (v || 0), 0) + (lv.includePart ? (part || 0) : 0);
  const avg = entered > 0 ? total / lv.divisor : null;
  return { att8, late, card, hw, part, total, avg, entered, complete };
}
function overMax(lv, r) {
  const mx = maxOf(lv);
  return !!r && ((r.subj || []).some(v => v != null && v > mx) || (r.exam != null && r.exam > mx));
}

// Semester averages are only produced when every month and exam for that semester is complete
function summary(lv, sid) {
  const a = {};
  for (const k of [...lv.sem1, ...lv.sem2]) { const c = monthCalc(lv, 'm' + k, sid); a[k] = c && c.complete ? c.avg : null; }
  const ex = k => { const r = monthData('m' + k, sid); return r && r.exam != null ? r.exam : null; };
  const e1 = ex(lv.exam1), e2 = ex(lv.exam2);
  const sem1 = lv.sem1.every(k => a[k] != null) && e1 != null ? mean([...lv.sem1.map(k => a[k]), e1]) : null;
  const sem2 = lv.sem2.every(k => a[k] != null) && e2 != null ? mean([...lv.sem2.map(k => a[k]), e2]) : null;
  const annual = sem1 != null && sem2 != null ? (sem1 + sem2) / 2 : null;
  return { a, sem1, sem2, annual, e1, e2 };
}

// Rank in class by annual average only (waits until the year is complete)
function rankMap(clsId) {
  const lv = lvOfClass(clsId);
  const scored = studentsIn(clsId).map(s => ({ id: s.id, v: summary(lv, s.id).annual })).filter(x => x.v != null)
    .sort((x, y) => y.v - x.v);
  const map = {};
  scored.forEach((x, i) => { map[x.id] = (i > 0 && scored[i - 1].v === x.v) ? map[scored[i - 1].id] : i + 1; });
  return map;
}

/* ================= data checks (Module 15) ================= */
function runChecks() {
  const out = [];
  const noClass = state.students.filter(s => !s.classId).length;
  if (noClass) out.push(B(`${noClass} student(s) have no class`, `សិស្ស ${kh(noClass)} នាក់មិនទាន់មានថ្នាក់`));
  state.classes.forEach(c => {
    const n = countIn(c.id);
    if (n > MAX_CLASS) out.push(B(`${c.name}: ${n} students (max ${MAX_CLASS})`, `${c.name}: សិស្ស ${kh(n)} នាក់ (អតិបរមា ${kh(MAX_CLASS)})`));
  });
  const codes = state.students.map(s => s.code).filter(Boolean);
  const dup = codes.filter((c, i) => codes.indexOf(c) !== i);
  if (dup.length) out.push(B(`Duplicate student IDs: ${[...new Set(dup)].join(', ')}`, `លេខសម្គាល់ស្ទួន: ${[...new Set(dup)].join(', ')}`));
  let incomplete = 0, over = 0;
  state.students.filter(s => s.classId).forEach(s => {
    const lv = lvOfClass(s.classId);
    if (summary(lv, s.id).annual == null) incomplete++;
    for (const k of lvMonths(lv)) if (overMax(lv, monthData('m' + k, s.id))) over++;
  });
  if (incomplete) out.push(B(`${incomplete} student(s) have an incomplete year (waiting for all months)`, `សិស្ស ${kh(incomplete)} នាក់មានឆ្នាំមិនទាន់គ្រប់ (រង់ចាំគ្រប់ខែ)`));
  if (over) out.push(B(`${over} monthly record(s) have a score above the maximum`, `កំណត់ត្រាប្រចាំខែ ${kh(over)} មានពិន្ទុលើសអតិបរមា`));
  return out;
}

/* ================= UI builders ================= */
const classOpts = sel => `<option value="">—</option>` + state.classes.map(c =>
  `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name || '(—)')}</option>`).join('');
const levelOpts = sel => state.levels.map(l => `<option value="${l.id}" ${l.id === sel ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
const clsSelect = (sel, key) => `<select data-ui="${key}">${classOpts(sel)}</select>`;

/* ================= pages ================= */
const pages = {};

pages.dash = () => {
  const males = state.students.filter(s => s.gender === 'M').length;
  const females = state.students.filter(s => s.gender === 'F').length;
  const active = state.students.filter(s => s.status !== 'left').length;
  const checks = runChecks();
  const rows = state.levels.map(lv => {
    const dist = gradeLabels(lv).map(() => 0);
    const sts = state.students.filter(s => s.classId && lvOfClass(s.classId).id === lv.id);
    sts.forEach(s => { const i = gradeIdx(lv, summary(lv, s.id).annual); if (i >= 0) dist[i]++; });
    const txt = gradeLabels(lv).map((g, i) => `${g}: ${kh(dist[i])}`).join(' · ');
    return `<tr><td>${esc(lv.name)}</td><td>${kh(sts.length)}</td><td>${txt}</td></tr>`;
  });
  return `
    <h2>${B('Dashboard', 'ផ្ទាំងស្ថិតិ')}</h2><div class="sub">${B('Module 15 — overview and data checks', 'ម៉ូឌុលទី ១៥ — ទិដ្ឋភាពទូទៅ និងការពិនិត្យទិន្នន័យ')}</div>
    <div class="stats">
      <div class="stat">${B('Students', 'សិស្សសរុប')}<b>${kh(state.students.length)}</b></div>
      <div class="stat">${B('Active', 'កំពុងរៀន')}<b>${kh(active)}</b></div>
      <div class="stat">${B('Female', 'ស្រី')}<b>${kh(females)}</b></div>
      <div class="stat">${B('Male', 'ប្រុស')}<b>${kh(males)}</b></div>
      <div class="stat">${B('Classes', 'ថ្នាក់')}<b>${kh(state.classes.length)}</b></div>
      <div class="stat">${B('Teachers', 'គ្រូ')}<b>${kh(state.teachers.length)}</b></div>
    </div>
    <div class="card"><h3>${B('Annual grade distribution by level', 'ការបែងចែកនិទ្ទេសប្រចាំឆ្នាំ តាមកម្រិត')}</h3>
      <table><tr><th>${B('Level', 'កម្រិត')}</th><th>${B('Students', 'សិស្ស')}</th><th>${B('Grades', 'និទ្ទេស')}</th></tr>
      ${rows.join('')}</table>
      <div class="small">${B('Grades are shown with the level\'s own scale (K1/Y1 out of 10; Y7+ F–A out of 50).', 'និទ្ទេសបង្ហាញតាមមាត្រដ្ឋានរបស់កម្រិតនីមួយៗ (K1/Y1 ពី ១០; Y7 ដល់ Y12 ពី ៥០ F–A)។')}</div>
    </div>
    <div class="card"><h3>${B('Data checks', 'ការពិនិត្យទិន្នន័យ')}</h3>
      ${checks.length ? '<ul>' + checks.map(c => `<li class="bad">${esc(c)}</li>`).join('') + '</ul>' : `<div class="good">${B('No problems found.', 'មិនឃើញបញ្ហាទេ។')}</div>`}
    </div>
    <div class="card"><h3>${B('Activity log', 'កំណត់ហេតុសកម្មភាព')}</h3>
      <table><tr><th>${B('Time', 'ពេលវេលា')}</th><th>${B('Action', 'សកម្មភាព')}</th></tr>
      ${state.log.slice(0, 20).map(l => `<tr><td>${esc(l.t)}</td><td>${esc(l.msg)}</td></tr>`).join('') || `<tr><td colspan="2">${B('No activity yet', 'មិនទាន់មានសកម្មភាព')}</td></tr>`}
      </table></div>`;
};

pages.school = () => {
  const s = state.school;
  return `
    <h2>${B('School Setup', 'ព័ត៌មានសាលា')}</h2><div class="sub">${B('Module 2 — school information and academic year', 'ម៉ូឌុលទី ២ — ព័ត៌មានសាលា និងឆ្នាំសិក្សា')}</div>
    <div class="card">
      <div class="row"><label>${B('School name', 'ឈ្មោះសាលា')} <input class="wide" data-school="name" value="${esc(s.name)}"></label>
        <label>${B('Code', 'កូដ')} <input data-school="code" value="${esc(s.code)}"></label></div>
      <div class="row"><label>${B('Address', 'អាសយដ្ឋាន')} <input class="wide" data-school="address" value="${esc(s.address)}"></label></div>
      <div class="row"><label>${B('Academic year', 'ឆ្នាំសិក្សា')} <input data-school="year" value="${esc(s.year)}"></label>
        <label>${B('Start', 'ថ្ងៃចូលរៀន')} <input type="date" data-school="start" value="${esc(s.start)}"></label>
        <label>${B('End', 'ថ្ងៃបញ្ចប់')} <input type="date" data-school="end" value="${esc(s.end)}"></label></div>
    </div>
    <div class="card"><h3>${B('Backup & restore (keep a copy before changing anything)', 'បម្រុងទុក និងស្ដារទិន្នន័យ (រក្សាច្បាប់ចម្លងមុនធ្វើការផ្លាស់ប្ដូរ)')}</h3>
      <div class="row"><button class="btn" data-act="backup">${B('Export backup (.json)', 'នាំចេញច្បាប់បម្រុងទុក (.json)')}</button>
        <label class="btn light" data-admin style="cursor:pointer">${B('Restore from file', 'ស្ដារពីឯកសារ')} <input type="file" id="restoreFile" accept="application/json" hidden></label></div>
    </div>`;
};

pages.levels = () => {
  const lv = lvById(ui.lvl) || state.levels[0];
  return `
    <h2>${B('Curriculum & Grading Rules', 'កម្មវិធីសិក្សា និងច្បាប់ពិន្ទុ')}</h2>
    <div class="sub">${B('Module 19 — rules per level. Nothing is hard-coded: change a level here and Module 12 recalculates. Items marked ASSUMPTION in the roadmap still need checking against the Excel files.', 'ម៉ូឌុលទី ១៩ — ច្បាប់តាមកម្រិត។ គ្មានតម្លៃថេរក្នុងកូដទេ។ ចំណុចដែលជា "ការសន្មត់" ក្នុងផែនការនៅតម្រូវឱ្យផ្ទៀងផ្ទាត់ជាមួយ Excel។')}</div>
    <div class="card" style="overflow-x:auto"><table>
      <tr><th>${B('Level', 'កម្រិត')}</th><th>${B('Subjects', 'មុខវិជ្ជា')}</th><th>${B('Items in average', 'ធាតុក្នុងមធ្យមភាគ')}</th><th>${B('Divisor', 'តួចែក')}</th><th>${B('Scale', 'មាត្រដ្ឋាន')}</th><th>${B('Sem 1 months / exam', 'ខែឆមាស ១ / ប្រឡង')}</th><th>${B('Sem 2 months / exam', 'ខែឆមាស ២ / ប្រឡង')}</th></tr>
      ${state.levels.map(l => `<tr><td><button class="btn light" data-act="pick-level" data-id="${l.id}">${esc(l.name)}</button></td>
        <td>${kh(l.subjects.length)}</td><td>${kh(l.subjects.length + (l.includePart ? 1 : 0))}</td><td>${kh(l.divisor)}</td>
        <td>${l.scale === 'fifty' ? 'F–A /50' : '/10'}</td><td>${l.sem1.map(kh).join(', ')} / ${kh(l.exam1)}</td><td>${l.sem2.map(kh).join(', ')} / ${kh(l.exam2)}</td></tr>`).join('')}
    </table>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="add-level">${B('+ Add level', '+ បន្ថែមកម្រិត')}</button></div></div>
    <div class="card"><h3>${B('Editing', 'កែប្រែ')}: ${esc(lv.name)}</h3>
      <div class="row"><label>${B('Subjects (one per line)', 'មុខវិជ្ជា (មួយបន្ទាត់ក្នុងមួយ)')}</label></div>
      <textarea rows="${Math.max(lv.subjects.length, 4)}" data-lvl="subjects">${esc(lv.subjects.join('\n'))}</textarea>
      <div class="row" style="margin-top:10px">
        <label><input type="checkbox" data-lvl="includePart" ${lv.includePart ? 'checked' : ''}> ${B('Participation counts as an item', 'ការចូលរួមជាធាតុមួយក្នុងមធ្យមភាគ')}</label>
        <label>${B('Divisor', 'តួចែក')} <input type="number" step="any" data-lvl="divisor" value="${lv.divisor}"></label>
        <label>${B('Scale', 'មាត្រដ្ឋាន')} <select data-lvl="scale"><option value="ten" ${lv.scale === 'ten' ? 'selected' : ''}>${B('out of 10', 'ពី ១០')}</option><option value="fifty" ${lv.scale === 'fifty' ? 'selected' : ''}>${B('F–A out of 50', 'F–A ពី ៥០')}</option></select></label>
      </div>
      <div class="row">
        <label>${B('Sem 1 months', 'ខែឆមាស ១')} <input data-lvl="sem1" value="${lv.sem1.join(',')}"></label>
        <label>${B('Sem 1 exam', 'ប្រឡងឆមាស ១')} <input type="number" data-lvl="exam1" value="${lv.exam1}"></label>
        <label>${B('Sem 2 months', 'ខែឆមាស ២')} <input data-lvl="sem2" value="${lv.sem2.join(',')}"></label>
        <label>${B('Sem 2 exam', 'ប្រឡងឆមាស ២')} <input type="number" data-lvl="exam2" value="${lv.exam2}"></label>
      </div>
      <div class="row">
        <label>${B('Absence base', 'មូលដ្ឋានអវត្តមាន')} <input type="number" step="any" data-lvl="attBase" value="${lv.attBase}"></label>
        <label>${B('Deduction per permitted (P)', 'កាត់ក្នុងមួយច្បាប់ (P)')} <input type="number" step="any" data-lvl="penP" value="${lv.penP}"></label>
        <label>${B('Deduction per unexcused (A)', 'កាត់ក្នុងមួយអត់ច្បាប់ (A)')} <input type="number" step="any" data-lvl="penA" value="${lv.penA}"></label>
      </div>
      <div class="small">${B('Changing the subject list keeps existing scores by position; check the subjects after editing.', 'ការផ្លាស់ប្ដូរបញ្ជីមុខវិជ្ជាអាចប្ដូរទីតាំងពិន្ទុ សូមពិនិត្យបន្ទាប់ពីកែ។')}</div>
    </div>`;
};

/* ================= create class form ================= */
function newClassForm() {
  const d = ui.classDraft || {};
  return `<div class="card nf-card" id="newClass">
    <div class="nf-head"><h3>${B('Create class', 'បង្កើតថ្នាក់')}</h3></div>
    ${ui.classError ? `<div class="nf-error">${esc(ui.classError)}</div>` : ''}
    <fieldset class="nf-section">
      <legend>${B('Class details', 'ព័ត៌មានថ្នាក់')}</legend>
      <div class="nf-grid">
        <label class="nf-field"><span class="nf-lbl">${B('Class name', 'ឈ្មោះថ្នាក់')}<span class="req" aria-hidden="true">*</span></span>
          <input data-cf="name" value="${esc(d.name ?? '')}"></label>
        <label class="nf-field"><span class="nf-lbl">${B('Level', 'កម្រិត')}</span>
          <select data-cf="levelId">${levelOpts(d.levelId || 'K1')}</select></label>
        <label class="nf-field"><span class="nf-lbl">${B('Homeroom teacher', 'គ្រូបន្ទុកថ្នាក់')}</span>
          <select data-cf="teacherId"><option value="">—</option>${state.teachers.map(t => `<option value="${t.id}" ${t.id === d.teacherId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
      </div>
    </fieldset>
    <div class="nf-actions">
      <button class="btn" data-act="save-class">${B('Create class', 'បង្កើតថ្នាក់')}</button>
      <button class="btn light" data-act="cancel-class">${B('Cancel', 'បោះបង់')}</button>
      <span class="small nf-hint">${B('Class name is required and must be unique. Students join a class from the Students page.', 'ត្រូវបញ្ចូលឈ្មោះថ្នាក់ ហើយមិនឲ្យស្ទួន។ សិស្សចូលថ្នាក់ពីទំព័រសិស្ស។')}</span>
    </div>
  </div>`;
}

function saveNewClass() {
  const d = {};
  document.querySelectorAll('[data-cf]').forEach(el => { d[el.dataset.cf] = el.value.trim(); });
  ui.classDraft = d;
  let err = '';
  if (!d.name) err = B('Please enter a class name.', 'សូមបញ្ចូលឈ្មោះថ្នាក់។');
  else if (state.classes.some(c => c.name.trim().toLowerCase() === d.name.toLowerCase()))
    err = B(`A class named "${d.name}" already exists.`, `មានថ្នាក់ឈ្មោះ "${d.name}" រួចហើយ។`);
  else if (!state.levels.some(l => l.id === d.levelId)) err = B('Please choose a level.', 'សូមជ្រើសកម្រិត។');
  if (err) { ui.classError = err; render(); return; }
  state.classes.push({ id: uid(), name: d.name, teacherId: d.teacherId || '', levelId: d.levelId });
  logAct(B('Class created: ', 'បានបង្កើតថ្នាក់: ') + d.name);
  ui.newClass = false; ui.classDraft = {}; ui.classError = '';
  save(); render();
}

pages.teachers = () => `
  <h2>${B('Teachers & Classes', 'គ្រូ និងថ្នាក់')}</h2><div class="sub">${B('Module 3 — teachers, classes, levels and assignments (max ' + MAX_CLASS + ' students per class)', 'ម៉ូឌុលទី ៣ — គ្រូ ថ្នាក់ កម្រិត និងការចាត់តាំង (អតិបរមា ' + kh(MAX_CLASS) + ' នាក់ក្នុងថ្នាក់)')}</div>
  <div class="card"><h3>${B('Teachers', 'គ្រូ')} <button class="btn" data-act="add-teacher">${B('+ Add', '+ បន្ថែម')}</button></h3>
    <table><tr><th>${B('Name', 'ឈ្មោះ')}</th><th>${B('Phone', 'លេខទូរស័ព្ទ')}</th><th></th></tr>
    ${state.teachers.map(t => `<tr>
      <td><input class="wide" data-ent="teachers" data-id="${t.id}" data-f="name" value="${esc(t.name)}"></td>
      <td><input data-ent="teachers" data-id="${t.id}" data-f="phone" value="${esc(t.phone)}"></td>
      <td><button class="btn danger" data-act="del-teacher" data-id="${t.id}">${B('Delete', 'លុប')}</button></td></tr>`).join('')}
    </table></div>
  ${ui.newClass ? newClassForm() : ''}
  <div class="card"><h3>${B('Classes', 'ថ្នាក់')} <button class="btn" data-act="add-class">${B('+ Add', '+ បន្ថែម')}</button></h3>
    <table><tr><th>${B('Class', 'ថ្នាក់')}</th><th>${B('Level', 'កម្រិត')}</th><th>${B('Homeroom teacher', 'គ្រូបន្ទុកថ្នាក់')}</th><th>${B('Students', 'សិស្ស')}</th><th></th></tr>
    ${state.classes.map(c => `<tr>
      <td><input data-ent="classes" data-id="${c.id}" data-f="name" value="${esc(c.name)}"></td>
      <td><select data-ent="classes" data-id="${c.id}" data-f="levelId">${levelOpts(c.levelId)}</select></td>
      <td><select data-ent="classes" data-id="${c.id}" data-f="teacherId"><option value="">—</option>
        ${state.teachers.map(t => `<option value="${t.id}" ${t.id === c.teacherId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td>
      <td class="${countIn(c.id) > MAX_CLASS ? 'bad' : ''}">${kh(countIn(c.id))} / ${kh(MAX_CLASS)}</td>
      <td><button class="btn danger" data-act="del-class" data-id="${c.id}">${B('Delete', 'លុប')}</button></td></tr>`).join('')}
    </table></div>`;

pages.students = () => `
  <h2>${B('Students', 'សិស្ស')}</h2><div class="sub">${B('Module 4 — student profiles. Contact details are personal data: keep backups private.', 'ម៉ូឌុលទី ៤ — ប្រវត្តិរូបសិស្ស។ លេខទូរស័ព្ទ និងអាសយដ្ឋានជាទិន្នន័យផ្ទាល់ខ្លួន។')}</div>
  ${ui.newStudent ? newStudentForm() : ''}
  <div class="card"><div class="row"><button class="btn" data-act="add-student">${B('+ Add student', '+ បន្ថែមសិស្ស')}</button>
      <button class="btn light" data-act="export-students">${B('Export to Excel', 'នាំចេញទៅ Excel')}</button>
      <input id="stuSearch" data-search="students" style="width:280px" placeholder="${esc(B('Search name, ID or class', 'ស្វែងរកឈ្មោះ លេខសម្គាល់ ឬថ្នាក់'))}">
      <span class="small" id="stuCount">${kh(state.students.length)} ${B('students', 'នាក់')}</span></div>
    <table class="stu-table"><tr><th>${B('ID', 'លេខសម្គាល់')}</th><th>${B('Name', 'ឈ្មោះ')}</th><th>${B('Gender', 'ភេទ')}</th><th>${B('Class', 'ថ្នាក់')}</th><th>${B('Date of birth', 'ថ្ងៃកំណើត')}</th><th>${B('Father', 'ឪពុក')}</th><th>${B('Mother', 'ម្ដាយ')}</th><th>${B('Phone', 'ទូរស័ព្ទ')}</th><th>${B('Parent phone', 'ទូរស័ព្ទអាណាព្យាបាល')}</th><th>${B('Address', 'អាសយដ្ឋាន')}</th><th>${B('Joined', 'ថ្ងៃចូល')}</th><th>${B('Status', 'ស្ថានភាព')}</th><th>${B('Note', 'លក្ខណៈពិសេស')}</th><th></th></tr>
    ${state.students.map(s => {
      const c = classById(s.classId);
      const search = [s.code, s.name, c ? c.name : ''].join(' ').toLowerCase();
      const e = (f, v, cls = '') => `<input ${cls ? `class="${cls}"` : ''} data-ent="students" data-id="${s.id}" data-f="${f}" value="${esc(v)}">`;
      const d = (f, v) => `<input type="date" data-ent="students" data-id="${s.id}" data-f="${f}" value="${esc(v)}">`;
      return `<tr data-srow data-search-text="${esc(search)}">
      <td>${e('code', s.code)}</td>
      <td>${e('name', s.name, 'wide')}</td>
      <td><select data-ent="students" data-id="${s.id}" data-f="gender"><option value="M" ${s.gender === 'M' ? 'selected' : ''}>${B('M', 'ប្រុស')}</option><option value="F" ${s.gender !== 'M' ? 'selected' : ''}>${B('F', 'ស្រី')}</option></select></td>
      <td><select data-ent="students" data-id="${s.id}" data-f="classId">${classOpts(s.classId)}</select></td>
      <td>${d('dob', s.dob)}</td>
      <td>${e('father', s.father, 'wide')}</td>
      <td>${e('mother', s.mother, 'wide')}</td>
      <td>${e('phone', s.phone)}</td>
      <td>${e('parentPhone', s.parentPhone)}</td>
      <td>${e('address', s.address, 'wide')}</td>
      <td>${d('joined', s.joined)}</td>
      <td><select data-ent="students" data-id="${s.id}" data-f="status"><option value="active" ${s.status !== 'left' ? 'selected' : ''}>${B('Active', 'កំពុងរៀន')}</option><option value="left" ${s.status === 'left' ? 'selected' : ''}>${B('Left', 'ឈប់រៀន')}</option></select></td>
      <td>${e('note', s.note, 'wide')}</td>
      <td style="white-space:nowrap"><button class="btn light" data-act="edit-student" data-id="${s.id}">${B('Edit', 'កែ')}</button>
        <button class="btn danger" data-act="del-student" data-id="${s.id}">${B('Delete', 'លុប')}</button></td></tr>`;
    }).join('')}
    </table></div>`;

pages.calendar = () => `
  <h2>${B('Calendar', 'ប្រតិទិន')}</h2><div class="sub">${B('Module 5 — one calendar for all classes. H = holiday, N = removed day. Lunar dates not yet included.', 'ម៉ូឌុលទី ៥ — ប្រតិទិនតែមួយសម្រាប់ទាំងអស់។ H = ថ្ងៃសម្រាក, N = ថ្ងៃដកចេញ។ កាលបរិច្ឆេទចន្ទគតិមិនទាន់បញ្ចូល។')}</div>
  <div class="card"><div class="row"><button class="btn" data-act="add-holiday">${B('+ Add day', '+ បន្ថែមថ្ងៃ')}</button></div>
    <table><tr><th>${B('Date', 'កាលបរិច្ឆេទ')}</th><th>${B('Type', 'ប្រភេទ')}</th><th>${B('Note', 'កំណត់សម្គាល់')}</th><th></th></tr>
    ${state.holidays.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(h => `<tr>
      <td><input type="date" data-ent="holidays" data-id="${h.id}" data-f="date" value="${esc(h.date)}"></td>
      <td><select data-ent="holidays" data-id="${h.id}" data-f="type"><option value="H" ${h.type === 'H' ? 'selected' : ''}>${B('H – holiday', 'H – ថ្ងៃសម្រាក')}</option><option value="N" ${h.type === 'N' ? 'selected' : ''}>${B('N – removed', 'N – ថ្ងៃដកចេញ')}</option></select></td>
      <td><input class="wide" data-ent="holidays" data-id="${h.id}" data-f="note" value="${esc(h.note)}"></td>
      <td><button class="btn danger" data-act="del-holiday" data-id="${h.id}">${B('Delete', 'លុប')}</button></td></tr>`).join('')}
    </table></div>`;

pages.import = () => `
  <h2>${B('Import Students', 'នាំចូលសិស្ស')}</h2><div class="sub">${B('Module 6 — paste CSV: <code>ID,name,gender(M/F or ប្រុស/ស្រី),class name</code>, one per line. Put a name in double quotes if it has a comma. The class must exist and not be full.', 'ម៉ូឌុលទី ៦ — បិទភ្ជាប់ជា CSV: <code>លេខសម្គាល់,ឈ្មោះ,ភេទ(M/F),ឈ្មោះថ្នាក់</code>។ ថ្នាក់ត្រូវមាន និងមិនពេញ។')}</div>
  <div class="card"><textarea id="imp" rows="8" placeholder="S001,Sok Dara,F,K1A&#10;S002,Chan Vuthy,M,K1A"></textarea>
    <div class="row"><button class="btn" data-act="do-import">${B('Import', 'នាំចូល')}</button><span id="impMsg"></span></div></div>`;

function entryRow(lv, s, mkey) {
  const k = mkey.slice(1);
  const r = monthData(mkey, s.id) || {};
  const c = monthCalc(lv, mkey, s.id);
  const mx = maxOf(lv);
  const inp = (f, w = 60, max = '') => `<td><input type="number" step="any" min="0" ${max ? `max="${max}"` : ''} style="width:${w}px" data-mkey="${mkey}" data-sid="${s.id}" data-f="${f}" value="${r[f] ?? ''}"></td>`;
  const warn = [];
  if (c && !c.complete) warn.push(B('incomplete', 'មិនទាន់គ្រប់'));
  if (overMax(lv, r)) warn.push(B('above max', 'លើសអតិបរមា'));
  return `<tr data-row data-mkey="${mkey}" data-sid="${s.id}" data-lv="${lv.id}">
    <td>${esc(s.name)}</td>
    ${inp('P')}${inp('S')}${inp('A')}${inp('blue')}${inp('yellow')}${inp('red')}${inp('hwDone')}${inp('hwTotal')}${inp('praise')}${inp('punish')}
    ${lv.subjects.map((_, i) => inp('subj' + i, 60, mx)).join('')}
    ${isExam(lv, k) ? inp('exam', 70, mx) : ''}
    <td class="calc" data-calc="part">${c ? fmt(c.part) : '-'}</td>
    <td class="calc" data-calc="avg">${c ? fmt(c.avg) : '-'}</td>
    <td class="warn" data-calc="warn">${warn.join(', ')}</td></tr>`;
}

pages.entry = () => {
  const sts = studentsIn(ui.cls);
  const lv = ui.cls ? lvOfClass(ui.cls) : state.levels[0];
  const months = lvMonths(lv);
  if (!months.includes(ui.mkey.slice(1))) ui.mkey = 'm' + months[0];
  const k = ui.mkey.slice(1);
  return `
    <h2>${B('Monthly Entry', 'បញ្ចូលប្រចាំខែ')}</h2><div class="sub">${B('Modules 7–11 — attendance (P permitted, S sick, A unexcused), lateness, homework, cards, subject scores. Columns follow the class level.', 'ម៉ូឌុលទី ៧–១១ — អវត្តមាន (P ច្បាប់, S ឈឺ, A អត់ច្បាប់) មកយឺត កិច្ចការផ្ទះ ប័ណ្ណ និងពិន្ទុមុខវិជ្ជា។ ជួរឈររៀបតាមកម្រិតថ្នាក់។')}</div>
    <div class="row">${B('Class', 'ថ្នាក់')} ${clsSelect(ui.cls, 'cls')}
      ${B('Month', 'ខែ')} <select data-ui="mkey">${months.map(x => `<option value="m${x}" ${x === k ? 'selected' : ''}>${mLabel(x, isExam(lv, x))}</option>`).join('')}</select>
      ${ui.cls ? `<span class="small">${B('Level', 'កម្រិត')}: ${esc(lv.name)}</span>` : ''}
    </div>
    ${ui.cls ? `<div class="card" style="overflow-x:auto"><table>
      <tr><th>${B('Student', 'សិស្ស')}</th><th>P</th><th>S</th><th>A</th><th>${B('Blue', 'ខៀវ')}</th><th>${B('Yellow', 'លឿង')}</th><th>${B('Red', 'ក្រហម')}</th><th>${B('HW done', 'ធ្វើហើយ')}</th><th>${B('HW total', 'សរុប')}</th><th>${B('Praise', 'សរសើរ')}</th><th>${B('Punish', 'ពិន័យ')}</th>
      ${lv.subjects.map(n => `<th>${esc(n)}</th>`).join('')}${isExam(lv, k) ? `<th>${B('Exam', 'ប្រឡង')}</th>` : ''}<th>${B('Participation', 'ការចូលរួម')}</th><th>${B('Average', 'មធ្យមភាគ')}</th><th></th></tr>
      ${sts.map(s => entryRow(lv, s, 'm' + k)).join('') || `<tr><td colspan="30">${B('No students in this class.', 'មិនមានសិស្សក្នុងថ្នាក់នេះ។')}</td></tr>`}
    </table></div>` : `<div class="card">${B('Choose a class to enter data.', 'សូមជ្រើសថ្នាក់ដើម្បីបញ្ចូលទិន្នន័យ។')}</div>`}`;
};

pages.results = () => {
  const sts = studentsIn(ui.rcls);
  const lv = ui.rcls ? lvOfClass(ui.rcls) : state.levels[0];
  const rk = ui.rcls ? rankMap(ui.rcls) : {};
  const rows = sts.map(s => ({ s, sm: summary(lv, s.id) }));
  const honor = rows.filter(r => rk[r.s.id] && rk[r.s.id] <= 5).sort((a, b) => rk[a.s.id] - rk[b.s.id]);
  const cols = lvMonths(lv);
  // Exam months show the same monthly average as the Score Sheet (not the exam mark alone)
  const cell = (s, sm, k) => {
    if (isExam(lv, k)) { const c = monthCalc(lv, 'm' + k, s.id); return c ? fmt(c.avg) : '-'; }
    return fmt(sm.a[k]);
  };
  return `
    <h2>${B('Results & Ranking', 'លទ្ធផល និងចំណាត់ថ្នាក់')}</h2><div class="sub">${B('Modules 12–13 — monthly, semester and annual averages, ranking and honor roll. Semesters wait until every month is complete.', 'ម៉ូឌុលទី ១២–១៣ — មធ្យមភាគ ឆមាស ឆ្នាំ ចំណាត់ថ្នាក់ និងតារាងកិត្តិយស។ ឆមាសនឹងបង្ហាញពេលគ្រប់ខែ។')}</div>
    <div class="row">${B('Class', 'ថ្នាក់')} ${clsSelect(ui.rcls, 'rcls')}
      ${ui.rcls ? `<button class="btn light" data-act="csv">${B('Export CSV (certificate / MoEYS list — format to confirm)', 'នាំចេញ CSV (បញ្ជីសញ្ញាបត្រ / ក្រសួង — ទម្រង់ត្រូវបញ្ជាក់)')}</button>` : ''}</div>
    ${ui.rcls ? `
    <div class="card" style="overflow-x:auto"><table>
      <tr><th>${B('Rank', 'លំដាប់')}</th><th>${B('Student', 'សិស្ស')}</th>${cols.map(k => `<th>${isExam(lv, k) ? mLabel(k, true) : mLabel(k, false)}</th>`).join('')}<th>${B('Sem 1', 'ឆមាស ១')}</th><th>${B('Sem 2', 'ឆមាស ២')}</th><th>${B('Annual', 'ប្រចាំឆ្នាំ')}</th><th>${B('Grade', 'និទ្ទេស')}</th></tr>
      ${rows.map(({ s, sm }) => `<tr><td>${rk[s.id] ? kh(rk[s.id]) : '-'}</td><td>${esc(s.name)}</td>
        ${cols.map(k => `<td>${cell(s, sm, k)}</td>`).join('')}
        <td>${sm.sem1 != null ? fmt(sm.sem1) : `<span class="warn">${B('incomplete', 'មិនទាន់គ្រប់')}</span>`}</td>
        <td>${sm.sem2 != null ? fmt(sm.sem2) : `<span class="warn">${B('incomplete', 'មិនទាន់គ្រប់')}</span>`}</td>
        <td class="calc">${fmt(sm.annual)}</td><td>${gradeName(lv, sm.annual)}</td></tr>`).join('') || `<tr><td colspan="20">${B('No students.', 'គ្មានសិស្ស។')}</td></tr>`}
    </table></div>
    <div class="card"><h3>${B('Honor roll (top 5)', 'តារាងកិត្តិយស (៥ លំដាប់ដំបូង)')}</h3>
      <table><tr><th>${B('Rank', 'លំដាប់')}</th><th>${B('Student', 'សិស្ស')}</th><th>${B('Annual', 'ប្រចាំឆ្នាំ')}</th></tr>
      ${honor.map(({ s, sm }) => `<tr><td>${kh(rk[s.id])}</td><td>${esc(s.name)}</td><td>${fmt(sm.annual)}</td></tr>`).join('') || `<tr><td colspan="3">${B('No ranked students yet.', 'មិនទាន់មានសិស្សដែលបានចំណាត់ថ្នាក់')}</td></tr>`}
      </table></div>` : `<div class="card">${B('Choose a class.', 'សូមជ្រើសថ្នាក់')}</div>`}`;
};

pages.card = () => {
  const sts = studentsIn(ui.rcls);
  const s = state.students.find(x => x.id === ui.rsid);
  const rk = ui.rcls ? rankMap(ui.rcls) : {};
  let body = `<div class="card">${B('Choose a class and a student.', 'សូមជ្រើសថ្នាក់ និងសិស្ស')}</div>`;
  if (s) {
    const lv = lvOfClass(s.classId);
    const sm = summary(lv, s.id);
    const c = classById(s.classId);
    const cm = state.comments[s.id] || {};
    body = `<div class="card card-print" id="printArea">
      <h2 style="text-align:center">${esc(state.school.name) || B('School', 'សាលា')}</h2>
      <div style="text-align:center">${B('Student report card', 'សៀវភៅតាមដានសិស្ស')} · ${B('Academic year', 'ឆ្នាំសិក្សា')} ${esc(state.school.year)}</div>
      <p><b>${B('Student', 'ឈ្មោះសិស្ស')}:</b> ${esc(s.name)} (${esc(s.code)}) · <b>${B('Gender', 'ភេទ')}:</b> ${s.gender === 'M' ? B('M', 'ប្រុស') : B('F', 'ស្រី')} · <b>${B('Class', 'ថ្នាក់')}:</b> ${esc(c ? c.name : '')} (${esc(lv.name)})
        · <b>${B('Rank', 'លំដាប់')}:</b> ${rk[s.id] ? kh(rk[s.id]) : '-'}</p>
      <table><tr><th>${B('Month', 'ខែ')}</th><th>${B('Attendance', 'អវត្តមាន')}</th><th>${B('Lateness', 'មកយឺត')}</th><th>${B('Cards', 'ប័ណ្ណ')}</th><th>${B('Homework', 'កិច្ចការផ្ទះ')}</th><th>${B('Participation', 'ការចូលរួម')}</th><th>${B('Average', 'មធ្យមភាគ')}</th></tr>
      ${lvMonths(lv).filter(k => !isExam(lv, k)).map(k => {
        const x = monthCalc(lv, 'm' + k, s.id);
        return `<tr><td>${mLabel(k, false)}</td>${x
          ? `<td>${fmt(x.att8)}</td><td>${fmt(x.late)}</td><td>${fmt(x.card)}</td><td>${fmt(x.hw)}</td><td>${fmt(x.part)}</td><td class="calc">${x.complete ? fmt(x.avg) : B('incomplete', 'មិនទាន់គ្រប់')}</td>`
          : '<td colspan="6">—</td>'}</tr>`;
      }).join('')}
      </table>
      <table style="margin-top:12px"><tr><th>${B('Sem 1', 'ឆមាស ១')}</th><th>${B('Sem 2', 'ឆមាស ២')}</th><th>${B('Annual', 'ប្រចាំឆ្នាំ')}</th><th>${B('Grade', 'និទ្ទេស')}</th></tr>
        <tr><td>${fmt(sm.sem1)}</td><td>${fmt(sm.sem2)}</td><td class="calc">${fmt(sm.annual)}</td><td>${gradeName(lv, sm.annual)}</td></tr></table>
      <p><b>${B('Teacher comment', 'មតិគ្រូ')}:</b> ${esc(cm.teacher)}</p>
      <p><b>${B('Parent comment', 'មតិអាណាព្យាបាល')}:</b> ${esc(cm.parent)}</p>
      <p style="margin-top:40px;display:flex;justify-content:space-between"><span>${B('Homeroom teacher signature', 'ហត្ថលេខាគ្រូប្រចាំថ្នាក់')}</span><span>${B('Deputy director signature', 'ហត្ថលេខានាយករង')}</span><span>${B('Director signature', 'ហត្ថលេខានាយក')}</span></p>
    </div>
    <div class="card noprint">
      <div class="row"><label>${B('Teacher comment', 'មតិគ្រូ')}</label></div>
      <textarea rows="2" data-comment="teacher" data-sid="${s.id}">${esc(cm.teacher)}</textarea>
      <div class="row" style="margin-top:8px"><label>${B('Parent comment', 'មតិអាណាព្យាបាល')}</label></div>
      <textarea rows="2" data-comment="parent" data-sid="${s.id}">${esc(cm.parent)}</textarea>
    </div>`;
  }
  return `
    <div class="noprint">
      <h2>${B('Report Card', 'សៀវភៅតាមដានសិស្ស')}</h2><div class="sub">${B('Modules 14 and 16 — per-student report, printable', 'ម៉ូឌុលទី ១៤ និង ១៦ — របាយការណ៍ម្នាក់ៗ អាចបោះពុម្ពបាន')}</div>
      <div class="row">${B('Class', 'ថ្នាក់')} ${clsSelect(ui.rcls, 'rcls')}
        ${B('Student', 'សិស្ស')} <select data-ui="rsid"><option value="">—</option>${sts.map(x => `<option value="${x.id}" ${x.id === ui.rsid ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        ${s ? `<button class="btn" data-act="print">${B('Print', 'បោះពុម្ព')}</button>` : ''}</div>
    </div>${body}`;
};

/* Monthly score sheet laid out like the school's Excel sheet (printable, landscape) */
pages.sheet = () => {
  const lv = ui.rcls ? lvOfClass(ui.rcls) : state.levels[0];
  const months = lvMonths(lv);
  if (!months.includes(ui.mkey.slice(1))) ui.mkey = 'm' + months[0];
  const k = ui.mkey.slice(1), exam = isExam(lv, k), mkey = 'm' + k;
  const sts = studentsIn(ui.rcls);
  const calc = sts.map(s => ({ s, r: monthData(mkey, s.id) || {}, c: monthCalc(lv, mkey, s.id) }));
  // rank by this month's average (ties share a rank)
  const scored = calc.filter(x => x.c && x.c.avg != null).sort((a, b) => b.c.avg - a.c.avg);
  const rank = {};
  scored.forEach((x, i) => { rank[x.s.id] = (i > 0 && scored[i - 1].c.avg === x.c.avg) ? rank[scored[i - 1].s.id] : i + 1; });
  const cell = v => v == null ? '' : kh(Number.isInteger(v) ? v.toFixed(2) : v.toFixed(2));
  const cls = (ui.rcls && classById(ui.rcls)) || { name: '' };
  const exCol = exam ? `<th class="vert">${B('Exam', 'ប្រឡង')}</th>` : '';
  return `
    <div class="noprint">
      <h2>${B('Score Sheet Layout', 'ទម្រង់បញ្ជីពិន្ទុ')}</h2>
      <div class="sub">${B('Same layout as the school\'s monthly score sheet. Print it landscape.', 'ដូចទម្រង់បញ្ជីពិន្ទុប្រចាំខែរបស់សាលា។ បោះពុម្ពជាទិសដេក។')}</div>
      <div class="row">${B('Class', 'ថ្នាក់')} ${clsSelect(ui.rcls, 'rcls')}
        ${B('Month', 'ខែ')} <select data-ui="mkey">${months.map(x => `<option value="m${x}" ${x === k ? 'selected' : ''}>${mLabel(x, isExam(lv, x))}</option>`).join('')}</select>
        ${ui.rcls ? `<button class="btn" data-act="print">${B('Print', 'បោះពុម្ព')}</button>` : ''}</div>
    </div>
    ${ui.rcls ? `<div class="card sheet-page">
      <div class="sheet-head">
        <div><b>${esc(state.school.name) || B('School', 'សាលា')}</b> · ${B('Class', 'ថ្នាក់')} ${esc(cls.name)} (${esc(lv.name)})</div>
        <div><b>${B('Monthly score list', 'បញ្ជីពិន្ទុប្រចាំខែ')}</b> · ${mLabel(k, exam)} · ${B('Year', 'ឆ្នាំសិក្សា')} ${esc(state.school.year)}</div>
      </div>
      <table class="sheet">
        <tr>
          <th class="vert">${B('No.', 'ល.រ')}</th><th class="vert">${B('ID', 'អត្តលេខ')}</th>
          <th class="name">${B('Full name', 'គោត្តនាម និងនាម')}</th><th class="vert">${B('Gender', 'ភេទ')}</th>
          ${lv.subjects.map(n => `<th class="vert">${esc(n)}</th>`).join('')}
          ${exCol}
          ${lv.includePart ? `<th class="vert">${B('Homework + participation', 'កិច្ចការផ្ទះ+ការចូលរួម')}</th>` : ''}
          <th class="vert">${B('Total', 'ពិន្ទុសរុប')}</th><th class="vert">${B('Average', 'មធ្យមភាគ')}</th>
          <th class="vert">${B('Rank', 'ចំណាត់ថ្នាក់')}</th><th class="vert">${B('Grade', 'និទ្ទេស')}</th><th class="vert">${B('Notes', 'ផ្សេងៗ')}</th>
        </tr>
        ${calc.map(({ s, r, c }, i) => `<tr>
          <td class="c">${kh(i + 1)}</td><td class="c">${esc(s.code)}</td><td class="name">${esc(s.name)}</td>
          <td class="c">${s.gender === 'M' ? B('M', 'ប') : B('F', 'ស')}</td>
          ${lv.subjects.map((_, j) => `<td class="n">${cell((r.subj || [])[j])}</td>`).join('')}
          ${exam ? `<td class="n">${cell(r.exam)}</td>` : ''}
          ${lv.includePart ? `<td class="n">${c ? cell(c.part) : ''}</td>` : ''}
          <td class="n">${c ? cell(c.total) : ''}</td>
          <td class="n strong ${c && c.avg != null && c.avg < 5 ? 'low' : ''}">${c && c.avg != null ? cell(c.avg) : ''}</td>
          <td class="c">${rank[s.id] ? kh(rank[s.id]) : ''}</td>
          <td class="c">${c && c.avg != null ? gradeName(lv, c.avg) : ''}</td>
          <td></td></tr>`).join('') || `<tr><td colspan="30">${B('No students in this class.', 'មិនមានសិស្សក្នុងថ្នាក់នេះ។')}</td></tr>`}
      </table>
      <div class="sign"><span>${B('Homeroom teacher', 'គ្រូបន្ទុកថ្នាក់')}</span><span>${B('Deputy director', 'នាយករង')}</span><span>${B('Director', 'នាយក')}</span></div>
    </div>` : `<div class="card">${B('Choose a class.', 'សូមជ្រើសថ្នាក់')}</div>`}`;
};

pages.planned = () => `
  <h2>${B('Not built yet', 'មុខងារមិនទាន់បានសាងសង់')}</h2><div class="sub">${B('Roadmap modules without a screen in this version', 'ម៉ូឌុលក្នុងផែនការ ដែលមិនទាន់មានអេក្រង់ក្នុងកំណែនេះ')}</div>
  <div class="card planned"><ul>
    <li>${B('Module 1 — Users & Roles (login, permissions, access log)', 'ម៉ូឌុលទី ១ — អ្នកប្រើ និងសិទ្ធិ (ចូលប្រព័ន្ធ សិទ្ធិ កំណត់ហេតុចូលមើល)')}</li>
    <li>${B('Module 17 — Parent Portal', 'ម៉ូឌុលទី ១៧ — ផ្ទាំងអាណាព្យាបាល')}</li>
    <li>${B('Module 18 — Promotion & New Academic Year', 'ម៉ូឌុលទី ១៨ — ឡើងថ្នាក់ និងឆ្នាំសិក្សាថ្មី')}</li>
    <li>${B('Module 20 — Student record & certificates (per-subject annual scores, K3 list)', 'ម៉ូឌុលទី ២០ — សៀវភៅសិក្ខាគារិក និងសញ្ញាបត្រ')}</li>
    <li>${B('Module 21 — MoEYS export format (the CSV on Results is a placeholder until the format is confirmed)', 'ម៉ូឌុលទី ២១ — ទម្រង់នាំចេញក្រសួង (CSV ក្នុងលទ្ធផលជាទម្រង់បណ្ដោះអាសន្ន)')}</li>
    <li>${B('Lunar calendar dates (Module 5), grade 10+ tracks (science / social / vocational)', 'កាលបរិច្ឆេទចន្ទគតិ (ម៉ូឌុល ៥) និងផ្លូវសិក្សាថ្នាក់ទី ១០+')}</li>
  </ul></div>`;

/* ================= new student form (Module 4) ================= */
/* ---- Cambodia address lookup: province → district → commune (village is typed) ---- */
const adminOpts = (list, selected) => `<option value="">—</option>` + list.map(x =>
  `<option value="${esc(x.local)}" ${x.local === selected ? 'selected' : ''}>${esc(B(x.english, x.local))}</option>`).join('');
const adminProv = name => ADMIN_UNITS.find(p => p.local === name);
const districtOptions = (prov, sel) => adminOpts((adminProv(prov) || { districts: [] }).districts, sel);
const findCommune = (prov, dist, commune) => {
  const d = ((adminProv(prov) || { districts: [] }).districts).find(x => x.local === dist);
  return d ? d.communes.find(c => c.local === commune) : undefined;
};
const communeOptions = (prov, dist, sel) => {
  const d = ((adminProv(prov) || { districts: [] }).districts).find(x => x.local === dist);
  return adminOpts(d ? d.communes : [], sel);
};
const villageOptions = (prov, dist, commune, sel) => {
  const c = findCommune(prov, dist, commune);
  return adminOpts(c ? c.villages : [], sel);
};

function newStudentForm() {
  const d = ui.draft || {};
  const v = k => esc(d[k] ?? '');
  const req = '<span class="req" aria-hidden="true">*</span>';
  return `<div class="card nf-card" id="newStudent">
    <div class="nf-head">
      <h3>${ui.editId ? B('Edit student profile', 'កែប្រែប្រវត្តិរូបសិស្ស') : B('New student profile', 'ប្រវត្តិរូបសិស្សថ្មី')}</h3>
    </div>
    ${ui.formError ? `<div class="nf-error">${esc(ui.formError)}</div>` : ''}
    ${state.classes.length ? '' : `<div class="nf-error">${B('There are no classes yet. Create one in Teachers & Classes (3) first.', 'មិនទាន់មានថ្នាក់។ សូមបង្កើតថ្នាក់នៅ «គ្រូ និងថ្នាក់ (៣)» ជាមុនសិន។')}</div>`}

    <fieldset class="nf-section">
      <legend>${B('Identity', 'អត្តសញ្ញាណ')}</legend>
      <div class="nf-grid">
        <label class="nf-field">${B('ID', 'លេខសម្គាល់')}
          <input data-nf="code" value="${v('code')}"></label>
        <label class="nf-field"><span class="nf-lbl">${B('Name', 'ឈ្មោះ')}${req}</span>
          <input data-nf="name" value="${v('name')}" required></label>
        <label class="nf-field nf-s1">${B('Gender', 'ភេទ')}
          <select data-nf="gender">
            <option value="F" ${d.gender !== 'M' ? 'selected' : ''}>${B('Female', 'ស្រី')}</option>
            <option value="M" ${d.gender === 'M' ? 'selected' : ''}>${B('Male', 'ប្រុស')}</option></select></label>
        <label class="nf-field nf-s1"><span class="nf-lbl">${B('Class', 'ថ្នាក់')}${req}</span>
          <select data-nf="classId">${classOpts(d.classId)}</select></label>
      </div>
    </fieldset>

    <fieldset class="nf-section">
      <legend>${B('Family & birth', 'គ្រួសារ និងកំណើត')}</legend>
      <div class="nf-grid">
        <label class="nf-field">${B('Date of birth', 'ថ្ងៃខែឆ្នាំកំណើត')}
          <input type="date" data-nf="dob" value="${v('dob')}"></label>
        <label class="nf-field">${B('Father', 'ឈ្មោះឪពុក')}
          <input data-nf="father" value="${v('father')}"></label>
        <label class="nf-field">${B('Mother', 'ឈ្មោះម្ដាយ')}
          <input data-nf="mother" value="${v('mother')}"></label>
      </div>
    </fieldset>

    <fieldset class="nf-section">
      <legend>${B('Contact', 'ទំនាក់ទំនង')}</legend>
      <div class="nf-grid">
        <label class="nf-field">${B('Phone', 'លេខទូរស័ព្ទ')}
          <input data-nf="phone" value="${v('phone')}"></label>
        <label class="nf-field">${B('Parent phone', 'ទូរស័ព្ទអាណាព្យាបាល')}
          <input data-nf="parentPhone" value="${v('parentPhone')}"></label>
      </div>
    </fieldset>

    <fieldset class="nf-section">
      <legend>${B('Address', 'អាសយដ្ឋាន')}</legend>
      <div class="nf-grid">
        <label class="nf-field">${B('Province / City', 'រាជធានី/ខេត្ត')}
          <select data-nf="province" data-admin="province">${adminOpts(ADMIN_UNITS, d.province)}</select></label>
        <label class="nf-field">${B('District / Khan', 'ស្រុក/ខណ្ឌ')}
          <select data-nf="district" data-admin="district">${districtOptions(d.province, d.district)}</select></label>
        <label class="nf-field">${B('Commune / Sangkat', 'ឃុំ/សង្កាត់')}
          <select data-nf="commune" data-admin="commune">${communeOptions(d.province, d.district, d.commune)}</select></label>
        <label class="nf-field">${B('Village', 'ភូមិ')}
          <select data-nf="village" data-admin="village">${villageOptions(d.province, d.district, d.commune, d.village)}</select></label>
      </div>
    </fieldset>

    <fieldset class="nf-section">
      <legend>${B('Enrollment', 'ការចុះឈ្មោះ')}</legend>
      <div class="nf-grid">
        <label class="nf-field">${B('Joined', 'ថ្ងៃចូលរៀន')}
          <input type="date" data-nf="joined" value="${v('joined')}"></label>
        <label class="nf-field">${B('Status', 'ស្ថានភាព')}
          <select data-nf="status">
            <option value="active" ${d.status !== 'left' ? 'selected' : ''}>${B('Active', 'កំពុងរៀន')}</option>
            <option value="left" ${d.status === 'left' ? 'selected' : ''}>${B('Left', 'ឈប់រៀន')}</option></select></label>
        <label class="nf-field nf-wide">${B('Special notes', 'លក្ខណៈពិសេស')}
          <input data-nf="note" value="${v('note')}"></label>
      </div>
    </fieldset>

    <div class="nf-actions">
      <button class="btn" data-act="save-student">${ui.editId ? B('Save changes', 'រក្សាទុកការកែប្រែ') : B('Save student', 'រក្សាទុកសិស្ស')}</button>
      <button class="btn light" data-act="cancel-student">${B('Cancel', 'បោះបង់')}</button>
      <span class="small nf-hint">${B('ID is optional but must be unique. Name and class are required.', 'លេខសម្គាល់មិនចាំបាច់ តែត្រូវតែមិនស្ទួន។ ឈ្មោះ និងថ្នាក់ចាំបាច់។')}</span>
    </div>
  </div>`;
}

function saveNewStudent() {
  const d = {};
  document.querySelectorAll('[data-nf]').forEach(el => { d[el.dataset.nf] = el.value.trim(); });
  ui.draft = d;
  const editing = state.students.find(s => s.id === ui.editId) || null;   // null = creating a new student
  let err = '';
  if (!d.name) err = B('Name is required.', 'សូមបញ្ចូលឈ្មោះសិស្ស។');
  else if (!d.classId) err = B('Please choose a class.', 'សូមជ្រើសថ្នាក់។');
  else if (d.classId !== (editing && editing.classId) && countIn(d.classId) >= MAX_CLASS) err = B(`This class is full (${MAX_CLASS} students).`, `ថ្នាក់នេះពេញហើយ (${kh(MAX_CLASS)} នាក់)។`);
  else if (d.code && state.students.some(s => s.code === d.code && s !== editing)) err = B(`ID ${d.code} already exists.`, `លេខសម្គាល់ ${d.code} មានរួចហើយ។`);
  else if (d.dob && d.dob > todayISO()) err = B('Birth date cannot be in the future.', 'ថ្ងៃកំណើតមិនអាចជាថ្ងៃអនាគតបានទេ។');
  if (err) { ui.formError = err; render(); return; }
  const rec = {
    code: d.code || '', name: d.name, gender: d.gender === 'M' ? 'M' : 'F', classId: d.classId,
    dob: d.dob || '', father: d.father || '', mother: d.mother || '', phone: d.phone || '', parentPhone: d.parentPhone || '',
    village: d.village || '', commune: d.commune || '', district: d.district || '', province: d.province || '',
    address: [d.village, d.commune, d.district, d.province].filter(Boolean).join(', '),
    joined: d.joined || '', status: d.status === 'left' ? 'left' : 'active', note: d.note || ''
  };
  if (editing) {
    Object.assign(editing, rec);
    logAct(B('Student updated: ', 'បានកែប្រែសិស្ស: ') + d.name);
  } else {
    state.students.push({ id: uid(), ...rec });
    logAct(B('Student added: ', 'បានបន្ថែមសិស្ស: ') + d.name);
  }
  ui.newStudent = false; ui.editId = null; ui.draft = {}; ui.formError = '';
  save(); render();
}

/* ================= accounts & roles (Module 1) ================= */
async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function currentUser() {
  const id = sessionStorage.getItem('schoolSystem.uid');
  return state.users.find(u => u.id === id) || null;
}
const roleLabel = r => ({ admin: B('Administrator', 'អ្នកគ្រប់គ្រង'), teacher: B('Teacher', 'គ្រូ'), viewer: B('Viewer (read only)', 'អ្នកមើល (អានតែ)') })[r] || r;
// Viewers can read and print; only administrators see Users & Roles
function canSee(page) {
  const u = currentUser(); if (!u) return false;
  if (page === 'users') return u.role === 'admin';
  if (u.role === 'viewer') return ['dash', 'results', 'sheet', 'records', 'card', 'parent'].includes(page);
  return true;
}

function renderAuth() {
  const first = state.users.length === 0;
  $('#nav').innerHTML = `<h1>${B('School Management', 'ប្រព័ន្ធគ្រប់គ្រងសាលា')}</h1>`;
  $('#app').innerHTML = `<div class="card" style="max-width:420px;margin:40px auto">
    <h2>${first ? B('Create administrator account', 'បង្កើតគណនីអ្នកគ្រប់គ្រង') : B('Log in', 'ចូលប្រព័ន្ធ')}</h2>
    <div class="sub">${first ? B('First time: create the administrator account. Keep the password safe.', 'លើកដំបូង៖ បង្កើតគណនីអ្នកគ្រប់គ្រង។ សូមរក្សាពាក្យសម្ងាត់ឱ្យល្អ។') : ''}</div>
    ${ui.authErr ? `<div class="bad" style="margin-bottom:10px">${esc(ui.authErr)}</div>` : ''}
    <div class="row" style="flex-direction:column;align-items:stretch">
      <label>${B('Username', 'ឈ្មោះអ្នកប្រើ')} <input id="auUser" autocomplete="username"></label>
      <label>${B('Password', 'ពាក្យសម្ងាត់')} <input id="auPass" type="password" autocomplete="current-password"></label>
      <button class="btn" data-act="${first ? 'setup-admin' : 'login'}">${first ? B('Create and enter', 'បង្កើត និងចូល') : B('Log in', 'ចូលប្រព័ន្ធ')}</button>
    </div>
    <div class="row"><button class="btn light" data-lang="en">English</button><button class="btn light" data-lang="km">ខ្មែរ</button></div>
  </div>`;
}

async function doAuth(first) {
  const u = $('#auUser').value.trim(), p = $('#auPass').value;
  if (!u || p.length < 4) {
    ui.authErr = B('Enter a username and a password of at least 4 characters.', 'បញ្ចូលឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់យ៉ាងតិច ៤ តួ។');
    renderAuth(); return;
  }
  const h = await sha256(p);
  if (first) {
    const user = { id: uid(), username: u, hash: h, role: 'admin' };
    state.users.push(user);
    logAct(B('Administrator created: ', 'បានបង្កើតអ្នកគ្រប់គ្រង: ') + u);
    sessionStorage.setItem('schoolSystem.uid', user.id);
    ui.authErr = ''; save(); render(); return;
  }
  const user = state.users.find(x => x.username === u && x.hash === h);
  if (!user) { ui.authErr = B('Wrong username or password.', 'ឈ្មោះ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។'); renderAuth(); return; }
  sessionStorage.setItem('schoolSystem.uid', user.id);
  ui.authErr = ''; ui.page = 'dash';
  logAct(B('Log in: ', 'ចូលប្រព័ន្ធ: ') + user.username); save(); render();
}
function doLogout() {
  const u = currentUser();
  if (u) logAct(B('Log out: ', 'ចេញពីប្រព័ន្ធ: ') + u.username);
  save(); sessionStorage.removeItem('schoolSystem.uid'); ui.page = 'dash'; render();
}
async function addUser() {
  const name = $('#nuName').value.trim(), pass = $('#nuPass').value, role = $('#nuRole').value;
  if (!name || pass.length < 4) { ui.authErr = B('Username and a password of at least 4 characters are required.', 'ត្រូវការឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់យ៉ាងតិច ៤ តួ។'); render(); return; }
  if (state.users.some(u => u.username.toLowerCase() === name.toLowerCase())) { ui.authErr = B('That username already exists.', 'ឈ្មោះអ្នកប្រើនេះមានរួចហើយ។'); render(); return; }
  state.users.push({ id: uid(), username: name, hash: await sha256(pass), role });
  logAct(B('User added: ', 'បានបន្ថែមអ្នកប្រើ: ') + name + ' (' + role + ')');
  ui.authErr = ''; save(); render();
}
function delUser(id) {
  const me = currentUser();
  const target = state.users.find(u => u.id === id);
  if (!target || target.id === me.id) return;
  if (target.role === 'admin' && state.users.filter(u => u.role === 'admin').length <= 1) {
    ui.authErr = B('At least one administrator must remain.', 'ត្រូវរក្សាអ្នកគ្រប់គ្រងយ៉ាងតិច ១ នាក់។'); render(); return;
  }
  if (!confirm(B('Delete this user?', 'លុបអ្នកប្រើនេះ?'))) return;
  state.users = state.users.filter(u => u.id !== id);
  logAct(B('User deleted: ', 'បានលុបអ្នកប្រើ: ') + target.username);
  ui.authErr = ''; save(); render();
}

// Viewers may only read and print: lock editing fields and hide action buttons
function applyRole() {
  const u = currentUser(); if (!u) return;
  document.querySelectorAll('[data-admin]').forEach(el => { if (u.role !== 'admin') el.style.display = 'none'; });
  if (u.role !== 'viewer') return;
  document.querySelectorAll('#app [data-act]').forEach(el => {
    if (!['print', 'records-csv', 'csv', 'parent-check'].includes(el.dataset.act)) el.style.display = 'none';
  });
  document.querySelectorAll('#app [data-ent], #app [data-school], #app [data-mkey], #app [data-lvl], #app [data-comment], #app [data-nf], #app [data-pick], #app #imp')
    .forEach(el => { el.disabled = true; });
}

pages.users = () => {
  const me = currentUser();
  return `
    <h2>${B('Users & Roles', 'អ្នកប្រើ និងសិទ្ធិ')}</h2>
    <div class="sub">${B('Module 1 — administrators manage accounts. Administrator: everything. Teacher: enter and edit. Viewer: read and print only.', 'ម៉ូឌុលទី ១ — អ្នកគ្រប់គ្រងបង្កើតគណនី។ អ្នកគ្រប់គ្រង៖ ទាំងអស់។ គ្រូ៖ បញ្ចូល និងកែ។ អ្នកមើល៖ អាន និងបោះពុម្ពប៉ុណ្ណោះ។')}</div>
    ${ui.authErr ? `<div class="bad" style="margin-bottom:10px">${esc(ui.authErr)}</div>` : ''}
    <div class="card"><table>
      <tr><th>${B('Username', 'ឈ្មោះអ្នកប្រើ')}</th><th>${B('Role', 'តួនាទី')}</th><th></th></tr>
      ${state.users.map(u => `<tr><td>${esc(u.username)}${u.id === me.id ? ' (' + B('you', 'អ្នក') + ')' : ''}</td><td>${esc(roleLabel(u.role))}</td>
        <td>${u.id === me.id ? '' : `<button class="btn danger" data-act="del-user" data-id="${u.id}">${B('Delete', 'លុប')}</button>`}</td></tr>`).join('')}
    </table></div>
    <div class="card"><h3>${B('Add user', 'បន្ថែមអ្នកប្រើ')}</h3>
      <div class="row">
        <label>${B('Username', 'ឈ្មោះអ្នកប្រើ')} <input id="nuName"></label>
        <label>${B('Password (at least 4)', 'ពាក្យសម្ងាត់ (យ៉ាងតិច ៤)')} <input id="nuPass" type="password"></label>
        <label>${B('Role', 'តួនាទី')} <select id="nuRole">
          <option value="teacher">${esc(roleLabel('teacher'))}</option>
          <option value="viewer">${esc(roleLabel('viewer'))}</option>
          <option value="admin">${esc(roleLabel('admin'))}</option></select></label>
        <button class="btn" data-act="add-user">${B('Add user', 'បន្ថែមអ្នកប្រើ')}</button>
      </div>
    </div>`;
};

/* ================= promotion & new year (Module 18) ================= */
pages.promote = () => {
  const src = ui.pcls;
  const sts = src ? studentsIn(src) : [];
  return `
    <h2>${B('Promotion & New Academic Year', 'ឡើងថ្នាក់ និងឆ្នាំសិក្សាថ្មី')}</h2>
    <div class="sub">${B('Module 18 — move students to the next class, then start a new year. Old years are archived, not deleted.', 'ម៉ូឌុលទី ១៨ — ផ្លាស់ប្ដូរសិស្សទៅថ្នាក់បន្ទាប់ រួចបើកឆ្នាំសិក្សាថ្មី។ ឆ្នាំចាស់ត្រូវរក្សាទុកក្នុងប្រវត្តិ មិនលុប។')}</div>
    <div class="card"><h3>${B('1. Move students to the next class', '១. ផ្លាស់ប្ដូរសិស្សទៅថ្នាក់បន្ទាប់')}</h3>
      <div class="row">${B('From class', 'ពីថ្នាក់')} <select data-ui="pcls"><option value="">—</option>${state.classes.map(c => `<option value="${c.id}" ${c.id === src ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        ${B('To class', 'ទៅថ្នាក់')} <select data-ui="ptgt"><option value="">—</option>${state.classes.filter(c => c.id !== src).map(c => `<option value="${c.id}" ${c.id === ui.ptgt ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <button class="btn" data-act="promote-run" ${src && ui.ptgt ? '' : 'disabled'}>${B('Move selected students', 'ផ្លាស់ប្ដូរសិស្សដែលបានជ្រើស')}</button></div>
      ${src ? `<table><tr><th></th><th>${B('ID', 'លេខសម្គាល់')}</th><th>${B('Name', 'ឈ្មោះ')}</th><th>${B('Status', 'ស្ថានភាព')}</th></tr>
        ${sts.map(s => `<tr><td><input type="checkbox" data-pick="${s.id}" ${s.status !== 'left' ? 'checked' : ''}></td><td>${esc(s.code)}</td><td>${esc(s.name)}</td><td>${s.status === 'left' ? B('Left', 'ឈប់រៀន') : B('Active', 'កំពុងរៀន')}</td></tr>`).join('') || `<tr><td colspan="4">${B('No students.', 'គ្មានសិស្ស។')}</td></tr>`}
        </table>` : `<div class="small">${B('Choose the class the students are leaving.', 'សូមជ្រើសថ្នាក់ដែលសិស្សចាកចេញ។')}</div>`}
    </div>
    <div class="card"><h3>${B('2. Start a new academic year', '២. បើកឆ្នាំសិក្សាថ្មី')}</h3>
      <div class="small" style="margin-bottom:10px">${B('This archives the current year (monthly scores, comments and the class list), then clears monthly scores so the new year starts empty. Student profiles stay.', 'ការនេះរក្សាទុកឆ្នាំបច្ចុប្បន្ន (ពិន្ទុប្រចាំខែ មតិ និងបញ្ជីថ្នាក់) រួចសម្អាតពិន្ទុប្រចាំខែ។ ប្រវត្តិរូបសិស្សនៅដដែល។')}</div>
      <div class="row"><label>${B('New academic year', 'ឆ្នាំសិក្សាថ្មី')} <input id="pyearIn" placeholder="2027-2028" style="width:160px"></label>
        <button class="btn danger" data-act="new-year" data-admin>${B('Archive and start new year', 'រក្សាទុក ហើយបើកឆ្នាំថ្មី')}</button></div>
      <table><tr><th>${B('Archived year', 'ឆ្នាំដែលបានរក្សាទុក')}</th><th>${B('Saved at', 'រក្សាទុកនៅ')}</th><th>${B('Students', 'សិស្ស')}</th></tr>
        ${state.archive.map(a => `<tr><td>${esc(a.year)}</td><td>${esc(a.savedAt)}</td><td>${kh(a.students.length)}</td></tr>`).join('') || `<tr><td colspan="3">${B('No archived years yet.', 'មិនទាន់មានឆ្នាំដែលបានរក្សាទុក។')}</td></tr>`}
      </table>
    </div>`;
};

function promoteRun() {
  const tgt = ui.ptgt;
  const picks = [...document.querySelectorAll('[data-pick]:checked')].map(el => el.dataset.pick);
  if (!tgt || !picks.length) return;
  if (countIn(tgt) + picks.length > MAX_CLASS) {
    alert(B(`Not enough room: the target class has ${countIn(tgt)} students (max ${MAX_CLASS}).`, `ថ្នាក់ទៅមិនគ្រប់កន្លែង៖ មាន ${kh(countIn(tgt))} នាក់ (អតិបរមា ${kh(MAX_CLASS)})។`));
    return;
  }
  state.students.forEach(s => { if (picks.includes(s.id)) s.classId = tgt; });
  logAct(B(`Moved ${picks.length} student(s)`, `បានផ្លាស់ប្ដូរសិស្ស ${picks.length} នាក់`));
  save(); render();
}
function newYear() {
  const y = $('#pyearIn').value.trim();
  const ym = /^(\d{4})-(\d{4})$/.exec(y);
  if (!ym || +ym[2] !== +ym[1] + 1) {
    alert(B('Enter the year as 2027-2028 (the second year is one more than the first).', 'បញ្ចូលឆ្នាំជាទម្រង់ 2027-2028 (ឆ្នាំទីពីរមួយលើសឆ្នាំទីមួយ)។'));
    return;
  }
  if (!confirm(B(`Archive ${state.school.year || 'the current year'} and start ${y}?`, `រក្សាទុក ${state.school.year || 'ឆ្នាំបច្ចុប្បន្ន'} ហើយបើក ${y}?`))) return;
  state.archive.unshift({
    id: uid(), year: state.school.year || '', savedAt: new Date().toLocaleString(),
    students: JSON.parse(JSON.stringify(state.students)), classes: JSON.parse(JSON.stringify(state.classes)),
    monthly: JSON.parse(JSON.stringify(state.monthly)), comments: JSON.parse(JSON.stringify(state.comments))
  });
  state.monthly = {}; state.comments = {};
  state.school.year = y;
  state.school.start = ''; state.school.end = '';   // the old dates belong to the archived year
  logAct(B(`New academic year started: ${y}`, `បានបើកឆ្នាំសិក្សាថ្មី: ${y}`));
  save(); render();
  alert(B('Enter the new start and end dates in School Setup.', 'សូមបញ្ចូលថ្ងៃចូលរៀន និងថ្ងៃបញ្ចប់ថ្មីនៅក្នុង «ព័ត៌មានសាលា»។'));
}

/* ================= student records & certificates (Modules 20–21) ================= */
// Annual average per subject: mean of that subject's monthly scores over both semesters (exams excluded)
function subjAvg(lv, sid, i) {
  const vals = [...lv.sem1, ...lv.sem2].map(k => { const r = monthData('m' + k, sid); return r && r.subj ? r.subj[i] : null; }).filter(v => v != null);
  return vals.length ? mean(vals) : null;
}
pages.records = () => {
  const lv = ui.rcls ? lvOfClass(ui.rcls) : state.levels[0];
  const rk = ui.rcls ? rankMap(ui.rcls) : {};
  const sts = studentsIn(ui.rcls);
  return `
    <h2>${B('Student Records & Certificates', 'សៀវភៅសិក្ខាគារិក និងសញ្ញាបត្រ')}</h2>
    <div class="sub">${B('Modules 20–21 — annual score per subject for each student. The certificate list and the MoEYS export use draft layouts until the official formats are confirmed.', 'ម៉ូឌុលទី ២០–២១ — ពិន្ទុប្រចាំឆ្នាំតាមមុខវិជ្ជា។ បញ្ជីសញ្ញាបត្រ និងទម្រង់ក្រសួងនៅជាព្រាង រហូតដល់បានបញ្ជាក់ទម្រង់ផ្លូវការ។')}</div>
    <div class="row">${B('Class', 'ថ្នាក់')} ${clsSelect(ui.rcls, 'rcls')}
      ${ui.rcls ? `<button class="btn light" data-act="records-csv">${B('Export CSV (draft)', 'នាំចេញ CSV (ព្រាង)')}</button><button class="btn" data-act="print">${B('Print', 'បោះពុម្ព')}</button>` : ''}</div>
    ${ui.rcls ? `<div class="card sheet-page"><table class="sheet">
      <tr><th class="vert">${B('ID', 'អត្តលេខ')}</th><th class="name">${B('Full name', 'គោត្តនាម និងនាម')}</th><th class="vert">${B('Gender', 'ភេទ')}</th>
        ${lv.subjects.map(n => `<th class="vert">${esc(n)}</th>`).join('')}
        <th class="vert">${B('Sem 1', 'ឆមាស ១')}</th><th class="vert">${B('Sem 2', 'ឆមាស ២')}</th><th class="vert">${B('Annual', 'ប្រចាំឆ្នាំ')}</th>
        <th class="vert">${B('Grade', 'និទ្ទេស')}</th><th class="vert">${B('Rank', 'ចំណាត់ថ្នាក់')}</th></tr>
      ${sts.map(s => { const sm = summary(lv, s.id); return `<tr><td class="c">${esc(s.code)}</td><td class="name">${esc(s.name)}</td><td class="c">${s.gender === 'M' ? B('M', 'ប') : B('F', 'ស')}</td>
        ${lv.subjects.map((_, i) => `<td class="n">${fmt(subjAvg(lv, s.id, i))}</td>`).join('')}
        <td class="n">${fmt(sm.sem1)}</td><td class="n">${fmt(sm.sem2)}</td><td class="n strong">${fmt(sm.annual)}</td>
        <td class="c">${gradeName(lv, sm.annual)}</td><td class="c">${rk[s.id] ? kh(rk[s.id]) : ''}</td></tr>`; }).join('') || `<tr><td colspan="20">${B('No students.', 'គ្មានសិស្ស។')}</td></tr>`}
    </table></div>` : `<div class="card">${B('Choose a class.', 'សូមជ្រើសថ្នាក់')}</div>`}`;
};
function exportRecords() {
  const lv = lvOfClass(ui.rcls);
  const rk = rankMap(ui.rcls);
  const f = v => v == null ? '' : v.toFixed(2);
  const head = ['ID', 'Name', 'Gender', 'Level', ...lv.subjects, 'Sem1', 'Sem2', 'Annual', 'Grade', 'Rank'];
  const rows = studentsIn(ui.rcls).map(s => {
    const sm = summary(lv, s.id);
    return [s.code, s.name, s.gender, lv.name, ...lv.subjects.map((_, i) => f(subjAvg(lv, s.id, i))),
      f(sm.sem1), f(sm.sem2), f(sm.annual), gradeName(lv, sm.annual), rk[s.id] || ''];
  });
  const csv = [head, ...rows].map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(`records-${(classById(ui.rcls) || {}).name || 'class'}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8');
  logAct(B('Records exported (CSV, draft)', 'បាននាំចេញកំណត់ត្រា (CSV, ព្រាង)'));
  save(); render();
}

/* ================= parent view (Module 17) ================= */
pages.parent = () => {
  const s = state.students.find(x => x.id === ui.pvSid);
  let body = '';
  if (s) {
    const lv = lvOfClass(s.classId);
    const sm = summary(lv, s.id);
    const cm = state.comments[s.id] || {};
    body = `<div class="card card-print">
      <h3>${esc(s.name)} · ${esc(s.code)} · ${esc((classById(s.classId) || {}).name || '')}</h3>
      <table><tr><th>${B('Month', 'ខែ')}</th><th>${B('Average', 'មធ្យមភាគ')}</th><th>${B('Permitted (P)', 'ច្បាប់ (P)')}</th><th>${B('Sick (S)', 'ឈឺ (S)')}</th><th>${B('Unexcused (A)', 'អត់ច្បាប់ (A)')}</th></tr>
        ${lvMonths(lv).filter(k => !isExam(lv, k)).map(k => {
          const c = monthCalc(lv, 'm' + k, s.id), r = monthData('m' + k, s.id) || {};
          return `<tr><td>${mLabel(k, false)}</td><td class="calc">${c && c.complete ? fmt(c.avg) : B('incomplete', 'មិនទាន់គ្រប់')}</td>
            <td>${kh(r.P ?? 0)}</td><td>${kh(r.S ?? 0)}</td><td>${kh(r.A ?? 0)}</td></tr>`;
        }).join('')}
      </table>
      <table style="margin-top:10px"><tr><th>${B('Sem 1', 'ឆមាស ១')}</th><th>${B('Sem 2', 'ឆមាស ២')}</th><th>${B('Annual', 'ប្រចាំឆ្នាំ')}</th><th>${B('Grade', 'និទ្ទេស')}</th></tr>
        <tr><td>${fmt(sm.sem1)}</td><td>${fmt(sm.sem2)}</td><td class="calc">${fmt(sm.annual)}</td><td>${gradeName(lv, sm.annual)}</td></tr></table>
      <p><b>${B('Teacher comment', 'មតិគ្រូ')}:</b> ${esc(cm.teacher)}</p>
    </div>`;
  }
  return `
    <h2>${B('Parent View', 'ទិដ្ឋភាពអាណាព្យាបាល')}</h2>
    <div class="sub">${B('Module 17 — look up one student with the student ID and the parent phone number on file.', 'ម៉ូឌុលទី ១៧ — ស្វែងរកសិស្សម្នាក់ដោយលេខសម្គាល់ និងលេខទូរស័ព្ទអាណាព្យាបាលដែលបានចុះ។')}</div>
    <div class="card" style="background:#fff7ed">
      <div class="small">${B('Security note: this is a local, read-only view inside the school app. A real parent portal needs a hosted server and separate parent accounts, which are not built.', 'ចំណាំសុវត្ថិភាព៖ នេះជាទិដ្ឋភាពក្នុងកម្មវិធីសាលាលើម៉ាស៊ីនតែមួយ។ ផ្ទាំងអាណាព្យាបាលពិតត្រូវការម៉ាស៊ីនមេ និងគណនីអាណាព្យាបាលដាច់ដោយឡែក ដែលមិនទាន់បានសាងសង់។')}</div>
    </div>
    <div class="card"><div class="row">
      <label>${B('Student ID', 'លេខសម្គាល់សិស្ស')} <input id="pvId" style="width:160px"></label>
      <label>${B('Parent phone', 'លេខទូរស័ព្ទអាណាព្យាបាល')} <input id="pvPhone" style="width:180px"></label>
      <button class="btn" data-act="parent-check">${B('Look up', 'ស្វែងរក')}</button>
    </div>${ui.pvErr ? `<div class="bad">${esc(ui.pvErr)}</div>` : ''}</div>
    ${body}`;
};
function parentCheck() {
  const id = ($('#pvId').value || '').trim();
  const digits = t => String(t || '').replace(/\D/g, '');
  const phone = digits($('#pvPhone').value);
  const s = state.students.find(x => x.code && x.code === id);
  if (s && phone && digits(s.parentPhone) === phone) {
    ui.pvSid = s.id; ui.pvErr = '';
    logAct(B('Parent view opened: ', 'បានបើកទិដ្ឋភាពអាណាព្យាបាល: ') + s.code);
  } else {
    ui.pvSid = ''; ui.pvErr = B('ID or phone does not match our records.', 'លេខសម្គាល់ ឬលេខទូរស័ព្ទមិនត្រូវនឹងកំណត់ត្រា។');
  }
  save(); render();
}

/* ================= nav & render ================= */
// Built on each render, so the menu labels follow the current language (B() reads it at call time)
function pageList() { return [
  ['dash', B('Dashboard (15)', 'ផ្ទាំងស្ថិតិ (១៥)')], ['school', B('School Setup (2)', 'ព័ត៌មានសាលា (២)')],
  ['levels', B('Rules by Level (19)', 'ច្បាប់តាមកម្រិត (១៩)')], ['teachers', B('Teachers & Classes (3)', 'គ្រូ និងថ្នាក់ (៣)')],
  ['students', B('Students (4)', 'សិស្ស (៤)')], ['calendar', B('Calendar (5)', 'ប្រតិទិន (៥)')],
  ['import', B('Import (6)', 'នាំចូល (៦)')], ['entry', B('Monthly Entry (7–11)', 'បញ្ចូលប្រចាំខែ (៧–១១)')],
  ['results', B('Results & Ranking (12–13)', 'លទ្ធផល និងចំណាត់ថ្នាក់ (១២–១៣)')], ['sheet', B('Score Sheet Layout', 'ទម្រង់បញ្ជីពិន្ទុ')], ['card', B('Report Card (14, 16)', 'សៀវភៅតាមដាន (១៤, ១៦)')],
  ['promote', B('Promotion & New Year (18)', 'ឡើងថ្នាក់ និងឆ្នាំថ្មី (១៨)')],
  ['records', B('Records & Certificates (20–21)', 'សិក្ខាគារិក និងសញ្ញាបត្រ (២០–២១)')],
  ['parent', B('Parent View (17)', 'អាណាព្យាបាល (១៧)')],
  ['users', B('Users & Roles (1)', 'អ្នកប្រើ និងសិទ្ធិ (១)')]
]; }
// Khmer text uses Khmer OS Siemreap; English text uses Times New Roman.
// The second font in each stack covers characters the first one lacks.
const FONT_KM = '"Khmer OS Siemreap", "Times New Roman", serif';
const FONT_EN = '"Times New Roman", "Khmer OS Siemreap", serif';
const ICONS = {
  dash: '📊', school: '🏫', levels: '📘', teachers: '👩‍🏫', students: '🧑‍🎓', calendar: '📅',
  import: '📥', entry: '✏️', results: '🏆', sheet: '🖨️', card: '📄',
  promote: '🎓', records: '🗂️', parent: '👪', users: '🔐'
};
function render() {
  document.documentElement.lang = lang;
  document.body.style.fontFamily = lang === 'km' ? FONT_KM : FONT_EN;
  document.title = B('School Management', 'ប្រព័ន្ធគ្រប់គ្រងសាលា');
  if (!currentUser()) { renderAuth(); return; }
  $('#nav').innerHTML = `<h1>${B('School Management', 'ប្រព័ន្ធគ្រប់គ្រងសាលា')}</h1>
    <div class="lang">
      <button data-lang="en" class="${lang === 'en' ? 'active' : ''}">English</button>
      <button data-lang="km" class="${lang === 'km' ? 'active' : ''}">ខ្មែរ</button>
    </div>` + pageList().filter(([k]) => canSee(k)).map(([k, l]) =>
    `<button class="nav ${ui.page === k ? 'active' : ''}" data-page="${k}"><span class="ico" aria-hidden="true">${ICONS[k] || '•'}</span>${l}</button>`).join('') +
    `<div class="userbox"><div>${esc(currentUser().username)} · ${esc(roleLabel(currentUser().role))}</div>
      <button class="btn light" data-act="logout">${B('Log out', 'ចេញ')}</button></div>`;
  if (!canSee(ui.page)) ui.page = 'dash';
  $('#app').innerHTML = pages[ui.page]();
  applyRole();
}

function refreshRow(tr) {
  const lv = lvById(tr.dataset.lv) || state.levels[0];
  const c = monthCalc(lv, tr.dataset.mkey, tr.dataset.sid);
  const r = monthData(tr.dataset.mkey, tr.dataset.sid);
  tr.querySelector('[data-calc="part"]').textContent = c ? fmt(c.part) : '-';
  tr.querySelector('[data-calc="avg"]').textContent = c ? fmt(c.avg) : '-';
  const w = [];
  if (c && !c.complete) w.push(B('incomplete', 'មិនទាន់គ្រប់'));
  if (overMax(lv, r)) w.push(B('above max', 'លើសអតិបរមា'));
  tr.querySelector('[data-calc="warn"]').textContent = w.join(', ');
}

$('#app').addEventListener('input', e => onEdit(e, false));
$('#app').addEventListener('change', e => onEdit(e, true));
$('#app').addEventListener('change', e => { if (e.target.id === 'restoreFile') restoreBackup(e.target); });

// A rejected value is not saved. On change (leaving the field) it is shown again as the old value, with a message.
function rejectInput(t, prev, msg, isChange) {
  if (isChange) { alert(msg); t.value = prev ?? ''; }
}

function onEdit(e, isChange) {
  const t = e.target;
  // Student search: hide rows that do not match (no re-render, so typing keeps focus)
  if (t.dataset.search === 'students') {
    const q = t.value.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll('[data-srow]').forEach(tr => {
      const ok = !q || tr.dataset.searchText.includes(q);
      tr.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    const cnt = document.querySelector('#stuCount');
    if (cnt) cnt.textContent = `${kh(shown)} ${B('students', 'នាក់')}`;
    return;
  }
  // Address dropdowns: changing a province or district refreshes the lists below it
  if (t.dataset.admin) {
    if (!isChange) return;
    const form = t.closest('#newStudent');
    const val = nf => form.querySelector(`[data-nf="${nf}"]`).value;
    const level = t.dataset.admin;   // which dropdown changed; the ones below it are refreshed
    if (level === 'province') form.querySelector('[data-nf="district"]').innerHTML = districtOptions(val('province'), '');
    if (level === 'province' || level === 'district')
      form.querySelector('[data-nf="commune"]').innerHTML = communeOptions(val('province'), val('district'), '');
    if (level !== 'village')
      form.querySelector('[data-nf="village"]').innerHTML = villageOptions(val('province'), val('district'), val('commune'), '');
    return;
  }
  if (t.dataset.school) {
    const f = t.dataset.school, sc = state.school;
    if ((f === 'start' || f === 'end') && t.value) {
      const other = f === 'start' ? sc.end : sc.start;
      const bad = other && (f === 'start' ? t.value > other : t.value < other);
      if (bad) return rejectInput(t, sc[f], B('The end date cannot be before the start date.', 'ថ្ងៃបញ្ចប់មិនអាចមុនថ្ងៃចូលរៀនបានទេ។'), isChange);
    }
    sc[f] = t.value; save(); return;
  }
  if (t.dataset.comment) {
    state.comments[t.dataset.sid] = state.comments[t.dataset.sid] || {};
    state.comments[t.dataset.sid][t.dataset.comment] = t.value; save(); return;
  }
  if (t.dataset.lvl) {
    const lv = lvById(ui.lvl); if (!lv) return;
    const f = t.dataset.lvl;
    if (f === 'subjects') {
      const names = t.value.split('\n').map(x => x.trim()).filter(Boolean);
      if (names.length) lv.subjects = names;
    } else if (f === 'includePart') lv.includePart = t.checked;
    else if (f === 'scale') lv.scale = t.value;
    else if (f === 'sem1' || f === 'sem2') {
      const list = parseList(t.value);
      if (!list.length || !list.every(x => /^\d+$/.test(x) && +x >= 1 && +x <= 12))
        return rejectInput(t, lv[f].join(','), B('Months must be numbers from 1 to 12, separated by commas.', 'ខែត្រូវជាលេខពី ១ ដល់ ១២ ដាច់ដោយក្បៀស។'), isChange);
      lv[f] = list.map(x => String(+x));
    }
    else if (f === 'divisor' || f === 'exam1' || f === 'exam2' || f === 'attBase' || f === 'penP' || f === 'penA') {
      const v = num(t.value);
      const ok = v != null && (
        f === 'divisor' || f === 'attBase' ? v > 0 :
        f === 'exam1' || f === 'exam2' ? Number.isInteger(v) && v >= 1 && v <= 12 :
        v >= 0);
      if (!ok) {
        const msg = {
          divisor: B('Divisor must be above 0.', 'តួចែកត្រូវធំជាង ០។'),
          attBase: B('Absence base must be above 0.', 'មូលដ្ឋានអវត្តមានត្រូវធំជាង ០។'),
          exam1: B('Exam month must be a month from 1 to 12.', 'ខែប្រឡងត្រូវជាខែពី ១ ដល់ ១២។'),
          exam2: B('Exam month must be a month from 1 to 12.', 'ខែប្រឡងត្រូវជាខែពី ១ ដល់ ១២។'),
        }[f] || B('Deduction cannot be negative.', 'ការកាត់មិនអាចជាលេខដកបានទេ។');
        return rejectInput(t, lv[f], msg, isChange);
      }
      lv[f] = v;
    }
    save();
    if (isChange) { logAct(`${B('Rules changed', 'កែច្បាប់')}: ${lv.name} (${f})`); render(); }
    return;
  }
  if (t.dataset.ent) {
    const list = state[t.dataset.ent];
    const rec = list.find(x => x.id === t.dataset.id);
    if (!rec) return;
    const ef = t.dataset.f, val = t.value.trim(), ent = t.dataset.ent;
    let bad = '';
    if (ent === 'students' && ef === 'code' && val && state.students.some(s => s.id !== rec.id && s.code === val))
      bad = B(`ID ${val} already exists.`, `លេខសម្គាល់ ${val} មានរួចហើយ។`);
    else if (ent === 'students' && ef === 'dob' && val > todayISO())
      bad = B('Birth date cannot be in the future.', 'ថ្ងៃកំណើតមិនអាចជាថ្ងៃអនាគតបានទេ។');
    else if (ent === 'classes' && ef === 'name' && val && state.classes.some(c => c.id !== rec.id && c.name.trim().toLowerCase() === val.toLowerCase()))
      bad = B('A class with this name already exists.', 'មានថ្នាក់ដែលមានឈ្មោះនេះរួចហើយ។');
    else if (ent === 'holidays' && ef === 'date' && val && state.holidays.some(h => h.id !== rec.id && h.date === val))
      bad = B('This day is already in the calendar.', 'ថ្ងៃនេះមានក្នុងប្រតិទិនរួចហើយ។');
    if (bad) return rejectInput(t, rec[ef] ?? '', bad, isChange);
    if (t.dataset.ent === 'students' && t.dataset.f === 'classId' && t.value) {
      if (countIn(t.value) >= MAX_CLASS && rec.classId !== t.value) {
        alert(B(`This class is full (${MAX_CLASS} students).`, `ថ្នាក់នេះពេញហើយ (${kh(MAX_CLASS)} នាក់)។`));
        t.value = rec.classId || ''; return;
      }
    }
    rec[t.dataset.f] = t.value; save();
    if (isChange && (t.dataset.ent === 'classes' || t.dataset.ent === 'students')) render();
    return;
  }
  if (t.dataset.mkey) {
    const r = getRec(t.dataset.mkey, t.dataset.sid);
    const f = t.dataset.f;
    const v = num(t.value);
    // Reject bad input before it is saved, so it never reaches the averages
    const lv = lvById(t.closest('tr').dataset.lv) || state.levels[0];
    const mx = maxOf(lv);
    const isSubj = f.startsWith('subj');
    const prev = isSubj ? (r.subj || [])[+f.slice(4)] : r[f];
    let bad = '';
    if (t.value !== '' && v == null) bad = B('Enter a number.', 'សូមបញ្ចូលលេខ។');
    else if (v != null && v < 0) bad = B('Negative numbers are not allowed.', 'មិនអនុញ្ញាតលេខអវិជ្ជមានទេ។');
    else if ((isSubj || f === 'exam') && v != null && v > mx) bad = B(`Score cannot be above ${mx}.`, `ពិន្ទុមិនអាចលើសពី ${kh(mx)} ទេ។`);
    else if (f === 'hwDone' && v != null && r.hwTotal != null && v > r.hwTotal) bad = B('Homework done cannot be more than the total.', 'កិច្ចការផ្ទះដែលបានធ្វើមិនអាចលើសចំនួនសរុបទេ។');
    else if (f === 'hwTotal' && v != null && r.hwDone != null && v < r.hwDone) bad = B('Homework total cannot be less than the homework done.', 'ចំនួនកិច្ចការផ្ទះសរុបមិនអាចតិចជាងចំនួនដែលបានធ្វើទេ។');
    if (bad) return rejectInput(t, prev, bad, isChange);
    if (f.startsWith('subj')) r.subj[+f.slice(4)] = v; else r[f] = v;
    save();
    refreshRow(t.closest('tr'));
    return;
  }
  if (t.dataset.ui && isChange) {
    ui[t.dataset.ui] = t.value;
    if (t.dataset.ui === 'rcls') ui.rsid = '';
    render();
  }
}

document.addEventListener('click', e => {
  const langBtn = e.target.closest('[data-lang]');
  if (langBtn) { lang = langBtn.dataset.lang; localStorage.setItem(LANG_KEY, lang); render(); return; }
  const pageBtn = e.target.closest('[data-page]');
  if (pageBtn) { ui.page = pageBtn.dataset.page; render(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'pick-level': ui.lvl = id; render(); return;
    case 'login': doAuth(false); return;
    case 'setup-admin': doAuth(true); return;
    case 'logout': doLogout(); return;
    case 'add-user': addUser(); return;
    case 'del-user': delUser(id); return;
    case 'promote-run': promoteRun(); return;
    case 'new-year': newYear(); return;
    case 'parent-check': parentCheck(); return;
    case 'records-csv': exportRecords(); return;
    case 'add-level': {
      const code = prompt(B('Level code (e.g. Y10)', 'លេខកូដកម្រិត (ឧ. Y10)'));
      if (!code || lvById(code.trim())) return;
      state.levels.push(mkLevel(code.trim(), 10));
      ui.lvl = code.trim(); logAct(B('Level added: ', 'បានបន្ថែមកម្រិត: ') + code.trim()); break;
    }
    case 'add-teacher': state.teachers.push({ id: uid(), name: '', phone: '' }); break;
    case 'del-teacher':
      if (!confirm(B('Delete this teacher?', 'លុបគ្រូនេះ?'))) return;
      state.teachers = state.teachers.filter(t => t.id !== id);
      state.classes.forEach(c => { if (c.teacherId === id) c.teacherId = ''; }); logAct(B('Teacher deleted', 'បានលុបគ្រូ')); break;
    case 'add-class': ui.newClass = true; ui.classDraft = {}; ui.classError = ''; break;
    case 'cancel-class': ui.newClass = false; ui.classError = ''; break;
    case 'save-class': saveNewClass(); return;
    case 'del-class':
      if (!confirm(B('Delete this class? Its students will have no class.', 'លុបថ្នាក់នេះ? សិស្សក្នុងថ្នាក់នេះនឹងមិនមានថ្នាក់ទៀត។'))) return;
      state.classes = state.classes.filter(c => c.id !== id);
      state.students.forEach(s => { if (s.classId === id) s.classId = ''; }); logAct(B('Class deleted', 'បានលុបថ្នាក់')); break;
    case 'export-students': {
      const cols = [['code', 'ID'], ['name', 'Name'], ['gender', 'Gender'], ['classId', 'Class'], ['dob', 'Date of birth'], ['father', 'Father'], ['mother', 'Mother'], ['phone', 'Phone'], ['parentPhone', 'Parent phone'], ['address', 'Address'], ['joined', 'Joined'], ['status', 'Status'], ['note', 'Note']];
      const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [cols.map(([, h]) => cell(h)).join(',')];
      state.students.forEach(s => {
        const row = cols.map(([f]) => {
          if (f === 'classId') { const c = classById(s.classId); return cell(c ? c.name : ''); }
          if (f === 'gender') return cell(s.gender === 'M' ? 'M' : 'F');
          if (f === 'status') return cell(s.status === 'left' ? 'Left' : 'Active');
          return cell(s[f]);
        });
        lines.push(row.join(','));
      });
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'students.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    case 'add-student':
      ui.newStudent = true; ui.editId = null; ui.draft = { classId: ui.cls || '', gender: 'F', status: 'active' }; ui.formError = '';
      render(); $('#newStudent') && $('#newStudent').scrollIntoView({ behavior: 'smooth' }); return;
    case 'cancel-student':
      ui.newStudent = false; ui.editId = null; ui.draft = {}; ui.formError = ''; render(); return;
    case 'save-student': saveNewStudent(); return;
    case 'edit-student': {
      const s = state.students.find(x => x.id === id);
      if (!s) return;
      ui.editId = s.id; ui.newStudent = true; ui.formError = '';
      ui.draft = { ...s, classId: s.classId || '' };
      render(); $('#newStudent') && $('#newStudent').scrollIntoView({ behavior: 'smooth' }); return;
    }
    case 'del-student':
      if (!confirm(B('Delete this student and all of their monthly records?', 'លុបសិស្សនេះ និងកំណត់ត្រាប្រចាំខែទាំងអស់?'))) return;
      state.students = state.students.filter(s => s.id !== id);
      Object.values(state.monthly).forEach(m => delete m[id]);
      delete state.comments[id];
      logAct(B('Student deleted', 'បានលុបសិស្ស')); break;
    case 'add-holiday': state.holidays.push({ id: uid(), date: '', type: 'H', note: '' }); break;
    case 'del-holiday': state.holidays = state.holidays.filter(h => h.id !== id); break;
    case 'do-import': return doImport();
    case 'print': window.print(); return;
    case 'backup': return exportBackup();
    case 'csv': return exportCSV();
  }
  save(); render();
});

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportBackup() {
  download(`school-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json');
  logAct(B('Backup exported', 'បាននាំចេញច្បាប់បម្រុងទុក'));
  save(); render();
}
function restoreBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(reader.result);
      if (!obj || !Array.isArray(obj.students) || !Array.isArray(obj.classes)) throw new Error('bad');
      if (!confirm(B('Replace all current data with this backup?', 'ជំនួសទិន្នន័យទាំងអស់ដោយច្បាប់បម្រុងទុកនេះ?'))) return;
      state = migrate(Object.assign(blank(), obj));
      logAct(B('Backup restored', 'បានស្ដារច្បាប់បម្រុងទុក'));
      save(); render();
    } catch (err) { alert(B('This file is not a valid backup.', 'ឯកសារនេះមិនមែនជាច្បាប់បម្រុងទុកត្រឹមត្រូវទេ។')); }
  };
  reader.readAsText(file);
}
function exportCSV() {
  const lv = lvOfClass(ui.rcls);
  const rk = rankMap(ui.rcls);
  const head = ['ID', 'Name', 'Gender', 'Class', 'Level', ...lvMonths(lv).map(k => 'M' + k), 'Sem1', 'Sem2', 'Annual', 'Grade', 'Rank'];
  const rows = studentsIn(ui.rcls).map(s => {
    const sm = summary(lv, s.id);
    const f = v => v == null ? '' : v.toFixed(2);
    return [s.code, s.name, s.gender, (classById(s.classId) || {}).name || '', lv.name,
      ...lvMonths(lv).map(k => isExam(lv, k) ? f(k === lv.exam1 ? sm.e1 : sm.e2) : f(sm.a[k])),
      f(sm.sem1), f(sm.sem2), f(sm.annual), gradeName(lv, sm.annual), rk[s.id] || ''];
  });
  const csv = [head, ...rows].map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(`results-${(classById(ui.rcls) || {}).name || 'class'}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8');
  logAct(B('Results exported (CSV)', 'បាននាំចេញលទ្ធផល (CSV)'));
  save(); render();
}

function doImport() {
  const lines = $('#imp').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let ok = 0; const errs = [];
  lines.forEach((line, i) => {
    const [code, name, gender, clsName] = parseCsvLine(line);
    const where = B(`Line ${i + 1}: `, `បន្ទាត់ ${kh(i + 1)}: `);
    const cls = state.classes.find(c => c.name.trim().toLowerCase() === (clsName || '').toLowerCase());
    if (!name) { errs.push(where + B('missing name', 'ខ្វះឈ្មោះ')); return; }
    const g = (gender || '').toLowerCase();
    const sex = ['m', 'ប្រុស'].includes(g) ? 'M' : ['f', 'ស្រី'].includes(g) ? 'F' : '';
    if (!sex) { errs.push(where + B(`gender "${gender}" must be M/F or ប្រុស/ស្រី`, `ភេទ "${gender}" ត្រូវជា M/F ឬ ប្រុស/ស្រី`)); return; }
    if (!cls) { errs.push(where + B(`class "${clsName}" not found`, `រកមិនឃើញថ្នាក់ "${clsName}"`)); return; }
    if (countIn(cls.id) >= MAX_CLASS) { errs.push(where + B(`class ${cls.name} is full`, `ថ្នាក់ ${cls.name} ពេញហើយ`)); return; }
    if (code && state.students.some(s => s.code === code)) { errs.push(where + B(`ID ${code} already exists`, `លេខសម្គាល់ ${code} មានរួចហើយ`)); return; }
    state.students.push({ id: uid(), code, name, gender: sex, classId: cls.id, dob: '', father: '', mother: '', phone: '', parentPhone: '', address: '', joined: '', status: 'active', note: '' });
    ok++;
  });
  logAct(B(`Imported ${ok} student(s)`, `បាននាំចូលសិស្ស ${ok} នាក់`));
  save(); render();
  $('#impMsg').textContent = B(`Imported ${ok}.`, `បាននាំចូល ${kh(ok)} នាក់។`) + ' ' + (errs.length ? B('Skipped: ', 'បានរំលង: ') + errs.join('; ') : '');
}

render();
}
