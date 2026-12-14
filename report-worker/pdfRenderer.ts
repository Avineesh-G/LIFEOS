import { chromium, type Browser, type Page } from '@playwright/test';
import { renderMonthlyAnalyticsPdfHtml } from '../shared/monthlyReport/pdfTemplate.ts';
import type { MonthlyAnalyticsSummary } from '../shared/monthlyReport/types.ts';

export interface LayoutCheckResult {
  passed: boolean;
  overflowIssues: string[];
  pageWidthPx: number;
}

export async function verifyRenderedPdfLayout(page: Page): Promise<LayoutCheckResult> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const docWidth = document.documentElement.clientWidth;

    if (document.documentElement.scrollWidth > docWidth + 2) {
      issues.push(
        `Document horizontal overflow detected: scrollWidth=${document.documentElement.scrollWidth} > clientWidth=${docWidth}`
      );
    }

    const containers = document.querySelectorAll('.card, .sub-tile, .rec-card, table');
    containers.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (rect.right > docWidth + 2) {
        issues.push(`Container #${idx} (${el.className || el.tagName}) extends past right edge (${Math.round(rect.right)} > ${docWidth})`);
      }
      if (el.scrollWidth > el.clientWidth + 2) {
        issues.push(`Container #${idx} (${el.className || el.tagName}) has internal overflow (${el.scrollWidth} > ${el.clientWidth})`);
      }
    });

    // Check adjacent multi-column grid tiles on the same row for horizontal collisions
    const grids = document.querySelectorAll('.grid-4, .grid-3, .grid-2');
    grids.forEach((grid, gIdx) => {
      const children = Array.from(grid.children);
      for (let i = 0; i < children.length - 1; i++) {
        const a = children[i].getBoundingClientRect();
        const b = children[i + 1].getBoundingClientRect();
        const sameRow = Math.abs(a.top - b.top) < 10;
        if (sameRow && a.right > b.left + 1) {
          issues.push(`Grid #${gIdx} child ${i} overlaps child ${i + 1}`);
        }
      }
    });

    return {
      passed: issues.length === 0,
      overflowIssues: issues,
      pageWidthPx: docWidth,
    };
  });
}

export async function renderMonthlyReportPdfBuffer(
  summary: MonthlyAnalyticsSummary,
  existingBrowser?: Browser
): Promise<{ pdfBuffer: Buffer; layoutCheck: LayoutCheckResult }> {
  const ownsBrowser = !existingBrowser;
  const browser =
    existingBrowser ||
    (await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }));

  // Isolated browser context per user so zero state can ever carry across users
  const context = await browser.newContext({
    viewport: { width: 794, height: 1123 }, // A4 @ 96 DPI
    deviceScaleFactor: 2,
  });

  try {
    const page = await context.newPage();
    const html = renderMonthlyAnalyticsPdfHtml(summary);
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const layoutCheck = await verifyRenderedPdfLayout(page);
    if (!layoutCheck.passed) {
      throw new Error(
        `PDF layout containment guard failed for ${summary.recipient.uid}: ${layoutCheck.overflowIssues.join('; ')}`
      );
    }

    const rawPdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      margin: {
        top: '13mm',
        right: '12mm',
        bottom: '15mm',
        left: '12mm',
      },
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width:100%;font-family:'Google Sans Flex',sans-serif;font-size:8px;color:#64748B;padding:0 12mm;border-top:1px solid #E2E8F0;padding-top:4px;display:flex;justify-content:space-between;align-items:center;">
          <span>LifeOS Personal Performance Dossier · ${summary.window.monthName} ${summary.window.year}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `,
    });

    return {
      pdfBuffer: Buffer.from(rawPdf),
      layoutCheck,
    };
  } finally {
    await context.close();
    if (ownsBrowser) {
      await browser.close();
    }
  }
}
