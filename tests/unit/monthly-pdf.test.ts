import { PDFDocument, PageSizes } from 'pdf-lib';
import { expect, it } from 'vitest';
import { monthlyPdf } from '../../src/tools/utilities/monthly-pdf';

it('exports empty, draft and multi-page reports on portrait A4', async () => {
  for (const count of [0, 1, 55]) {
    const rows = Array.from({ length: count }, (_, i) => ({
      title: 'Monthly payment '.repeat(6), date: '2026-06-12', category: 'Bills',
      task: i >= 50, done: false, amount: i >= 50 ? 0 : 10000
    }));
    const bytes = await monthlyPdf({
      period: 'June 2026', currency: 'INR', budget: 400000,
      spent: Math.min(50, count) * 10000, rows, draft: count === 1
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount() > 1).toBe(count > 1);
    for (const page of pdf.getPages()) {
      expect([page.getWidth(), page.getHeight()]).toEqual(PageSizes.A4);
    }
  }
});
