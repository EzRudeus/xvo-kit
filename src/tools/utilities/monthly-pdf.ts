import { PDFDocument, PageSizes, StandardFonts, rgb, type PDFPage } from 'pdf-lib';

type Row = { date: string; title: string; category: string; amount: number; task: boolean; done: boolean };
type Report = {
  sample?: boolean;
  heading?: string;
  period: string;
  currency: string;
  budget: number;
  spent: number;
  rows: Row[];
  draft: boolean;
};

export async function monthlyPdf({
  heading = 'Monthly expenses',
  sample = false,
  period,
  currency,
  budget,
  spent,
  rows,
  draft,
}: Report) {
  const doc = await PDFDocument.create();
  doc.setTitle((sample ? 'Sample — ' : '') + heading + ' — ' + period);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [width, height] = PageSizes.A4;
  const margin = 40,
    right = width - margin;
  const ink = rgb(0.055, 0.055, 0.055),
    green = rgb(0.08, 0.08, 0.08),
    muted = rgb(0.31, 0.39, 0.37);
  const pale = rgb(0.956, 0.956, 0.956),
    rule = rgb(0.83, 0.88, 0.86);
  const money = (n: number) =>
    currency +
    ' ' +
    (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let page: PDFPage,
    y = 0;
  const line = (top: number) =>
    page.drawLine({
      start: { x: margin, y: height - top },
      end: { x: right, y: height - top },
      thickness: 0.7,
      color: rule,
    });
  const block = (top: number, h: number, color = ink) =>
    page.drawRectangle({ x: margin, y: height - top - h, width: right - margin, height: h, color });
  function text(
    s: string,
    x: number,
    top: number,
    size = 10,
    strong = false,
    color = ink,
    end = false,
    max = width,
  ) {
    const font = strong ? bold : regular;
    size = Math.min(size, (size * max) / Math.max(1, font.widthOfTextAtSize(s, size)));
    page.drawText(s, {
      x: end ? x - font.widthOfTextAtSize(s, size) : x,
      y: height - top,
      size,
      font,
      color,
    });
  }

  // Keep ordinary text selectable. Use browser shaping for scripts outside WinAnsi.
  async function label(raw: string, top: number, strong: boolean) {
    const value = raw.replace(/[\u0000-\u001f\u007f]/g, ' ');
    const font = strong ? bold : regular;
    const size = strong ? 10 : 9;
    const x = 96,
      max = 273;
    try {
      font.encodeText(value);
    } catch {
      const canvas = document.createElement('canvas');
      canvas.width = max * 4;
      canvas.height = 96 * 4;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(4, 4);
      ctx.font = (strong ? 'bold ' : '') + size + 'px sans-serif';
      ctx.fillStyle = strong ? '#123029' : '#50645e';
      let part = '',
        offset = 0;
      for (const ch of value) {
        if (ctx.measureText(part + ch).width > max - 4) {
          ctx.fillText(part, 1, offset + 12);
          offset += 16;
          part = '';
        }
        part += ch;
      }
      ctx.fillText(part, 1, offset + 12);
      const image = await doc.embedPng(canvas.toDataURL());
      page.drawImage(image, { x, y: height - top - 84, width: max, height: 96 });
      return offset + 16;
    }
    let part = '',
      offset = 0;
    for (const ch of value) {
      if (font.widthOfTextAtSize(part + ch, size) > max) {
        text(part, x, top + offset, size, strong, strong ? ink : muted);
        offset += 14;
        part = '';
      }
      part += ch;
    }
    text(part, x, top + offset, size, strong, strong ? ink : muted);
    return offset + 14;
  }
  async function start(first = false) {
    page = doc.addPage(PageSizes.A4);
    text(sample ? 'XVOKIT    /    SAMPLE' : 'XVOKIT    /    MONTHLY FINANCE', margin, 46, 9, true, green);
    text(period + (draft ? '   /   DRAFT' : ''), right, 46, 10, true, ink, true);
    try {
      text(heading.toUpperCase(), margin, 83, 26, true, ink, false, width - 2 * margin);
    } catch {
      const title = document.createElement('canvas');
      title.width = 2100;
      title.height = 144;
      const ctx = title.getContext('2d')!;
      ctx.font = 'bold 96px sans-serif';
      ctx.fillStyle = '#123029';
      ctx.fillText(heading.toUpperCase(), 0, 106, 2060);
      page.drawImage(await doc.embedPng(title.toDataURL()), {
        x: margin,
        y: height - 92,
        width: width - 2 * margin,
        height: 36,
      });
    }
    block(96, 2);
    y = 110;
    if (first) {
      block(y, 60, pale);
      const stats = [
        ['BUDGET', budget],
        ['SPENT', spent],
        [spent > budget ? 'OVER BUDGET' : 'REMAINING', Math.abs(budget - spent)],
      ] as const;
      stats.forEach(([title, n], i) => {
        const x = margin + 12 + i * 171;
        text(title, x, y + 20, 9, true, muted);
        text(money(n), x, y + 42, 14, true, ink, false, 150);
      });
      y += 80;
    }
  }
  function headings(tasks: boolean) {
    block(y, 26);
    const white = rgb(1, 1, 1);
    text('DAY', 50, y + 17, 9, true, white);
    text(tasks ? 'TASK' : 'DESCRIPTION', 96, y + 17, 9, true, white);
    text(tasks ? 'STATUS' : 'AMOUNT', right - 10, y + 17, 9, true, white, true);
    y += 26;
  }
  await start(true);
  for (const tasks of [false, true]) {
    const group = rows.filter((r) => r.task === tasks);
    if (tasks && !group.length) continue;
    if (y > height - 210) await start();
    headings(tasks);
    if (!group.length) {
      text('No expenses recorded.', 50, y + 22, 10, false, muted);
      y += 38;
    }
    for (const row of group) {
      if (y > height - 206) {
        await start();
        headings(tasks);
      }
      text(row.date.slice(8), 50, y + 17);
      text(
        tasks ? (row.done ? 'Done' : 'Open') : money(row.amount),
        right - 10,
        y + 17,
        10,
        true,
        ink,
        true,
        154,
      );
      y += await label(row.title, y + 17, true);
      y += await label(row.category, y + 17, false);
      y += 12;
      line(y);
    }
    block(y, 32, pale);
    text(tasks ? 'Tasks completed' : 'Total spent', 50, y + 20, 11, true);
    text(
      tasks ? group.filter((r) => r.done).length + ' / ' + group.length : money(spent),
      right - 10,
      y + 20,
      11,
      true,
      green,
      true,
      180,
    );
    y += 54;
  }
  doc.getPages().forEach((p, i) => {
    page = p;
    line(height - 52);
    text(currency + (draft ? '   /   Includes unsaved changes' : ''), margin, height - 33, 9, false, muted);
    text('Page ' + (i + 1) + ' of ' + doc.getPageCount(), right, height - 33, 9, false, muted, true);
  });
  return doc.save();
}
