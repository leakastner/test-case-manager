// פונקציות עזר משותפות לבדיקות
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { expect } = require('@playwright/test');

// האתר נפתח ישירות מהקובץ, בלי שרת (כמו בשימוש אמיתי)
const APP_URL = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;

async function openApp(page) {
  await page.goto(APP_URL);
  await expect(page.locator('#list-view')).toBeVisible();
}

/**
 * יוצר תרחיש דרך הממשק ומחזיר את ה-ID שקיבל.
 * עדיפות, סטטוס וסוג מועברים לפי התווית בעברית, למשל { priority: 'גבוהה' }.
 */
async function createCase(page, data = {}) {
  const c = { title: 'תרחיש בדיקה', steps: ['צעד ראשון'], expected: 'תוצאה צפויה', ...data };

  await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
  await expect(page.locator('#form-view')).toBeVisible();

  await page.locator('#f-title').fill(c.title);
  if (c.preconditions) await page.locator('#f-pre').fill(c.preconditions);
  for (let i = 0; i < c.steps.length; i++) {
    if (i > 0) await page.getByRole('button', { name: '+ הוסף צעד' }).click();
    await page.locator('.step-input').nth(i).fill(c.steps[i]);
  }
  await page.locator('#f-expected').fill(c.expected);
  if (c.priority) await page.locator('#f-priority').selectOption({ label: c.priority });
  if (c.status) await page.locator('#f-status').selectOption({ label: c.status });
  if (c.type) await page.locator('#f-type').selectOption({ label: c.type });

  await saveForm(page);
  await expect(page.locator('#detail-view')).toBeVisible();
  return (await page.locator('#detail-content .case-id').textContent()).trim();
}

async function saveForm(page) {
  await page.getByRole('button', { name: 'שמור', exact: true }).click();
}

async function goToList(page) {
  await page.locator('#home-btn').click();
  await expect(page.locator('#list-view')).toBeVisible();
}

function rows(page) {
  return page.locator('#cases-tbody tr');
}

function row(page, id) {
  return rows(page).filter({ has: page.locator('td:first-child', { hasText: id }) });
}

async function visibleIds(page) {
  const ids = await rows(page).locator('td:first-child').allTextContents();
  return ids.map((s) => s.trim());
}

async function openCase(page, id) {
  await row(page, id).locator('td').nth(1).click();
  await expect(page.locator('#detail-view')).toBeVisible();
}

function dialog(page) {
  return page.locator('#dialog');
}

async function dialogClick(page, name) {
  await dialog(page).getByRole('button', { name, exact: true }).click();
}

function todayStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** לוחץ על כפתור ייצוא ומחזיר את שם הקובץ ואת התוכן הגולמי (Buffer). */
async function download(page, buttonName) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: buttonName }).click();
  const dl = await downloadPromise;
  const buffer = fs.readFileSync(await dl.path());
  return { filename: dl.suggestedFilename(), buffer };
}

async function exportJson(page) {
  const { filename, buffer } = await download(page, 'ייצוא JSON');
  return { filename, buffer, json: JSON.parse(buffer.toString('utf8')) };
}

/** בוחר קובץ בכפתור "ייבוא JSON", כמו משתמשת אמיתית. */
async function importFile(page, buffer, name = 'import.json') {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'ייבוא JSON' }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name, mimeType: 'application/json', buffer });
}

/** מפענח CSV (כולל תאים במירכאות עם פסיקים, מירכאות כפולות ושורות חדשות). */
function parseCsv(text) {
  const out = [];
  let rowArr = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { rowArr.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      rowArr.push(field); out.push(rowArr); rowArr = []; field = '';
    } else field += ch;
  }
  if (field || rowArr.length) { rowArr.push(field); out.push(rowArr); }
  return out;
}

module.exports = {
  APP_URL, openApp, createCase, saveForm, goToList, rows, row, visibleIds, openCase,
  dialog, dialogClick, todayStamp, download, exportJson, importFile, parseCsv,
};
