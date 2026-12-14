import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { computeMonthlyAnalytics } from '../shared/monthlyReport/aggregator.ts';
import { buildMonthWindowFromKey } from '../shared/monthlyReport/dateWindow.ts';
import { renderMonthlyAnalyticsPdfHtml } from '../shared/monthlyReport/pdfTemplate.ts';
import { renderMonthlyReportPdfKitBuffer } from '../shared/monthlyReport/pdfKitRenderer.ts';
import { renderMonthlyReportPdfBuffer, verifyRenderedPdfLayout } from '../report-worker/pdfRenderer.ts';
import { DEFAULT_DATA } from '../src/db.ts';
import type { AppData } from '../src/types.ts';

async function main() {
  console.log('Running Monthly PDF Overflow, Containment & Font Stress Tests...');
  const win = buildMonthWindowFromKey('2026-11');

  const stressLongText =
    'Ultra-High-Protein-Hypertrophy-Special-Mess-Paneer-Tikka-Masala-With-Extra-Roasted-Peppers-And-Long-Unbroken-Word-Identifier-1234567890';

  const realisticData: AppData = {
    ...DEFAULT_DATA,
    profile: {
      age: 21,
      height: 176,
      gender: 'male',
      activityLevel: 'active',
      goalWeight: 72,
      weightHistory: [
        { date: '2026-11-01', weight: 75.2 },
        { date: '2026-11-15', weight: 74.6 },
        { date: '2026-11-29', weight: 73.9 },
      ],
      currentCalorieTarget: 2300,
      dailyProteinTarget: 140,
    },
    workoutPlans: [
      { day: 'Mon', type: 'PUSH', exercises: [] },
      { day: 'Tue', type: 'PULL', exercises: [] },
      { day: 'Thu', type: 'LEGS', exercises: [] },
      { day: 'Sat', type: 'CORE', exercises: [] },
      { day: 'Sun', type: 'REST', exercises: [] },
    ],
    workoutLogs: [
      {
        id: 'wl1',
        date: '2026-11-02',
        day: 'Mon',
        type: 'PUSH',
        startTime: 1000,
        endTime: 1000 + 62 * 60_000,
        exercises: [
          {
            name: 'Incline Barbell Bench Press',
            sets: [
              { reps: 8, weight: 65, completed: true },
              { reps: 8, weight: 70, completed: true },
            ],
          },
          {
            name: stressLongText,
            sets: [{ reps: 10, weight: 40, completed: true }],
          },
        ],
      },
      {
        id: 'wl2',
        date: '2026-11-18',
        day: 'Mon',
        type: 'PUSH',
        exercises: [
          {
            name: 'Incline Barbell Bench Press',
            sets: [{ reps: 8, weight: 75, completed: true }],
          },
        ],
      },
    ],
    nutritionLogs: Array.from({ length: 18 }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      const skipped = i < 6;
      return {
        id: `nl_${day}`,
        date: `2026-11-${day}`,
        isSaved: true,
        dailyTotal: 2180 + (i % 5) * 90,
        mealsEaten: [
          skipped
            ? { slot: 'breakfast', isSkipped: true, items: [] }
            : {
                slot: 'breakfast',
                items: [{ id: `b_${day}`, name: 'Masala Oats & Eggs', calories: 480, protein: 28, carbs: 55, fats: 14, portion: 1, isExtra: false }],
              },
          {
            slot: 'lunch',
            items: [
              { id: `l_${day}`, name: i === 0 ? stressLongText : 'Dal Tadka & Chicken Breast', calories: 780, protein: 52, carbs: 74, fats: 22, portion: 1, isExtra: false },
            ],
          },
          {
            slot: 'dinner',
            items: [{ id: `d_${day}`, name: 'Roti, Paneer & Curd', calories: 740, protein: 36, carbs: 78, fats: 24, portion: 1, isExtra: false }],
          },
          ...(skipped
            ? [{
                slot: 'nightCanteen' as const,
                items: [{ id: `nc_${day}`, name: 'Double Egg Roll', calories: 510, protein: 20, carbs: 46, fats: 22, portion: 1, isExtra: true }],
              }]
            : []),
        ],
      };
    }),
    tasks: [
      { id: 't1', text: 'Complete OS Lab Assignment', completed: true, date: '2026-11-04', dueDate: '2026-11-05', completedAt: '2026-11-04T12:00:00Z', linkedBlockId: 'cs301' },
      { id: 't2', text: stressLongText, completed: false, date: '2026-11-14', dueDate: '2026-11-20' },
      { id: 't3', text: 'Pay Hostel Electricity Bill', completed: true, date: '2026-11-09', startTime: '17:00', completedAt: '2026-11-09T17:20:00Z' },
    ],
    laundryBatches: [
      {
        id: 'lb1',
        submitDate: '2026-11-03',
        returnDate: '2026-11-05',
        items: [{ category: 'Shirts', count: 6 }, { category: 'Shorts', count: 4 }],
        totalClothes: 10,
        status: 'received',
        createdAt: '2026-11-03T09:00:00Z',
      },
      {
        id: 'lb2',
        submitDate: '2026-11-27',
        items: [{ category: 'T-Shirts', count: 5 }],
        totalClothes: 5,
        status: 'submitted',
        createdAt: '2026-11-27T09:00:00Z',
      },
    ],
  };

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const cases = [
      { label: 'Empty Month', name: 'Fresh User', data: DEFAULT_DATA },
      { label: 'Realistic + Adversarial Long Strings', name: 'Avineesh', data: realisticData },
    ];

    for (const c of cases) {
      const summary = computeMonthlyAnalytics(
        {
          uid: `test_${c.name.toLowerCase().replace(/\s+/g, '_')}`,
          email: 'avineeshgujjeti2006@gmail.com',
          displayName: c.name,
          timezone: 'Asia/Kolkata',
        },
        c.data,
        win
      );

      const { pdfBuffer, layoutCheck } = await renderMonthlyReportPdfBuffer(summary, browser);
      assert.equal(layoutCheck.passed, true, `Layout check failed for ${c.label}: ${layoutCheck.overflowIssues.join('; ')}`);
      assert.ok(pdfBuffer.length > 10_000, `PDF buffer unexpectedly small for ${c.label}`);
      assert.equal(pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-', 'Output is not valid PDF header');
      console.log(`  Passed [${c.label}]: ${summary.recipient.attachmentFilename} (${pdfBuffer.length} bytes, zero overflow)`);

      const pdfKitRes = await renderMonthlyReportPdfKitBuffer(summary);
      assert.equal(pdfKitRes.overflowChecksPassed, true, `PDFKit overflow check failed for ${c.label}`);
      assert.equal(pdfKitRes.pageCount, 5, `Expected 5-page structured PDFKit dossier for ${c.label}, got ${pdfKitRes.pageCount}`);
      assert.ok(pdfKitRes.pdfBuffer.length > 5_000, `PDFKit buffer unexpectedly small for ${c.label}`);
      assert.equal(pdfKitRes.pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-', 'PDFKit output is not valid PDF header');
      console.log(`  Passed PDFKit [${c.label}]: ${summary.recipient.attachmentFilename} (${pdfKitRes.pdfBuffer.length} bytes, ${pdfKitRes.pageCount} pages)`);

      if (c.name === 'Avineesh' && process.env.SAVE_SAMPLE_PDF_DIR) {
        fs.mkdirSync(process.env.SAVE_SAMPLE_PDF_DIR, { recursive: true });
        fs.writeFileSync(
          path.join(process.env.SAVE_SAMPLE_PDF_DIR, summary.recipient.attachmentFilename),
          pdfBuffer
        );
        fs.writeFileSync(
          path.join(process.env.SAVE_SAMPLE_PDF_DIR, 'pdfkit_sample.pdf'),
          pdfKitRes.pdfBuffer
        );
        // Capture preview PNG of all 5 pages + verify font loaded
        const ctx = await browser.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        await page.setContent(renderMonthlyAnalyticsPdfHtml(summary), { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const check = await verifyRenderedPdfLayout(page);
        assert.equal(check.passed, true);
        const sectionScrolls = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.page-section')).map((el) =>
            Math.max(0, Math.round((el as HTMLElement).getBoundingClientRect().top + window.scrollY - 24))
          )
        );
        for (let pIdx = 0; pIdx < sectionScrolls.length; pIdx++) {
          await page.evaluate((topY) => window.scrollTo(0, topY), sectionScrolls[pIdx]);
          await page.screenshot({
            path: path.join(process.env.SAVE_SAMPLE_PDF_DIR, `pdf_page${pIdx + 1}_preview.png`),
            fullPage: false,
          });
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log('\nALL MONTHLY PDF OVERFLOW & CONTAINMENT TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
