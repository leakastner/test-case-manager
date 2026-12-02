// בדיקות אוטומטיות לגרסה 1, לפי SPEC.md
const { test, expect } = require('@playwright/test');
const h = require('./helpers');

test.beforeEach(async ({ page }) => {
  await h.openApp(page);
});

/* =========================================================
   יצירת תרחיש ובדיקת שדות חובה (SPEC 3, 4.1, 4.2)
   ========================================================= */
test.describe('יצירת תרחיש ושדות חובה', () => {
  test('במצב ריק מוצגת הודעה עם כפתור "צור תרחיש ראשון" שפותח טופס', async ({ page }) => {
    await expect(page.locator('#empty-state')).toBeVisible();
    await page.getByRole('button', { name: 'צור תרחיש ראשון' }).click();
    await expect(page.locator('#form-view')).toBeVisible();
    await expect(page.locator('#form-title')).toHaveText('תרחיש חדש');
  });

  test('ערכי ברירת מחדל בתרחיש חדש: עדיפות בינונית, סטטוס לא הורץ, סוג פונקציונלי', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await expect(page.locator('#f-priority option:checked')).toHaveText('בינונית');
    await expect(page.locator('#f-status option:checked')).toHaveText('לא הורץ');
    await expect(page.locator('#f-type option:checked')).toHaveText('פונקציונלי');
  });

  test('רשימות הבחירה מכילות בדיוק את הערכים שבאפיון', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await expect(page.locator('#f-priority option')).toHaveText(['גבוהה', 'בינונית', 'נמוכה']);
    await expect(page.locator('#f-status option')).toHaveText(['לא הורץ', 'עבר', 'נכשל', 'חסום']);
    await expect(page.locator('#f-type option')).toHaveText(['פונקציונלי', 'שלילי', 'UI', 'אינטגרציה']);
  });

  test('שמירת טופס ריק מציגה שגיאה לכל שדה חובה ולא שומרת', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await h.saveForm(page);

    await expect(page.locator('#err-title')).toBeVisible();
    await expect(page.locator('#err-steps')).toBeVisible();
    await expect(page.locator('#err-expected')).toBeVisible();
    await expect(page.locator('#form-view')).toBeVisible();

    await h.goToList(page);
    await expect(page.locator('#empty-state')).toBeVisible();
  });

  const requiredFields = [
    { field: 'כותרת', error: '#err-title', fill: { steps: ['צעד'], expected: 'תוצאה' } },
    { field: 'צעדים', error: '#err-steps', fill: { title: 'כותרת', expected: 'תוצאה' } },
    { field: 'תוצאה צפויה', error: '#err-expected', fill: { title: 'כותרת', steps: ['צעד'] } },
  ];
  for (const { field, error, fill } of requiredFields) {
    test(`חסר רק השדה "${field}": מוצגת שגיאה רק לשדה הזה`, async ({ page }) => {
      await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
      if (fill.title) await page.locator('#f-title').fill(fill.title);
      if (fill.steps) await page.locator('.step-input').first().fill(fill.steps[0]);
      if (fill.expected) await page.locator('#f-expected').fill(fill.expected);
      await h.saveForm(page);

      await expect(page.locator(error)).toBeVisible();
      for (const other of ['#err-title', '#err-steps', '#err-expected'].filter((e) => e !== error)) {
        await expect(page.locator(other)).toBeHidden();
      }
      await expect(page.locator('#form-view')).toBeVisible();
    });
  }

  test('כותרת שמכילה רק רווחים נחשבת ריקה', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('#f-title').fill('   ');
    await page.locator('.step-input').first().fill('צעד');
    await page.locator('#f-expected').fill('תוצאה');
    await h.saveForm(page);
    await expect(page.locator('#err-title')).toBeVisible();
    await expect(page.locator('#form-view')).toBeVisible();
  });

  test('צעד שמכיל רק רווחים לא נחשב צעד', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('#f-title').fill('כותרת');
    await page.locator('.step-input').first().fill('   ');
    await page.locator('#f-expected').fill('תוצאה');
    await h.saveForm(page);
    await expect(page.locator('#err-steps')).toBeVisible();
  });

  test('תנאים מקדימים אינם שדה חובה', async ({ page }) => {
    const id = await h.createCase(page, { title: 'בלי תנאים מקדימים' });
    expect(id).toBe('TC-001');
    await expect(page.locator('#detail-content h1')).toHaveText('בלי תנאים מקדימים');
  });

  test('תרחיש שנשמר מוצג עם כל השדות, והצעדים ממוספרים לפי הסדר', async ({ page }) => {
    await h.createCase(page, {
      title: 'כניסה עם סיסמה שגויה',
      preconditions: 'קיים משתמש רשום',
      steps: ['פתח את מסך הכניסה', 'הזן סיסמה שגויה', 'לחץ על כניסה'],
      expected: 'מוצגת הודעת שגיאה',
      priority: 'גבוהה',
      status: 'נכשל',
      type: 'שלילי',
    });

    const detail = page.locator('#detail-content');
    await expect(detail.locator('h1')).toHaveText('כניסה עם סיסמה שגויה');
    await expect(detail).toContainText('קיים משתמש רשום');
    await expect(detail.locator('ol li')).toHaveText(['פתח את מסך הכניסה', 'הזן סיסמה שגויה', 'לחץ על כניסה']);
    await expect(detail).toContainText('מוצגת הודעת שגיאה');
    await expect(detail).toContainText('גבוהה');
    await expect(detail).toContainText('נכשל');
    await expect(detail).toContainText('שלילי');
    await expect(detail).toContainText('נוצר:');
    await expect(detail).toContainText('עודכן לאחרונה:');
  });

  test('בטופס אפשר לשנות את סדר הצעדים ולמחוק צעד', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('#f-title').fill('סדר צעדים');
    await page.locator('.step-input').nth(0).fill('א');
    await page.getByRole('button', { name: '+ הוסף צעד' }).click();
    await page.locator('.step-input').nth(1).fill('ב');
    await page.getByRole('button', { name: '+ הוסף צעד' }).click();
    await page.locator('.step-input').nth(2).fill('ג');

    await page.getByRole('button', { name: 'הזזת צעד 3 למעלה' }).click(); // א, ג, ב
    await page.getByRole('button', { name: 'מחיקת צעד 1' }).click();      // ג, ב
    await page.locator('#f-expected').fill('תוצאה');
    await h.saveForm(page);

    await expect(page.locator('#detail-content ol li')).toHaveText(['ג', 'ב']);
  });

  test('ביטול עם שינויים שלא נשמרו מבקש אישור', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('#f-title').fill('טיוטה');
    await page.getByRole('button', { name: 'ביטול', exact: true }).click();

    await expect(h.dialog(page)).toBeVisible();
    await h.dialogClick(page, 'חזרה לעריכה');
    await expect(page.locator('#form-view')).toBeVisible();
    await expect(page.locator('#f-title')).toHaveValue('טיוטה');

    await page.getByRole('button', { name: 'ביטול', exact: true }).click();
    await h.dialogClick(page, 'יציאה בלי שמירה');
    await expect(page.locator('#empty-state')).toBeVisible();
  });

  test('ביטול בלי שינויים יוצא מהטופס בלי לבקש אישור', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.getByRole('button', { name: 'ביטול', exact: true }).click();
    await expect(h.dialog(page)).toBeHidden();
    await expect(page.locator('#list-view')).toBeVisible();
  });

  test('עריכת תרחיש מעדכנת את השדות ושומרת על אותו ID', async ({ page }) => {
    await h.createCase(page, { title: 'כותרת מקורית' });
    await page.getByRole('button', { name: 'עריכה' }).click();
    await expect(page.locator('#form-title')).toContainText('TC-001');
    await page.locator('#f-title').fill('כותרת מעודכנת');
    await page.locator('#f-priority').selectOption({ label: 'נמוכה' });
    await h.saveForm(page);

    await expect(page.locator('#detail-content .case-id')).toHaveText('TC-001');
    await expect(page.locator('#detail-content h1')).toHaveText('כותרת מעודכנת');
    await expect(page.locator('#detail-content')).toContainText('נמוכה');
  });
});

/* =========================================================
   פורמט ID (SPEC 3)
   ========================================================= */
test.describe('פורמט ID', () => {
  test('ה-ID נוצר אוטומטית ורץ בפורמט TC-001, TC-002, TC-003', async ({ page }) => {
    expect(await h.createCase(page, { title: 'ראשון' })).toBe('TC-001');
    expect(await h.createCase(page, { title: 'שני' })).toBe('TC-002');
    expect(await h.createCase(page, { title: 'שלישי' })).toBe('TC-003');

    await h.goToList(page);
    for (const id of await h.visibleIds(page)) {
      expect(id).toMatch(/^TC-\d{3}$/);
    }
  });

  test('ID של תרחיש שנמחק לא חוזר לשימוש', async ({ page }) => {
    await h.createCase(page, { title: 'ראשון' });
    await h.createCase(page, { title: 'שני' });
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');

    expect(await h.createCase(page, { title: 'שלישי' })).toBe('TC-003');
  });

  test('ה-ID לא ניתן לעריכה בטופס', async ({ page }) => {
    await h.createCase(page);
    await page.getByRole('button', { name: 'עריכה' }).click();
    const values = await page.locator('#case-form input, #case-form textarea')
      .evaluateAll((els) => els.map((e) => e.value));
    expect(values).not.toContain('TC-001');
  });
});

/* =========================================================
   שכפול (SPEC 4.4)
   ========================================================= */
test.describe('שכפול', () => {
  test('שכפול יוצר עותק עם ID חדש, "(עותק)" בכותרת וסטטוס "לא הורץ"', async ({ page }) => {
    await h.createCase(page, {
      title: 'מקור',
      preconditions: 'תנאי',
      steps: ['צעד 1', 'צעד 2'],
      expected: 'תוצאה',
      priority: 'גבוהה',
      status: 'נכשל',
      type: 'UI',
    });
    await page.getByRole('button', { name: 'שכפול' }).click();

    const detail = page.locator('#detail-content');
    await expect(detail.locator('.case-id')).toHaveText('TC-002');
    await expect(detail.locator('h1')).toHaveText('מקור (עותק)');
    await expect(detail).toContainText('סטטוס: לא הורץ');
    await expect(detail).toContainText('עדיפות: גבוהה');
    await expect(detail).toContainText('סוג: UI');
    await expect(detail).toContainText('תנאי');
    await expect(detail.locator('ol li')).toHaveText(['צעד 1', 'צעד 2']);
    await expect(detail).toContainText('תוצאה');
  });

  test('השכפול לא משנה את התרחיש המקורי', async ({ page }) => {
    await h.createCase(page, { title: 'מקור', status: 'נכשל' });
    await page.getByRole('button', { name: 'שכפול' }).click();
    await h.goToList(page);

    await expect(h.rows(page)).toHaveCount(2);
    await expect(h.row(page, 'TC-001')).toContainText('מקור');
    await expect(h.row(page, 'TC-001').locator('.status-select option:checked')).toHaveText('נכשל');
  });
});

/* =========================================================
   מחיקה (SPEC 4.5)
   ========================================================= */
test.describe('מחיקה', () => {
  test('מחיקה מבקשת אישור, וביטול משאיר את התרחיש', async ({ page }) => {
    await h.createCase(page, { title: 'לא למחוק' });
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await expect(h.dialog(page)).toBeVisible();
    await expect(h.dialog(page)).toContainText('TC-001');
    await h.dialogClick(page, 'ביטול');

    await expect(page.locator('#detail-content h1')).toHaveText('לא למחוק');
    await h.goToList(page);
    await expect(h.rows(page)).toHaveCount(1);
  });

  test('אישור מחיקה מסיר את התרחיש וחוזר לרשימה', async ({ page }) => {
    await h.createCase(page, { title: 'נשאר' });
    await h.createCase(page, { title: 'נמחק' });
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');

    await expect(page.locator('#list-view')).toBeVisible();
    expect(await h.visibleIds(page)).toEqual(['TC-001']);
  });

  test('מחיקת התרחיש האחרון מחזירה את מצב הרשימה הריקה', async ({ page }) => {
    await h.createCase(page);
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');
    await expect(page.locator('#empty-state')).toBeVisible();
  });
});

/* =========================================================
   חיפוש, סינון, מיון וסיכום (SPEC 4.1)
   ========================================================= */
test.describe('חיפוש וסינון', () => {
  test.beforeEach(async ({ page }) => {
    await h.createCase(page, { title: 'כניסה עם סיסמה שגויה', priority: 'גבוהה', status: 'נכשל', type: 'שלילי' });
    await h.createCase(page, { title: 'כניסה מוצלחת', priority: 'בינונית', status: 'עבר', type: 'פונקציונלי' });
    await h.createCase(page, { title: 'תצוגת דף הבית', priority: 'נמוכה', type: 'UI' });
    await h.goToList(page);
  });

  test('הטבלה מציגה את כל העמודות הנדרשות', async ({ page }) => {
    // כל כותרת מתחילה בשם הצפוי. סימן המיון (▲/▼) שאחריו לא נבדק.
    const expected = ['ID', 'כותרת', 'עדיפות', 'סטטוס', 'סוג', 'תאריך עדכון'];
    await expect(page.locator('.cases-table thead th'))
      .toHaveText(expected.map((name) => new RegExp(`^${name}`)));
  });

  test('חיפוש לפי חלק מהכותרת', async ({ page }) => {
    await page.locator('#search-input').fill('כניסה');
    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002']);
    await expect(page.locator('#summary')).toContainText('מוצגים 2 מתוך 3');
  });

  test('חיפוש לפי ID, גם באותיות קטנות', async ({ page }) => {
    await page.locator('#search-input').fill('TC-003');
    expect(await h.visibleIds(page)).toEqual(['TC-003']);
    await page.locator('#search-input').fill('tc-003');
    expect(await h.visibleIds(page)).toEqual(['TC-003']);
  });

  test('חיפוש בלי תוצאות מציג הודעה מתאימה', async ({ page }) => {
    await page.locator('#search-input').fill('לא קיים בכלל');
    await expect(page.locator('#no-results')).toBeVisible();
    await expect(page.locator('#table-wrap')).toBeHidden();
  });

  test('סינון לפי עדיפות', async ({ page }) => {
    await page.locator('#filter-priority').selectOption({ label: 'גבוהה' });
    expect(await h.visibleIds(page)).toEqual(['TC-001']);
  });

  test('סינון לפי סטטוס', async ({ page }) => {
    await page.locator('#filter-status').selectOption({ label: 'עבר' });
    expect(await h.visibleIds(page)).toEqual(['TC-002']);
  });

  test('סינון לפי סוג', async ({ page }) => {
    await page.locator('#filter-type').selectOption({ label: 'UI' });
    expect(await h.visibleIds(page)).toEqual(['TC-003']);
  });

  test('שילוב של חיפוש וסינון', async ({ page }) => {
    await page.locator('#search-input').fill('כניסה');
    await page.locator('#filter-status').selectOption({ label: 'עבר' });
    expect(await h.visibleIds(page)).toEqual(['TC-002']);
  });

  test('שילוב של כמה מסננים בלי התאמה מציג "לא נמצאו"', async ({ page }) => {
    await page.locator('#filter-priority').selectOption({ label: 'גבוהה' });
    await page.locator('#filter-type').selectOption({ label: 'פונקציונלי' });
    await expect(page.locator('#no-results')).toBeVisible();
  });

  test('"ניקוי סינון" מחזיר את כל התרחישים', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'ניקוי סינון' })).toBeHidden();
    await page.locator('#search-input').fill('כניסה');
    await page.locator('#filter-priority').selectOption({ label: 'גבוהה' });
    await page.getByRole('button', { name: 'ניקוי סינון' }).click();

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002', 'TC-003']);
    await expect(page.locator('#search-input')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'ניקוי סינון' })).toBeHidden();
  });

  test('שורת הסיכום מציגה את מספר התרחישים בכל סטטוס', async ({ page }) => {
    const summary = page.locator('#summary');
    await expect(summary).toContainText('סה"כ: 3');
    await expect(summary).toContainText('לא הורץ: 1');
    await expect(summary).toContainText('עבר: 1');
    await expect(summary).toContainText('נכשל: 1');
    await expect(summary).toContainText('חסום: 0');
  });

  test('שינוי סטטוס מהיר מהטבלה מעדכן את הסיכום ואת הסינון', async ({ page }) => {
    await h.row(page, 'TC-003').locator('.status-select').selectOption({ label: 'חסום' });
    await expect(page.locator('#summary')).toContainText('חסום: 1');
    await expect(page.locator('#summary')).toContainText('לא הורץ: 0');
    await page.locator('#filter-status').selectOption({ label: 'חסום' });
    expect(await h.visibleIds(page)).toEqual(['TC-003']);
  });

  test('מיון: ברירת מחדל לפי ID בסדר עולה, ולחיצה על הכותרת הופכת את הסדר', async ({ page }) => {
    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002', 'TC-003']);
    await page.getByRole('button', { name: /^ID/ }).click();
    expect(await h.visibleIds(page)).toEqual(['TC-003', 'TC-002', 'TC-001']);
  });

  test('מיון לפי עדיפות', async ({ page }) => {
    await page.getByRole('button', { name: /^עדיפות/ }).click();
    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002', 'TC-003']); // גבוהה, בינונית, נמוכה
    await page.getByRole('button', { name: /^עדיפות/ }).click();
    expect(await h.visibleIds(page)).toEqual(['TC-003', 'TC-002', 'TC-001']);
  });
});

/* =========================================================
   שמירה אחרי רענון (SPEC 5)
   ========================================================= */
test.describe('שמירה אחרי רענון', () => {
  test('תרחיש שנוצר נשאר עם כל השדות אחרי רענון הדף', async ({ page }) => {
    await h.createCase(page, {
      title: 'נשמר אחרי רענון',
      preconditions: 'תנאי',
      steps: ['א', 'ב'],
      expected: 'תוצאה',
      priority: 'גבוהה',
      status: 'עבר',
      type: 'אינטגרציה',
    });
    await page.reload();

    await expect(h.rows(page)).toHaveCount(1);
    await h.openCase(page, 'TC-001');
    const detail = page.locator('#detail-content');
    await expect(detail.locator('h1')).toHaveText('נשמר אחרי רענון');
    await expect(detail).toContainText('תנאי');
    await expect(detail.locator('ol li')).toHaveText(['א', 'ב']);
    await expect(detail).toContainText('תוצאה');
    await expect(detail).toContainText('עדיפות: גבוהה');
    await expect(detail).toContainText('סטטוס: עבר');
    await expect(detail).toContainText('סוג: אינטגרציה');
  });

  test('עריכה, שינוי סטטוס מהיר, שכפול ומחיקה נשמרים אחרי רענון', async ({ page }) => {
    await h.createCase(page, { title: 'ראשון' });
    await page.getByRole('button', { name: 'עריכה' }).click();
    await page.locator('#f-title').fill('ראשון ערוך');
    await h.saveForm(page);
    await page.getByRole('button', { name: 'שכפול' }).click();       // TC-002
    await h.createCase(page, { title: 'יימחק' });                     // TC-003
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');
    await h.row(page, 'TC-001').locator('.status-select').selectOption({ label: 'נכשל' });

    await page.reload();

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002']);
    await expect(h.row(page, 'TC-001')).toContainText('ראשון ערוך');
    await expect(h.row(page, 'TC-002')).toContainText('ראשון ערוך (עותק)');
    await expect(h.row(page, 'TC-001').locator('.status-select option:checked')).toHaveText('נכשל');
  });

  test('מונה ה-ID נשמר אחרי רענון (ID שנמחק לא חוזר)', async ({ page }) => {
    await h.createCase(page, { title: 'ראשון' });
    await h.createCase(page, { title: 'שני' });
    await page.getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');
    await page.reload();

    expect(await h.createCase(page, { title: 'שלישי' })).toBe('TC-003');
  });
});

/* =========================================================
   ייצוא JSON (SPEC 6.1)
   ========================================================= */
test.describe('ייצוא JSON', () => {
  test('הקובץ נקרא test-cases-YYYY-MM-DD.json ומכיל את כל התרחישים ואת כל השדות', async ({ page }) => {
    await h.createCase(page, {
      title: 'ראשון', preconditions: 'תנאי', steps: ['א', 'ב'], expected: 'תוצאה',
    });
    await h.createCase(page, { title: 'שני' });

    const { filename, json } = await h.exportJson(page);
    expect(filename).toBe(`test-cases-${h.todayStamp()}.json`);

    const text = JSON.stringify(json);
    expect(text).toContain('TC-001');
    expect(text).toContain('TC-002');
    const first = JSON.stringify(json).includes('"title":"ראשון"');
    expect(first).toBe(true);
    expect(text).toContain('תנאי');
    expect(text).toContain('"א"');
    expect(text).toContain('"ב"');
    expect(text).toContain('תוצאה');
  });

  test('הייצוא כולל את כל התרחישים גם כשיש סינון פעיל', async ({ page }) => {
    await h.createCase(page, { title: 'גבוה', priority: 'גבוהה' });
    await h.createCase(page, { title: 'נמוך', priority: 'נמוכה' });
    await h.goToList(page);
    await page.locator('#filter-priority').selectOption({ label: 'גבוהה' });

    const { json } = await h.exportJson(page);
    const text = JSON.stringify(json);
    expect(text).toContain('גבוה');
    expect(text).toContain('נמוך');
  });
});

/* =========================================================
   ייבוא JSON (SPEC 6.2)
   ========================================================= */
test.describe('ייבוא JSON', () => {
  /** יוצר שני תרחישים בהקשר דפדפן נפרד ומחזיר את קובץ הייצוא שלהם. */
  async function makeBackup(browser, titles = ['מגיבוי 1', 'מגיבוי 2']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await h.openApp(page);
    for (const title of titles) {
      await h.createCase(page, { title, preconditions: `תנאי של ${title}`, steps: ['צעד'], expected: 'תוצאה', priority: 'גבוהה' });
    }
    const { buffer } = await h.exportJson(page);
    await context.close();
    return buffer;
  }

  test('שחזור מגיבוי לדפדפן ריק: התרחישים חוזרים עם אותם ID ושדות', async ({ page, browser }) => {
    const backup = await makeBackup(browser);
    await h.importFile(page, backup);
    await expect(h.dialog(page)).toBeVisible();
    await h.dialogClick(page, 'החלף הכול');

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002']);
    await h.openCase(page, 'TC-002');
    await expect(page.locator('#detail-content h1')).toHaveText('מגיבוי 2');
    await expect(page.locator('#detail-content')).toContainText('תנאי של מגיבוי 2');
    await expect(page.locator('#detail-content')).toContainText('עדיפות: גבוהה');
  });

  test('אחרי שחזור מגיבוי, תרחיש חדש מקבל את ה-ID הבא', async ({ page, browser }) => {
    const backup = await makeBackup(browser);
    await h.importFile(page, backup);
    await h.dialogClick(page, 'החלף הכול');
    expect(await h.createCase(page, { title: 'חדש' })).toBe('TC-003');
  });

  test('חלון הייבוא מציע "החלף הכול" ו"הוסף לקיימים", וביטול לא משנה דבר', async ({ page, browser }) => {
    await h.createCase(page, { title: 'קיים' });
    await h.goToList(page);
    const backup = await makeBackup(browser);
    await h.importFile(page, backup);

    await expect(h.dialog(page).getByRole('button', { name: 'החלף הכול' })).toBeVisible();
    await expect(h.dialog(page).getByRole('button', { name: 'הוסף לקיימים' })).toBeVisible();
    await h.dialogClick(page, 'ביטול');

    expect(await h.visibleIds(page)).toEqual(['TC-001']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים');
  });

  test('"החלף הכול" מציג אזהרה עם מספר התרחישים שיימחקו, וביטול שומר על הנתונים', async ({ page, browser }) => {
    await h.createCase(page, { title: 'קיים 1' });
    await h.createCase(page, { title: 'קיים 2' });
    await h.createCase(page, { title: 'קיים 3' });
    await h.goToList(page);
    const backup = await makeBackup(browser);

    await h.importFile(page, backup);
    await h.dialogClick(page, 'החלף הכול');
    await expect(h.dialog(page)).toBeVisible();
    await expect(h.dialog(page)).toContainText('3 תרחישים');
    await h.dialogClick(page, 'ביטול');

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002', 'TC-003']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים 1');
  });

  test('"החלף הכול" אחרי אישור האזהרה מחליף את כל הנתונים', async ({ page, browser }) => {
    await h.createCase(page, { title: 'קיים 1' });
    await h.createCase(page, { title: 'קיים 2' });
    await h.createCase(page, { title: 'קיים 3' });
    await h.goToList(page);
    const backup = await makeBackup(browser);

    await h.importFile(page, backup);
    await h.dialogClick(page, 'החלף הכול');
    await h.dialogClick(page, 'מחיקה והחלפה');

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002']);
    await expect(h.row(page, 'TC-001')).toContainText('מגיבוי 1');
    await expect(page.locator('#cases-tbody')).not.toContainText('קיים');
  });

  test('"הוסף לקיימים" מוסיף את התרחישים, וכל אחד מקבל ID חדש', async ({ page, browser }) => {
    await h.createCase(page, { title: 'קיים 1' });
    await h.createCase(page, { title: 'קיים 2' });
    await h.goToList(page);
    const backup = await makeBackup(browser); // בקובץ: TC-001, TC-002

    await h.importFile(page, backup);
    await h.dialogClick(page, 'הוסף לקיימים');

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002', 'TC-003', 'TC-004']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים 1');
    await expect(h.row(page, 'TC-002')).toContainText('קיים 2');
    await expect(h.row(page, 'TC-003')).toContainText('מגיבוי 1');
    await expect(h.row(page, 'TC-004')).toContainText('מגיבוי 2');
  });

  test('בסיום הייבוא מוצגת הודעה עם מספר התרחישים שיובאו', async ({ page, browser }) => {
    const backup = await makeBackup(browser);
    await h.importFile(page, backup);
    await h.dialogClick(page, 'הוסף לקיימים');
    await expect(page.locator('#toast')).toContainText('2 תרחישים');
  });

  test('קובץ שאינו JSON נדחה עם הודעת שגיאה, והנתונים לא משתנים', async ({ page }) => {
    await h.createCase(page, { title: 'קיים' });
    await h.goToList(page);
    await h.importFile(page, Buffer.from('זה לא JSON {{{'));

    await expect(h.dialog(page)).toBeVisible();
    await expect(h.dialog(page)).toContainText('הייבוא נכשל');
    await h.dialogClick(page, 'סגירה');
    expect(await h.visibleIds(page)).toEqual(['TC-001']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים');
  });

  test('קובץ JSON עם תרחיש חסר שדות חובה נדחה כולו', async ({ page }) => {
    await h.createCase(page, { title: 'קיים' });
    await h.goToList(page);
    const bad = {
      cases: [
        { id: 'TC-001', title: 'תקין', steps: ['צעד'], expected: 'תוצאה', priority: 'high', status: 'not_run', type: 'ui' },
        { id: 'TC-002', title: 'בלי צעדים ובלי תוצאה' },
      ],
    };
    await h.importFile(page, Buffer.from(JSON.stringify(bad)));

    await expect(h.dialog(page)).toContainText('הייבוא נכשל');
    await h.dialogClick(page, 'סגירה');
    expect(await h.visibleIds(page)).toEqual(['TC-001']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים');
  });

  test('קובץ JSON בלי רשימת תרחישים נדחה', async ({ page }) => {
    await h.importFile(page, Buffer.from(JSON.stringify({ hello: 'world' })));
    await expect(h.dialog(page)).toContainText('הייבוא נכשל');
    await h.dialogClick(page, 'סגירה');
    await expect(page.locator('#empty-state')).toBeVisible();
  });
});

/* =========================================================
   ייצוא CSV (SPEC 6.3)
   ========================================================= */
test.describe('ייצוא CSV', () => {
  async function exportCsv(page) {
    const { filename, buffer } = await h.download(page, 'ייצוא CSV');
    const hasBom = buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf;
    const text = buffer.toString('utf8').replace(/^﻿/, '');
    return { filename, hasBom, table: h.parseCsv(text) };
  }

  test('שם הקובץ, קידוד UTF-8 עם BOM, ושורת כותרות', async ({ page }) => {
    await h.createCase(page);
    const { filename, hasBom, table } = await exportCsv(page);

    expect(filename).toBe(`test-cases-${h.todayStamp()}.csv`);
    expect(hasBom).toBe(true);
    for (const col of ['ID', 'כותרת', 'תנאים מקדימים', 'צעדים', 'תוצאה צפויה', 'עדיפות', 'סטטוס', 'סוג']) {
      expect(table[0]).toContain(col);
    }
  });

  test('כל תרחיש בשורה, עם ערכים בעברית, והצעדים בתא אחד ממוספרים בשורות נפרדות', async ({ page }) => {
    await h.createCase(page, {
      title: 'כניסה', preconditions: 'משתמש רשום', steps: ['פתח מסך', 'הזן פרטים', 'לחץ כניסה'],
      expected: 'נכנס למערכת', priority: 'גבוהה', status: 'עבר', type: 'פונקציונלי',
    });
    const { table } = await exportCsv(page);
    const header = table[0];
    const r = table[1];
    const col = (name) => r[header.indexOf(name)];

    expect(table.length).toBe(2);
    expect(col('ID')).toBe('TC-001');
    expect(col('כותרת')).toBe('כניסה');
    expect(col('תנאים מקדימים')).toBe('משתמש רשום');
    expect(col('צעדים').split(/\r?\n/)).toEqual(['1. פתח מסך', '2. הזן פרטים', '3. לחץ כניסה']);
    expect(col('תוצאה צפויה')).toBe('נכנס למערכת');
    expect(col('עדיפות')).toBe('גבוהה');
    expect(col('סטטוס')).toBe('עבר');
    expect(col('סוג')).toBe('פונקציונלי');
  });

  test('פסיקים ומירכאות בטקסט נשמרים נכון', async ({ page }) => {
    await h.createCase(page, { title: 'שלום, "עולם"' });
    const { table } = await exportCsv(page);
    expect(table[1][table[0].indexOf('כותרת')]).toBe('שלום, "עולם"');
  });

  test('בלי סינון: מיוצאים כל התרחישים', async ({ page }) => {
    await h.createCase(page, { title: 'א' });
    await h.createCase(page, { title: 'ב' });
    await h.createCase(page, { title: 'ג' });
    await h.goToList(page);
    const { table } = await exportCsv(page);
    expect(table.slice(1).map((r) => r[0])).toEqual(['TC-001', 'TC-002', 'TC-003']);
  });

  test('עם סינון פעיל: מיוצאים רק התרחישים המוצגים', async ({ page }) => {
    await h.createCase(page, { title: 'גבוה', priority: 'גבוהה' });
    await h.createCase(page, { title: 'נמוך', priority: 'נמוכה' });
    await h.createCase(page, { title: 'גבוה 2', priority: 'גבוהה' });
    await h.goToList(page);
    await page.locator('#filter-priority').selectOption({ label: 'גבוהה' });

    const { table } = await exportCsv(page);
    expect(table.slice(1).map((r) => r[0])).toEqual(['TC-001', 'TC-003']);
  });
});

/* =========================================================
   נתונים פגומים ב-localStorage (SPEC 5; באג 2 ב-CLAUDE.md)
   האתר לא דורס נתונים שאינו יכול לטעון: הוא שומר עותק שלהם
   ומודיע למשתמשת, ומדווח בכנות אם שמירת העותק נכשלה.
   ========================================================= */
test.describe('נתונים פגומים ב-localStorage', () => {
  const BROKEN_JSON = '{"schemaVersion":1,"nextId":2,"cases":[{"id":"TC-001"';
  const UNKNOWN_VERSION = JSON.stringify({ schemaVersion: 99, nextId: 2, cases: [] });

  // מכין את ה-localStorage לפני שהאתר נטען, ופותח את האתר מחדש.
  // מחזיר את רשימת ההודעות (alert) שהופיעו בזמן הטעינה.
  async function openWithStoredData(page, raw, { failBackup = false } = {}) {
    const alerts = [];
    page.on('dialog', async (d) => {
      alerts.push(d.message());
      await d.accept();
    });
    await page.addInitScript(({ raw, failBackup }) => {
      if (failBackup) {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (String(key).includes('.corrupt.')) {
            throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
          }
          return original.call(this, key, value);
        };
      }
      localStorage.setItem('testCaseManager', raw);
    }, { raw, failBackup });
    await page.goto(h.APP_URL);
    await expect(page.locator('#list-view')).toBeVisible();
    return alerts;
  }

  async function corruptBackups(page) {
    return page.evaluate(() => Object.keys(localStorage)
      .filter((k) => k.startsWith('testCaseManager.corrupt.'))
      .map((k) => ({ key: k, value: localStorage.getItem(k) })));
  }

  async function expectBackupSaved(page, alerts, raw) {
    const backups = await corruptBackups(page);
    expect(backups).toHaveLength(1);
    expect(backups[0].value).toBe(raw);

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toContain('עותק שלהם נשמר');
    expect(alerts[0]).toContain(backups[0].key);

    await expect(h.rows(page)).toHaveCount(0);
    await expect(page.locator('#empty-state')).toBeVisible();
  }

  test('JSON שבור: נשמר עותק של התוכן המקורי, מוצגת הודעה עם שם המפתח, והרשימה ריקה', async ({ page }) => {
    const alerts = await openWithStoredData(page, BROKEN_JSON);
    await expectBackupSaved(page, alerts, BROKEN_JSON);
  });

  test('גרסת מבנה לא מוכרת (schemaVersion 99): נשמר עותק, מוצגת הודעה עם שם המפתח, והרשימה ריקה', async ({ page }) => {
    const alerts = await openWithStoredData(page, UNKNOWN_VERSION);
    await expectBackupSaved(page, alerts, UNKNOWN_VERSION);
  });

  test('JSON שבור ושמירת העותק נכשלת: ההודעה אומרת שלא ניתן היה לשמור עותק, ולא שהעותק נשמר', async ({ page }) => {
    const alerts = await openWithStoredData(page, BROKEN_JSON, { failBackup: true });

    expect(await corruptBackups(page)).toHaveLength(0);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toContain('לא ניתן היה לשמור עותק');
    expect(alerts[0]).not.toContain('עותק שלהם נשמר');
  });
});

/* =========================================================
   עזרים לקבוצות הבאות
   ========================================================= */

/** קורא את התוכן הגולמי של המפתח הראשי ב-localStorage (קריאה בלבד). */
function storedRaw(page) {
  return page.evaluate(() => localStorage.getItem('testCaseManager'));
}

/** תרחיש תקין לקובץ ייבוא, עם אפשרות לדרוס שדות. */
function fileCase(over = {}) {
  return {
    id: 'TC-001', title: 'מהקובץ', preconditions: '', steps: ['צעד'], expected: 'תוצאה',
    priority: 'medium', status: 'not_run', type: 'functional',
    createdAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-02T10:00:00.000Z',
    ...over,
  };
}

function jsonBuffer(obj) {
  return Buffer.from(JSON.stringify(obj));
}

/* =========================================================
   שחזור מלא מגיבוי (SPEC 6.1, 6.2, 3)
   ייצוא JSON ואחריו "החלף הכול" בדפדפן אחר צריכים להחזיר
   בדיוק את אותם נתונים, כולל nextId (SPEC 3: מספר שנמחק לא חוזר).
   ========================================================= */
test.describe('שחזור מלא מגיבוי', () => {
  const FIELDS = ['id', 'title', 'preconditions', 'steps', 'expected', 'priority', 'status', 'type', 'createdAt', 'updatedAt'];

  /**
   * יוצר 3 תרחישים מגוונים, משנה סטטוס של אחד מהם מהטבלה ומוחק את האחרון.
   * התוצאה: TC-001, TC-002 ו-nextId 4 (גבוה ממספר התרחישים וממספר ה-ID הגבוה).
   */
  async function buildOriginal(page) {
    await h.createCase(page, {
      title: 'כניסה עם סיסמה שגויה',
      preconditions: 'משתמש רשום\nהחשבון פעיל',
      steps: ['פתח את מסך הכניסה', 'הזן סיסמה שגויה', 'לחץ "כניסה"'],
      expected: 'מוצגת הודעת שגיאה\nהמשתמש לא נכנס',
      priority: 'גבוהה', status: 'נכשל', type: 'שלילי',
    });
    await h.createCase(page, {
      title: 'תצוגת דוח חודשי',
      steps: ['פתח דוח', 'סנן לפי חודש'],
      expected: 'הדוח מסונן',
      priority: 'נמוכה', type: 'UI',
    });
    await h.createCase(page, { title: 'יימחק', type: 'אינטגרציה' });

    await h.goToList(page);
    await page.getByLabel('סטטוס TC-002', { exact: true }).selectOption({ label: 'חסום' });
    await expect(page.locator('#toast')).toContainText('TC-002');

    await h.openCase(page, 'TC-003');
    await page.locator('#detail-content').getByRole('button', { name: 'מחיקה' }).click();
    await h.dialogClick(page, 'מחיקה');
    await expect(h.rows(page)).toHaveCount(2);

    return JSON.parse(await storedRaw(page));
  }

  test('קובץ הייצוא מכיל schemaVersion, nextId, app, exportedAt ואת כל השדות של כל תרחיש עם הערכים הנכונים', async ({ page }) => {
    const original = await buildOriginal(page);
    expect(original.nextId).toBe(4);

    const { filename, json } = await h.exportJson(page);
    expect(filename).toBe(`test-cases-${h.todayStamp()}.json`);

    expect(json.schemaVersion).toBe(1);
    expect(json.nextId).toBe(4);
    expect(typeof json.app).toBe('string');
    expect(json.app.length).toBeGreaterThan(0);
    expect(json.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    expect(Number.isNaN(Date.parse(json.exportedAt))).toBe(false);

    expect(json.cases).toHaveLength(2);
    for (const c of json.cases) {
      expect(Object.keys(c).sort()).toEqual([...FIELDS].sort());
      expect(Number.isNaN(Date.parse(c.createdAt))).toBe(false);
      expect(Number.isNaN(Date.parse(c.updatedAt))).toBe(false);
    }

    const [c1, c2] = json.cases;
    expect(c1).toMatchObject({
      id: 'TC-001',
      title: 'כניסה עם סיסמה שגויה',
      preconditions: 'משתמש רשום\nהחשבון פעיל',
      steps: ['פתח את מסך הכניסה', 'הזן סיסמה שגויה', 'לחץ "כניסה"'],
      expected: 'מוצגת הודעת שגיאה\nהמשתמש לא נכנס',
      priority: 'high', status: 'failed', type: 'negative',
    });
    expect(c2).toMatchObject({
      id: 'TC-002',
      title: 'תצוגת דוח חודשי',
      preconditions: '',
      steps: ['פתח דוח', 'סנן לפי חודש'],
      expected: 'הדוח מסונן',
      priority: 'low', status: 'blocked', type: 'ui',
    });
    // הסטטוס של TC-002 שונה אחרי היצירה, ולכן תאריך העדכון מאוחר מתאריך היצירה
    expect(Date.parse(c2.updatedAt)).toBeGreaterThan(Date.parse(c2.createdAt));

    // הקובץ זהה לנתונים השמורים
    expect(json.cases).toEqual(original.cases);
  });

  test('"החלף הכול" בדפדפן חדש: ה-localStorage זהה לגמרי למקור, ומוצגת הודעת סיום', async ({ page, browser }) => {
    const original = await buildOriginal(page);
    const { filename, buffer } = await h.exportJson(page);

    const context = await browser.newContext();
    const page2 = await context.newPage();
    await h.openApp(page2);
    await h.importFile(page2, buffer, filename);
    await h.dialogClick(page2, 'החלף הכול');

    await expect(page2.locator('#toast')).toContainText('יובאו 2 תרחישים');
    const restored = JSON.parse(await storedRaw(page2));
    expect(restored).toEqual(original);
    expect(restored.nextId).toBe(4);

    expect(await h.visibleIds(page2)).toEqual(['TC-001', 'TC-002']);
    await expect(h.row(page2, 'TC-002').locator('.status-select option:checked')).toHaveText('חסום');
    await h.openCase(page2, 'TC-001');
    await expect(page2.locator('#detail-content ol li')).toHaveText(['פתח את מסך הכניסה', 'הזן סיסמה שגויה', 'לחץ "כניסה"']);
    await expect(page2.locator('#detail-content')).toContainText('סטטוס: נכשל');
    await expect(page2.locator('#detail-content')).toContainText('סוג: שלילי');
    await context.close();
  });

  test('אחרי שחזור, תרחיש חדש מקבל את ה-ID הבא לפי nextId ולא מספר של תרחיש שנמחק', async ({ page, browser }) => {
    await buildOriginal(page);
    const { buffer } = await h.exportJson(page);

    const context = await browser.newContext();
    const page2 = await context.newPage();
    await h.openApp(page2);
    await h.importFile(page2, buffer);
    await h.dialogClick(page2, 'החלף הכול');
    await expect(h.rows(page2)).toHaveCount(2);

    // TC-003 נמחק לפני הגיבוי, ולכן הוא לא חוזר לשימוש
    expect(await h.createCase(page2, { title: 'אחרי שחזור' })).toBe('TC-004');
    await context.close();
  });
});

/* =========================================================
   ייבוא עם ערכים לא חוקיים (SPEC 6.2, 3)
   קובץ לא תקין נדחה כולו והנתונים הקיימים לא משתנים.
   ID חסר או כפול אינו הופך את הקובץ ללא תקין: ב"הוסף לקיימים"
   כל תרחיש מקבל ID חדש ממילא, וב"החלף הכול" ה-ID חייב להישאר ייחודי.
   ========================================================= */
test.describe('ייבוא עם ערכים לא חוקיים', () => {
  /** יוצר תרחיש קיים, מייבא את הקובץ ומוודא שנדחה כולו ושהנתונים לא השתנו. */
  async function expectRejected(page, fileObj, reason) {
    await h.createCase(page, { title: 'קיים' });
    await h.goToList(page);
    const before = await storedRaw(page);

    await h.importFile(page, jsonBuffer(fileObj));
    await expect(h.dialog(page)).toContainText('הייבוא נכשל');
    if (reason) await expect(h.dialog(page)).toContainText(reason);
    await expect(h.dialog(page)).toContainText('הנתונים הקיימים לא השתנו');
    await expect(h.dialog(page).getByRole('button', { name: 'החלף הכול' })).toHaveCount(0);
    await h.dialogClick(page, 'סגירה');

    expect(await storedRaw(page)).toBe(before);
    expect(await h.visibleIds(page)).toEqual(['TC-001']);
    await expect(h.row(page, 'TC-001')).toContainText('קיים');
  }

  test('עדיפות "urgent" באחד התרחישים: הקובץ נדחה כולו', async ({ page }) => {
    await expectRejected(page, {
      schemaVersion: 1, nextId: 3,
      cases: [fileCase({ id: 'TC-001', title: 'תקין' }), fileCase({ id: 'TC-002', priority: 'urgent' })],
    }, 'ערך העדיפות אינו תקין');
  });

  test('סטטוס לא חוקי: הקובץ נדחה כולו', async ({ page }) => {
    await expectRejected(page, {
      schemaVersion: 1, nextId: 3,
      cases: [fileCase({ id: 'TC-001' }), fileCase({ id: 'TC-002', status: 'done' })],
    }, 'ערך הסטטוס אינו תקין');
  });

  test('סוג לא חוקי: הקובץ נדחה כולו', async ({ page }) => {
    await expectRejected(page, {
      schemaVersion: 1, nextId: 3,
      cases: [fileCase({ id: 'TC-001' }), fileCase({ id: 'TC-002', type: 'performance' })],
    }, 'ערך הסוג אינו תקין');
  });

  test('רשימת תרחישים ריקה: הקובץ נדחה, ו"החלף הכול" לא מוצע כך שהנתונים לא נמחקים', async ({ page }) => {
    await expectRejected(page, { schemaVersion: 1, nextId: 1, cases: [] }, 'אין בקובץ תרחישים');
  });

  test('ID כפול בקובץ: "החלף הכול" מייבא את כל התרחישים, כל אחד עם ID ייחודי, ותרחיש חדש לא מתנגש', async ({ page }) => {
    const file = {
      schemaVersion: 1, nextId: 3,
      cases: [
        fileCase({ id: 'TC-002', title: 'ראשון עם 002' }),
        fileCase({ id: 'TC-002', title: 'שני עם 002' }),
        fileCase({ id: 'TC-001', title: 'עם 001' }),
      ],
    };
    await h.importFile(page, jsonBuffer(file));
    await h.dialogClick(page, 'החלף הכול');
    await expect(page.locator('#toast')).toContainText('יובאו 3 תרחישים');

    const stored = JSON.parse(await storedRaw(page));
    const ids = stored.cases.map((c) => c.id);
    expect(new Set(ids).size).toBe(3);
    ids.forEach((id) => expect(id).toMatch(/^TC-\d{3}$/));
    expect(stored.cases.map((c) => c.title).sort()).toEqual(['ראשון עם 002', 'שני עם 002', 'עם 001'].sort());
    const maxNum = Math.max(...ids.map((id) => parseInt(id.slice(3), 10)));
    expect(stored.nextId).toBeGreaterThan(maxNum);

    const newId = await h.createCase(page, { title: 'חדש' });
    expect(ids).not.toContain(newId);
    expect(newId).toBe(`TC-${String(stored.nextId).padStart(3, '0')}`);
  });

  test('ID חסר או לא בפורמט TC-NNN: "החלף הכול" נותן לתרחיש ID חדש וייחודי', async ({ page }) => {
    const noId = fileCase({ title: 'בלי ID' });
    delete noId.id;
    const file = {
      cases: [noId, fileCase({ id: 'TC-001', title: 'עם ID' }), fileCase({ id: 'abc', title: 'ID לא תקין' })],
    };
    await h.importFile(page, jsonBuffer(file));
    await h.dialogClick(page, 'החלף הכול');
    await expect(page.locator('#toast')).toContainText('יובאו 3 תרחישים');

    const stored = JSON.parse(await storedRaw(page));
    const byTitle = Object.fromEntries(stored.cases.map((c) => [c.title, c.id]));
    expect(byTitle['עם ID']).toBe('TC-001');
    const ids = stored.cases.map((c) => c.id);
    expect(new Set(ids).size).toBe(3);
    ids.forEach((id) => expect(id).toMatch(/^TC-\d{3}$/));
    expect(await h.createCase(page, { title: 'חדש' })).toBe('TC-004');
  });

  test('ID חסר: "הוסף לקיימים" מוסיף את התרחיש עם ID חדש אחרי הקיימים', async ({ page }) => {
    await h.createCase(page, { title: 'קיים' });
    await h.goToList(page);
    const noId = fileCase({ title: 'בלי ID' });
    delete noId.id;

    await h.importFile(page, jsonBuffer({ cases: [noId] }));
    await h.dialogClick(page, 'הוסף לקיימים');

    expect(await h.visibleIds(page)).toEqual(['TC-001', 'TC-002']);
    await expect(h.row(page, 'TC-002')).toContainText('בלי ID');
  });
});

/* =========================================================
   יציאה מטופס עם שינויים שלא נשמרו (SPEC 4.2)
   כשהטופס פתוח זמינים בכותרת: כפתור הבית, "+ תרחיש חדש" ו"ייבוא JSON"
   (כולם עוזבים את הטופס). בכל אחד מהם נדרש אישור, וגם בסגירת הדף.
   ========================================================= */
test.describe('יציאה מטופס עם שינויים', () => {
  async function openDirtyForm(page) {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await expect(page.locator('#form-view')).toBeVisible();
    await page.locator('#f-title').fill('טקסט שלא נשמר');
    await page.locator('.step-input').first().fill('צעד שלא נשמר');
  }

  async function expectStayed(page) {
    await expect(h.dialog(page)).toBeVisible();
    await expect(h.dialog(page)).toContainText('לצאת בלי לשמור?');
    await h.dialogClick(page, 'חזרה לעריכה');
    await expect(h.dialog(page)).toBeHidden();
    await expect(page.locator('#form-view')).toBeVisible();
    await expect(page.locator('#f-title')).toHaveValue('טקסט שלא נשמר');
    await expect(page.locator('.step-input').first()).toHaveValue('צעד שלא נשמר');
  }

  test('כפתור הבית (שם האתר) מבקש אישור, ו"חזרה לעריכה" משאירה את הטקסט', async ({ page }) => {
    await openDirtyForm(page);
    await page.locator('#home-btn').click();
    await expectStayed(page);
  });

  test('"+ תרחיש חדש" מטופס מלא מבקש אישור, ו"חזרה לעריכה" משאירה את הטקסט', async ({ page }) => {
    await openDirtyForm(page);
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await expectStayed(page);
  });

  test('"ייבוא JSON" מטופס מלא מבקש אישור, ו"חזרה לעריכה" לא פותחת בחירת קובץ ומשאירה את הטקסט', async ({ page }) => {
    await openDirtyForm(page);
    let chooserOpened = false;
    page.on('filechooser', () => { chooserOpened = true; });
    await page.getByRole('button', { name: 'ייבוא JSON' }).click();
    await expectStayed(page);
    expect(chooserOpened).toBe(false);
  });

  test('שינוי בצעד בלבד נחשב שינוי שלא נשמר', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('.step-input').first().fill('רק צעד');
    await page.locator('#home-btn').click();
    await expect(h.dialog(page)).toContainText('לצאת בלי לשמור?');
  });

  test('"יציאה בלי שמירה" מכפתור הבית חוזרת לרשימה בלי לשמור', async ({ page }) => {
    await openDirtyForm(page);
    await page.locator('#home-btn').click();
    await h.dialogClick(page, 'יציאה בלי שמירה');
    await expect(page.locator('#list-view')).toBeVisible();
    await expect(page.locator('#empty-state')).toBeVisible();
    expect(await storedRaw(page)).toBeNull();
  });

  test('"יציאה בלי שמירה" מ"ייבוא JSON" פותחת את בחירת הקובץ', async ({ page }) => {
    await openDirtyForm(page);
    const chooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'ייבוא JSON' }).click();
    await h.dialogClick(page, 'יציאה בלי שמירה');
    await chooserPromise;
  });

  test('סגירת הדף עם טופס מלא מקפיצה חלון beforeunload, וביטולו משאיר את הטקסט', async ({ page }) => {
    await openDirtyForm(page);
    const dialogPromise = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dlg = await dialogPromise;
    expect(dlg.type()).toBe('beforeunload');
    await dlg.dismiss();

    expect(page.isClosed()).toBe(false);
    await expect(page.locator('#f-title')).toHaveValue('טקסט שלא נשמר');
  });

  test('רענון הדף עם טופס מלא מקפיץ חלון beforeunload', async ({ page }) => {
    await openDirtyForm(page);
    const types = [];
    page.on('dialog', async (d) => { types.push(d.type()); await d.accept(); });
    await page.reload();
    expect(types).toEqual(['beforeunload']);
    await expect(page.locator('#list-view')).toBeVisible();
  });

  test('סגירת הדף בלי שינויים בטופס לא מקפיצה חלון beforeunload', async ({ page }) => {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await expect(page.locator('#form-view')).toBeVisible();
    const types = [];
    page.on('dialog', async (d) => { types.push(d.type()); await d.dismiss(); });
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(types).toEqual([]);
  });
});

/* =========================================================
   אבטחה: הזרקת HTML (XSS) (CLAUDE.md: כל טקסט מהמשתמשת עובר esc())
   טקסט עם תגיות HTML מוצג כמו שהוא ולא מורץ.
   ========================================================= */
test.describe('אבטחה: הזרקת HTML (XSS)', () => {
  const PAYLOADS = {
    'img עם onerror': '<img src=x onerror="window.__xss=1">',
    'script': '<script>window.__xss=1</script>',
  };

  async function expectSafeAndLiteral(page, id, payload) {
    // נותנים לדפדפן זמן לנסות לטעון את התמונה ולהריץ את onerror, אם נוצרה
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();

    await h.goToList(page);
    const titleCell = h.row(page, id).locator('.title-cell');
    await expect(titleCell).toHaveText(payload);
    await expect(page.locator('#cases-tbody img, #cases-tbody script')).toHaveCount(0);

    await h.openCase(page, id);
    const detail = page.locator('#detail-content');
    await expect(detail.locator('h1')).toHaveText(payload);
    await expect(detail.locator('.detail-section').nth(0).locator('p')).toHaveText(payload);
    await expect(detail.locator('ol li')).toHaveText([payload, payload]);
    await expect(detail.locator('.detail-section').nth(2).locator('p')).toHaveText(payload);
    await expect(detail.locator('img, script')).toHaveCount(0);

    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  }

  for (const [name, payload] of Object.entries(PAYLOADS)) {
    test(`${name} בכל השדות, דרך הטופס: הטקסט מוצג כמו שהוא ולא מורץ`, async ({ page }) => {
      const id = await h.createCase(page, {
        title: payload, preconditions: payload, steps: [payload, payload], expected: payload,
      });
      await expectSafeAndLiteral(page, id, payload);
    });

    test(`${name} בכל השדות, דרך ייבוא JSON: הטקסט מוצג כמו שהוא ולא מורץ`, async ({ page }) => {
      const file = {
        schemaVersion: 1, nextId: 2,
        cases: [fileCase({ id: 'TC-001', title: payload, preconditions: payload, steps: [payload, payload], expected: payload })],
      };
      await h.importFile(page, jsonBuffer(file));
      await h.dialogClick(page, 'החלף הכול');
      await expect(h.rows(page)).toHaveCount(1);
      await expectSafeAndLiteral(page, 'TC-001', payload);
    });
  }
});

/* =========================================================
   חלון אישור לפני דריסת נתונים פגומים (SPEC 5; באג 2 ב-CLAUDE.md)
   כששמירת העותק נכשלה, השמירה הראשונה מבקשת confirm לפני
   שהיא דורסת את המפתח הראשי. alert מאושר, confirm לפי הבדיקה.
   ========================================================= */
test.describe('אישור לפני דריסת נתונים פגומים', () => {
  const BROKEN_JSON = '{"schemaVersion":1,"nextId":2,"cases":[{"id":"TC-001"';

  /** פותח את האתר עם JSON שבור, כששמירת העותק נכשלת. */
  async function openBrokenWithFailedBackup(page, confirmAnswer) {
    const dialogs = [];
    page.on('dialog', async (d) => {
      dialogs.push({ type: d.type(), message: d.message() });
      if (d.type() === 'confirm' && !confirmAnswer) await d.dismiss();
      else await d.accept();
    });
    await page.addInitScript((raw) => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (String(key).includes('.corrupt.')) {
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        }
        return original.call(this, key, value);
      };
      localStorage.setItem('testCaseManager', raw);
    }, BROKEN_JSON);
    await page.goto(h.APP_URL);
    await expect(page.locator('#list-view')).toBeVisible();
    return dialogs;
  }

  async function fillAndSave(page, title) {
    await page.getByRole('button', { name: '+ תרחיש חדש' }).click();
    await page.locator('#f-title').fill(title);
    await page.locator('.step-input').first().fill('צעד');
    await page.locator('#f-expected').fill('תוצאה');
    await h.saveForm(page);
  }

  test('סירוב לחלון האישור מבטל את השמירה, והנתונים הפגומים נשארים במפתח הראשי', async ({ page }) => {
    const dialogs = await openBrokenWithFailedBackup(page, false);
    expect(dialogs.map((d) => d.type)).toEqual(['alert']);

    await fillAndSave(page, 'לא אמור להישמר');
    await expect.poll(() => dialogs.filter((d) => d.type === 'confirm').length).toBe(1);
    const confirmMsg = dialogs.find((d) => d.type === 'confirm').message;
    expect(confirmMsg).toContain('testCaseManager');

    await expect(page.locator('#form-view')).toBeVisible();
    expect(await storedRaw(page)).toBe(BROKEN_JSON);

    // ניסיון נוסף מבקש שוב אישור, כי הדריסה לא אושרה
    await h.saveForm(page);
    await expect.poll(() => dialogs.filter((d) => d.type === 'confirm').length).toBe(2);
    expect(await storedRaw(page)).toBe(BROKEN_JSON);
    await expect(page.locator('#form-view')).toBeVisible();
  });

  test('אישור החלון שומר את התרחיש, והשמירה הבאה לא מבקשת אישור שוב', async ({ page }) => {
    const dialogs = await openBrokenWithFailedBackup(page, true);

    await fillAndSave(page, 'נשמר אחרי אישור');
    await expect(page.locator('#detail-view')).toBeVisible();
    await expect(page.locator('#detail-content .case-id')).toHaveText('TC-001');
    expect(dialogs.filter((d) => d.type === 'confirm')).toHaveLength(1);

    const stored = JSON.parse(await storedRaw(page));
    expect(stored.schemaVersion).toBe(1);
    expect(stored.cases.map((c) => c.title)).toEqual(['נשמר אחרי אישור']);

    await fillAndSave(page, 'שני');
    await expect(page.locator('#detail-content .case-id')).toHaveText('TC-002');
    expect(dialogs.filter((d) => d.type === 'confirm')).toHaveLength(1);
  });
});
