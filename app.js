'use strict';

/* =========================================================
   ניהול תרחישי בדיקה – גרסה 1
   אתר סטטי, הנתונים נשמרים ב-localStorage.
   ========================================================= */

const STORAGE_KEY = 'testCaseManager';
const SCHEMA_VERSION = 1;

const PRIORITIES = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה' };
const STATUSES = { not_run: 'לא הורץ', passed: 'עבר', failed: 'נכשל', blocked: 'חסום' };
const TYPES = { functional: 'פונקציונלי', negative: 'שלילי', ui: 'UI', integration: 'אינטגרציה' };
const DEFAULTS = { priority: 'medium', status: 'not_run', type: 'functional' };

// סדר המיון של שדות הבחירה = סדר הערכים ברשימה
const ORDER = { priority: rankOf(PRIORITIES), status: rankOf(STATUSES), type: rankOf(TYPES) };

function rankOf(map) {
  const rank = {};
  Object.keys(map).forEach((key, i) => { rank[key] = i; });
  return rank;
}

/* ---------- עזרים ---------- */

const $ = (id) => document.getElementById(id);
const hasOwn = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function formatId(num) { return 'TC-' + String(num).padStart(3, '0'); }
function idNum(id) { return parseInt(String(id).slice(3), 10); }
function nowIso() { return new Date().toISOString(); }

function formatDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
}

function todayStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function casesCount(n) { return n === 1 ? 'תרחיש אחד' : `${n} תרחישים`; }

function optionsHtml(map, selected) {
  return Object.entries(map)
    .map(([value, label]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');
}

/* ---------- אחסון ---------- */

function emptyData() {
  return { schemaVersion: SCHEMA_VERSION, nextId: 1, cases: [] };
}

// true כשבמפתח הראשי יש נתונים שלא נטענו ולא נשמר להם עותק.
// במצב הזה השמירה הראשונה דורשת אישור מפורש, כדי לא לדרוס אותם בלי ידיעה.
let unsavedCorruptData = false;

function loadData() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (e) {
    alert('אין גישה ל-localStorage בדפדפן הזה, ולכן הנתונים לא יישמרו.');
    return emptyData();
  }
  if (!raw) return emptyData();

  try {
    return migrate(JSON.parse(raw));
  } catch (e) {
    // לא דורסים נתונים פגומים: שומרים עותק שלהם תחת מפתח נפרד
    const backupKey = `${STORAGE_KEY}.corrupt.${Date.now()}`;
    try {
      localStorage.setItem(backupKey, raw);
      alert(`לא ניתן לטעון את הנתונים השמורים. עותק שלהם נשמר ב-localStorage תחת המפתח ${backupKey}.`);
    } catch (_) {
      unsavedCorruptData = true;
      alert(
        'לא ניתן לטעון את הנתונים השמורים, וגם לא ניתן היה לשמור עותק שלהם (ייתכן שהאחסון מלא).\n' +
        `הנתונים המקוריים עדיין נמצאים במפתח הראשי ${STORAGE_KEY}, אבל הם יידרסו בשמירה הבאה.\n` +
        'מומלץ לא לבצע שינויים עד שתעתיקי את התוכן ידנית (כלי המפתחים: Application > Local Storage). ' +
        'לפני השמירה הראשונה תתבקשי לאשר את הדריסה.'
      );
    }
    return emptyData();
  }
}

// כאן יתווספו המרות כשמבנה הנתונים ישתנה בעתיד
function migrate(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.cases)) throw new Error('מבנה לא תקין');
  if (d.schemaVersion === SCHEMA_VERSION) return d;
  throw new Error('גרסת מבנה לא מוכרת');
}

function saveData() {
  if (unsavedCorruptData) {
    const ok = confirm(
      `השמירה תדרוס את הנתונים המקוריים שלא ניתן היה לטעון (במפתח ${STORAGE_KEY}), ואין להם עותק.\n` +
      'להמשיך ולדרוס אותם?'
    );
    if (!ok) return false;
    unsavedCorruptData = false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    alert('השמירה נכשלה: ' + e.message);
    return false;
  }
}

// מבצע שינוי ושומר. אם השמירה נכשלת, הנתונים חוזרים למצב הקודם.
function commit(mutator) {
  const backup = JSON.stringify(data);
  mutator(data);
  if (saveData()) return true;
  data = JSON.parse(backup);
  return false;
}

function findCase(id) { return data.cases.find((c) => c.id === id); }

/* ---------- מצב ---------- */

let data = loadData();

const ui = {
  view: 'list',
  search: '',
  filters: { priority: '', status: '', type: '' },
  sort: { key: 'id', dir: 'asc' },
  editingId: null,
  steps: [''],
  snapshot: null,
};

function showView(name) {
  ui.view = name;
  ['list', 'form', 'detail'].forEach((v) => { $(`${v}-view`).hidden = v !== name; });
  window.scrollTo(0, 0);
}

/* ---------- הודעות ---------- */

let toastTimer;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

// buttons: [{ label, value, variant?, focus? }]. מחזיר את value של הכפתור שנלחץ, או null ב-Esc.
function showDialog({ title, message, buttons }) {
  const dlg = $('dialog');
  $('dialog-title').textContent = title;
  $('dialog-message').textContent = message;
  const wrap = $('dialog-buttons');
  wrap.innerHTML = '';

  return new Promise((resolve) => {
    let result = null;
    let focusBtn = null;
    buttons.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn' + (b.variant ? ` btn-${b.variant}` : '');
      btn.textContent = b.label;
      btn.addEventListener('click', () => { result = b.value; dlg.close(); });
      wrap.appendChild(btn);
      if (b.focus) focusBtn = btn;
    });
    dlg.addEventListener('close', () => resolve(result), { once: true });
    dlg.showModal();
    if (focusBtn) focusBtn.focus();
  });
}

/* ---------- רשימת תרחישים ---------- */

function isFiltering() {
  const f = ui.filters;
  return Boolean(ui.search.trim() || f.priority || f.status || f.type);
}

function getVisibleCases() {
  const q = ui.search.trim().toLowerCase();
  const f = ui.filters;
  const list = data.cases.filter((c) =>
    (!q || c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) &&
    (!f.priority || c.priority === f.priority) &&
    (!f.status || c.status === f.status) &&
    (!f.type || c.type === f.type));

  const { key, dir } = ui.sort;
  const sign = dir === 'asc' ? 1 : -1;
  return list.sort((a, b) => {
    let r;
    if (key === 'id') r = idNum(a.id) - idNum(b.id);
    else if (key === 'title') r = a.title.localeCompare(b.title, 'he');
    else if (key === 'updatedAt') r = a.updatedAt.localeCompare(b.updatedAt);
    else r = ORDER[key][a[key]] - ORDER[key][b[key]];
    return r ? r * sign : idNum(a.id) - idNum(b.id);
  });
}

function showList() {
  renderList();
  showView('list');
}

function renderList() {
  const total = data.cases.length;
  const visible = getVisibleCases();
  const filtering = isFiltering();

  $('empty-state').hidden = total > 0;
  $('list-controls').hidden = total === 0;
  $('no-results').hidden = !(total > 0 && visible.length === 0);
  $('table-wrap').hidden = visible.length === 0;
  $('clear-filters-btn').hidden = !filtering;

  renderSummary(total, visible.length, filtering);
  $('cases-tbody').innerHTML = visible.map(rowHtml).join('');

  document.querySelectorAll('.sort-btn').forEach((btn) => {
    const active = btn.dataset.sort === ui.sort.key;
    btn.querySelector('.sort-ind').textContent = active ? (ui.sort.dir === 'asc' ? '▲' : '▼') : '';
    btn.closest('th').setAttribute('aria-sort', active ? (ui.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  });
}

function renderSummary(total, shown, filtering) {
  const counts = {};
  Object.keys(STATUSES).forEach((k) => { counts[k] = 0; });
  data.cases.forEach((c) => { counts[c.status] += 1; });

  const chips = Object.entries(STATUSES)
    .map(([k, label]) => `<span class="chip status-${k}">${esc(label)}: <strong>${counts[k]}</strong></span>`)
    .join('');

  $('summary').innerHTML =
    `<span class="summary-total">סה"כ: <strong>${total}</strong></span>${chips}` +
    (filtering ? `<span class="summary-shown">מוצגים ${shown} מתוך ${total}</span>` : '');
}

function rowHtml(c) {
  return `<tr data-id="${esc(c.id)}" tabindex="0">
    <td><bdi class="case-id">${esc(c.id)}</bdi></td>
    <td class="title-cell">${esc(c.title)}</td>
    <td><span class="badge priority-${c.priority}">${esc(PRIORITIES[c.priority])}</span></td>
    <td>
      <select class="status-select status-${c.status}" data-id="${esc(c.id)}" aria-label="סטטוס ${esc(c.id)}">
        ${optionsHtml(STATUSES, c.status)}
      </select>
    </td>
    <td>${esc(TYPES[c.type])}</td>
    <td class="date-cell">${formatDate(c.updatedAt)}</td>
  </tr>`;
}

function changeStatus(id, status) {
  if (!hasOwn(STATUSES, status)) return;
  const ok = commit((d) => {
    const c = d.cases.find((x) => x.id === id);
    c.status = status;
    c.updatedAt = nowIso();
  });
  renderList();
  if (ok) toast(`הסטטוס של ${id} עודכן ל"${STATUSES[status]}".`);
}

/* ---------- טופס יצירה ועריכה ---------- */

function openForm(id) {
  const c = id ? findCase(id) : null;
  ui.editingId = c ? c.id : null;

  $('form-title').textContent = c ? `עריכת תרחיש ${c.id}` : 'תרחיש חדש';
  $('f-title').value = c ? c.title : '';
  $('f-pre').value = c ? c.preconditions : '';
  $('f-expected').value = c ? c.expected : '';
  $('f-priority').value = c ? c.priority : DEFAULTS.priority;
  $('f-status').value = c ? c.status : DEFAULTS.status;
  $('f-type').value = c ? c.type : DEFAULTS.type;
  ui.steps = c ? [...c.steps] : [''];

  renderSteps();
  showErrors({});
  ui.snapshot = JSON.stringify(readForm());
  showView('form');
  $('f-title').focus();
}

function readForm() {
  return {
    title: $('f-title').value,
    preconditions: $('f-pre').value,
    steps: [...ui.steps],
    expected: $('f-expected').value,
    priority: $('f-priority').value,
    status: $('f-status').value,
    type: $('f-type').value,
  };
}

function isFormDirty() {
  return ui.view === 'form' && JSON.stringify(readForm()) !== ui.snapshot;
}

function renderSteps(focusIndex) {
  const last = ui.steps.length - 1;
  $('steps-list').innerHTML = ui.steps.map((step, i) => `
    <li class="step-row">
      <div class="step-row-inner">
        <textarea class="step-input" rows="2" data-index="${i}" aria-label="צעד ${i + 1}">${esc(step)}</textarea>
        <div class="step-actions">
          <button type="button" class="icon-btn" data-action="up" data-index="${i}" title="הזזה למעלה" aria-label="הזזת צעד ${i + 1} למעלה"${i === 0 ? ' disabled' : ''}>▲</button>
          <button type="button" class="icon-btn" data-action="down" data-index="${i}" title="הזזה למטה" aria-label="הזזת צעד ${i + 1} למטה"${i === last ? ' disabled' : ''}>▼</button>
          <button type="button" class="icon-btn" data-action="remove" data-index="${i}" title="מחיקת צעד" aria-label="מחיקת צעד ${i + 1}">✕</button>
        </div>
      </div>
    </li>`).join('');

  if (focusIndex != null) {
    const el = $('steps-list').querySelector(`.step-input[data-index="${focusIndex}"]`);
    if (el) el.focus();
  }
}

function handleStepAction(action, i) {
  if (action === 'up' && i > 0) {
    [ui.steps[i - 1], ui.steps[i]] = [ui.steps[i], ui.steps[i - 1]];
    renderSteps(i - 1);
  } else if (action === 'down' && i < ui.steps.length - 1) {
    [ui.steps[i + 1], ui.steps[i]] = [ui.steps[i], ui.steps[i + 1]];
    renderSteps(i + 1);
  } else if (action === 'remove') {
    if (ui.steps.length === 1) ui.steps = [''];
    else ui.steps.splice(i, 1);
    renderSteps(Math.min(i, ui.steps.length - 1));
  }
}

function validate(f) {
  const errors = {};
  if (!f.title.trim()) errors.title = 'יש להזין כותרת.';
  if (!f.steps.some((s) => s.trim())) errors.steps = 'יש להזין לפחות צעד אחד.';
  if (!f.expected.trim()) errors.expected = 'יש להזין תוצאה צפויה.';
  return errors;
}

function showErrors(errors) {
  $('err-title').textContent = errors.title || '';
  $('err-steps').textContent = errors.steps || '';
  $('err-expected').textContent = errors.expected || '';
  $('f-title').setAttribute('aria-invalid', errors.title ? 'true' : 'false');
  $('f-expected').setAttribute('aria-invalid', errors.expected ? 'true' : 'false');
  $('steps-list').classList.toggle('invalid', Boolean(errors.steps));

  if (errors.title) $('f-title').focus();
  else if (errors.steps) $('steps-list').querySelector('.step-input')?.focus();
  else if (errors.expected) $('f-expected').focus();
}

function saveForm() {
  const f = readForm();
  const errors = validate(f);
  showErrors(errors);
  if (Object.keys(errors).length) return;

  const clean = {
    title: f.title.trim(),
    preconditions: f.preconditions.trim(),
    steps: f.steps.map((s) => s.trim()).filter(Boolean),
    expected: f.expected.trim(),
    priority: f.priority,
    status: f.status,
    type: f.type,
  };

  let savedId;
  const ok = commit((d) => {
    const now = nowIso();
    const existing = ui.editingId && d.cases.find((x) => x.id === ui.editingId);
    if (existing) {
      Object.assign(existing, clean, { updatedAt: now });
      savedId = existing.id;
    } else {
      savedId = formatId(d.nextId++);
      d.cases.push({ id: savedId, ...clean, createdAt: now, updatedAt: now });
    }
  });
  if (!ok) return;

  openDetail(savedId);
  toast('התרחיש נשמר.');
}

async function confirmLeaveForm() {
  if (!isFormDirty()) return true;
  const answer = await showDialog({
    title: 'לצאת בלי לשמור?',
    message: 'יש שינויים שלא נשמרו. יציאה עכשיו תבטל אותם.',
    buttons: [
      { label: 'יציאה בלי שמירה', value: true, variant: 'danger' },
      { label: 'חזרה לעריכה', value: false, focus: true },
    ],
  });
  return answer === true;
}

async function cancelForm() {
  if (!(await confirmLeaveForm())) return;
  if (ui.editingId && findCase(ui.editingId)) openDetail(ui.editingId);
  else showList();
}

// מריץ פעולה שעוזבת את הטופס, אחרי אישור אם יש בו שינויים
async function leaveFormThen(action) {
  if (ui.view === 'form' && !(await confirmLeaveForm())) return;
  action();
}

/* ---------- צפייה בתרחיש ---------- */

function openDetail(id) {
  const c = findCase(id);
  if (!c) { showList(); return; }

  const pre = c.preconditions
    ? `<p class="pre-wrap">${esc(c.preconditions)}</p>`
    : '<p class="empty-value">—</p>';

  $('detail-content').innerHTML = `
    <div class="detail-header">
      <div>
        <bdi class="case-id">${esc(c.id)}</bdi>
        <h1>${esc(c.title)}</h1>
      </div>
      <div class="detail-actions">
        <button type="button" class="btn" data-action="back">חזרה לרשימה</button>
        <button type="button" class="btn btn-primary" data-action="edit">עריכה</button>
        <button type="button" class="btn" data-action="duplicate">שכפול</button>
        <button type="button" class="btn btn-danger" data-action="delete">מחיקה</button>
      </div>
    </div>

    <div class="badges">
      <span class="badge priority-${c.priority}">עדיפות: ${esc(PRIORITIES[c.priority])}</span>
      <span class="badge status-${c.status}">סטטוס: ${esc(STATUSES[c.status])}</span>
      <span class="badge type-badge">סוג: ${esc(TYPES[c.type])}</span>
    </div>

    <div class="card">
      <section class="detail-section">
        <h2>תנאים מקדימים</h2>
        ${pre}
      </section>
      <section class="detail-section">
        <h2>צעדים</h2>
        <ol>${c.steps.map((s) => `<li class="pre-wrap">${esc(s)}</li>`).join('')}</ol>
      </section>
      <section class="detail-section">
        <h2>תוצאה צפויה</h2>
        <p class="pre-wrap">${esc(c.expected)}</p>
      </section>
      <div class="meta">נוצר: ${formatDate(c.createdAt)} · עודכן לאחרונה: ${formatDate(c.updatedAt)}</div>
    </div>`;

  ui.editingId = null;
  showView('detail');
  $('detail-content').dataset.id = c.id;
}

function duplicateCase(id) {
  const c = findCase(id);
  if (!c) return;
  let newId;
  const ok = commit((d) => {
    const now = nowIso();
    newId = formatId(d.nextId++);
    d.cases.push({
      ...c,
      steps: [...c.steps],
      id: newId,
      title: `${c.title} (עותק)`,
      status: 'not_run',
      createdAt: now,
      updatedAt: now,
    });
  });
  if (!ok) return;
  openDetail(newId);
  toast(`נוצר עותק: ${newId}`);
}

async function deleteCase(id) {
  const c = findCase(id);
  if (!c) return;
  const answer = await showDialog({
    title: 'מחיקת תרחיש',
    message: `למחוק את התרחיש ${c.id} – "${c.title}"?\nהמחיקה סופית.`,
    buttons: [
      { label: 'מחיקה', value: true, variant: 'danger' },
      { label: 'ביטול', value: false, focus: true },
    ],
  });
  if (answer !== true) return;
  if (!commit((d) => { d.cases = d.cases.filter((x) => x.id !== id); })) return;
  showList();
  toast(`התרחיש ${id} נמחק.`);
}

/* ---------- ייצוא ---------- */

function download(filename, content, mime) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportJson() {
  const n = data.cases.length;
  if (!n) { toast('אין תרחישים לייצוא.'); return; }
  const payload = {
    app: 'test-case-manager',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    nextId: data.nextId,
    cases: data.cases,
  };
  download(`test-cases-${todayStamp()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  toast(`יוצאו ${casesCount(n)}.`);
}

function csvCell(value) {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}

function exportCsv() {
  const list = getVisibleCases();
  if (!list.length) { toast('אין תרחישים לייצוא.'); return; }

  const headers = ['ID', 'כותרת', 'תנאים מקדימים', 'צעדים', 'תוצאה צפויה', 'עדיפות', 'סטטוס', 'סוג', 'תאריך יצירה', 'תאריך עדכון'];
  const rows = list.map((c) => [
    c.id,
    c.title,
    c.preconditions,
    c.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
    c.expected,
    PRIORITIES[c.priority],
    STATUSES[c.status],
    TYPES[c.type],
    formatDate(c.createdAt),
    formatDate(c.updatedAt),
  ]);

  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  download(`test-cases-${todayStamp()}.csv`, '﻿' + csv, 'text/csv');
  toast(`יוצאו ${casesCount(list.length)} ל-CSV.`);
}

/* ---------- ייבוא ---------- */

function parseImport(parsed) {
  let list = null;
  if (Array.isArray(parsed)) list = parsed;
  else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.cases)) list = parsed.cases;

  if (!list) throw new Error('מבנה הקובץ אינו מוכר: לא נמצאה בו רשימת תרחישים.');
  if (!list.length) throw new Error('אין בקובץ תרחישים לייבוא.');

  const cases = list.map((raw, i) => normalizeImportedCase(raw, i + 1));
  const nextId = parsed && Number.isInteger(parsed.nextId) && parsed.nextId > 0 ? parsed.nextId : 1;
  return { cases, nextId };
}

function normalizeImportedCase(raw, n) {
  const fail = (msg) => { throw new Error(`תרחיש מספר ${n} בקובץ: ${msg}`); };
  const isStr = (v) => typeof v === 'string';

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('המבנה אינו תקין.');
  if (!isStr(raw.title) || !raw.title.trim()) fail('חסרה כותרת.');
  if (!Array.isArray(raw.steps) || !raw.steps.every(isStr)) fail('רשימת הצעדים אינה תקינה.');
  const steps = raw.steps.map((s) => s.trim()).filter(Boolean);
  if (!steps.length) fail('אין צעדים.');
  if (!isStr(raw.expected) || !raw.expected.trim()) fail('חסרה תוצאה צפויה.');
  if (raw.preconditions != null && !isStr(raw.preconditions)) fail('התנאים המקדימים אינם טקסט.');
  if (!hasOwn(PRIORITIES, raw.priority)) fail('ערך העדיפות אינו תקין.');
  if (!hasOwn(STATUSES, raw.status)) fail('ערך הסטטוס אינו תקין.');
  if (!hasOwn(TYPES, raw.type)) fail('ערך הסוג אינו תקין.');

  const toIso = (v) => (isStr(v) && !isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
  const createdAt = toIso(raw.createdAt) || nowIso();
  const validId = isStr(raw.id) && /^TC-\d+$/.test(raw.id) && idNum(raw.id) > 0;

  return {
    id: validId ? formatId(idNum(raw.id)) : null,
    title: raw.title.trim(),
    preconditions: (raw.preconditions || '').trim(),
    steps,
    expected: raw.expected.trim(),
    priority: raw.priority,
    status: raw.status,
    type: raw.type,
    createdAt,
    updatedAt: toIso(raw.updatedAt) || createdAt,
  };
}

// החלפה: שומרים את ה-ID מהקובץ (שחזור מגיבוי). ID חסר או כפול מקבל מספר חדש.
function applyReplace(d, imported) {
  const used = new Set();
  let maxNum = 0;
  const cases = imported.cases.map((c) => ({ ...c }));
  cases.forEach((c) => {
    if (c.id && !used.has(c.id)) {
      used.add(c.id);
      maxNum = Math.max(maxNum, idNum(c.id));
    } else {
      c.id = null;
    }
  });
  let next = Math.max(maxNum + 1, imported.nextId);
  cases.forEach((c) => { if (!c.id) c.id = formatId(next++); });

  d.schemaVersion = SCHEMA_VERSION;
  d.cases = cases;
  d.nextId = next;
}

// מיזוג: כל תרחיש מיובא מקבל ID חדש
function applyMerge(d, imported) {
  imported.cases.forEach((c) => { d.cases.push({ ...c, id: formatId(d.nextId++) }); });
}

async function handleImportFile(file) {
  let imported;
  try {
    const text = await file.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch (_) { throw new Error('הקובץ אינו קובץ JSON תקין.'); }
    imported = parseImport(parsed);
  } catch (err) {
    await showDialog({
      title: 'הייבוא נכשל',
      message: `${err.message}\nהנתונים הקיימים לא השתנו.`,
      buttons: [{ label: 'סגירה', value: true, focus: true }],
    });
    return;
  }

  const n = imported.cases.length;
  const existing = data.cases.length;

  const mode = await showDialog({
    title: 'ייבוא תרחישים',
    message: `בקובץ יש ${casesCount(n)}. איך לייבא?\n\n"החלף הכול" – מוחק את כל התרחישים הקיימים וטוען במקומם את הקובץ.\n"הוסף לקיימים" – מוסיף את התרחישים מהקובץ, כל אחד עם ID חדש.`,
    buttons: [
      { label: 'הוסף לקיימים', value: 'merge', variant: 'primary' },
      { label: 'החלף הכול', value: 'replace', variant: 'danger' },
      { label: 'ביטול', value: null, focus: true },
    ],
  });
  if (!mode) return;

  if (mode === 'replace' && existing > 0) {
    const confirmed = await showDialog({
      title: 'אזהרה: החלפת כל הנתונים',
      message: `הפעולה תמחק לצמיתות ${casesCount(existing)} קיימים, ובמקומם ייטענו ${casesCount(n)} מהקובץ.\nמומלץ לייצא גיבוי לפני כן.`,
      buttons: [
        { label: 'מחיקה והחלפה', value: true, variant: 'danger' },
        { label: 'ביטול', value: false, focus: true },
      ],
    });
    if (confirmed !== true) return;
  }

  const ok = commit((d) => (mode === 'replace' ? applyReplace(d, imported) : applyMerge(d, imported)));
  if (!ok) return;
  showList();
  toast(`יובאו ${casesCount(n)}.`);
}

/* ---------- אתחול ---------- */

function fillSelect(id, map, allLabel) {
  $(id).innerHTML = (allLabel ? `<option value="">${esc(allLabel)}</option>` : '') + optionsHtml(map);
}

function init() {
  fillSelect('filter-priority', PRIORITIES, 'כל העדיפויות');
  fillSelect('filter-status', STATUSES, 'כל הסטטוסים');
  fillSelect('filter-type', TYPES, 'כל הסוגים');
  fillSelect('f-priority', PRIORITIES);
  fillSelect('f-status', STATUSES);
  fillSelect('f-type', TYPES);

  // כותרת עליונה
  $('home-btn').addEventListener('click', () => leaveFormThen(showList));
  $('new-case-btn').addEventListener('click', () => leaveFormThen(() => openForm(null)));
  $('first-case-btn').addEventListener('click', () => openForm(null));
  $('export-json-btn').addEventListener('click', exportJson);
  $('export-csv-btn').addEventListener('click', exportCsv);
  $('import-json-btn').addEventListener('click', () => leaveFormThen(() => $('import-file').click()));
  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) await handleImportFile(file);
  });

  // חיפוש, סינון ומיון
  $('search-input').addEventListener('input', (e) => { ui.search = e.target.value; renderList(); });
  ['priority', 'status', 'type'].forEach((key) => {
    $(`filter-${key}`).addEventListener('change', (e) => { ui.filters[key] = e.target.value; renderList(); });
  });
  $('clear-filters-btn').addEventListener('click', () => {
    ui.search = '';
    ui.filters = { priority: '', status: '', type: '' };
    $('search-input').value = '';
    ['priority', 'status', 'type'].forEach((key) => { $(`filter-${key}`).value = ''; });
    renderList();
  });
  document.querySelectorAll('.sort-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      if (ui.sort.key === key) ui.sort.dir = ui.sort.dir === 'asc' ? 'desc' : 'asc';
      else ui.sort = { key, dir: key === 'updatedAt' ? 'desc' : 'asc' };
      renderList();
    });
  });

  // טבלה: פתיחת תרחיש ושינוי סטטוס מהיר
  const tbody = $('cases-tbody');
  tbody.addEventListener('click', (e) => {
    if (e.target.closest('select')) return;
    const row = e.target.closest('tr[data-id]');
    if (row) openDetail(row.dataset.id);
  });
  tbody.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[data-id]')) openDetail(e.target.dataset.id);
  });
  tbody.addEventListener('change', (e) => {
    if (e.target.matches('.status-select')) changeStatus(e.target.dataset.id, e.target.value);
  });

  // טופס
  $('case-form').addEventListener('submit', (e) => { e.preventDefault(); saveForm(); });
  $('cancel-btn').addEventListener('click', cancelForm);
  $('add-step-btn').addEventListener('click', () => {
    ui.steps.push('');
    renderSteps(ui.steps.length - 1);
  });
  $('steps-list').addEventListener('input', (e) => {
    if (e.target.matches('.step-input')) ui.steps[Number(e.target.dataset.index)] = e.target.value;
  });
  $('steps-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) handleStepAction(btn.dataset.action, Number(btn.dataset.index));
  });

  // צפייה בתרחיש
  $('detail-content').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = $('detail-content').dataset.id;
    if (btn.dataset.action === 'back') showList();
    else if (btn.dataset.action === 'edit') openForm(id);
    else if (btn.dataset.action === 'duplicate') duplicateCase(id);
    else if (btn.dataset.action === 'delete') deleteCase(id);
  });

  // אזהרה בסגירת הדף כשיש שינויים שלא נשמרו
  window.addEventListener('beforeunload', (e) => {
    if (isFormDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  // סנכרון כשהאתר פתוח בכמה לשוניות
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    data = loadData();
    if (ui.view === 'list') renderList();
  });

  showList();
}

init();
