import type { SpreadsheetSheet } from '../../engines/spreadsheet-pdf';

function landscape(sky: string, far: string, near: string, index: number) {
  const art = document.createElement('canvas');
  art.width = 320;
  art.height = 200;
  const ctx = art.getContext('2d')!;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 320, 200);
  ctx.fillStyle = '#ffecac';
  ctx.beginPath();
  ctx.arc(70 + index * 34, 60, 30, 0, 2 * Math.PI);
  ctx.fill();
  for (const [i, shade] of [far, near].entries()) {
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, 200);
    for (let x = 0; x <= 320; x++)
      ctx.lineTo(x, 110 + i * 43 + 32 * Math.sin(x / 55 + i * 2 + index) + 12 * Math.cos(x / 32));
    ctx.lineTo(320, 200);
    ctx.fill();
  }
  return art;
}

export function sample(): SpreadsheetSheet[] {
  const titles = [
    'Alpine dawn',
    'Peach valley',
    'Island dusk',
    'Forest mist',
    'Desert light',
    'Indigo hills',
  ];
  const palettes = [
    ['#b1d8ef', '#6195bb', '#264c68'],
    ['#ffbe94', '#d97356', '#803348'],
    ['#c4b4e7', '#8e80bf', '#413e70'],
    ['#b4e5cd', '#519780', '#204d45'],
    ['#f4d498', '#d99e4c', '#954d31'],
    ['#839edc', '#535aab', '#252850'],
  ];
  return [
    {
      name: 'Landscape prints',
      rowHeight: 56,
      widths: [86, 175, 95, 75, 100],
      rows: [
        ['Preview', 'Artwork', 'Size', 'Qty', 'Price'].map((text) => ({
          text,
          fill: '#18463e',
          color: '#ffffff',
          bold: true,
        })),
        ...titles.map((text, i) => [
          { text: '', illustration: landscape(palettes[i][0], palettes[i][1], palettes[i][2], i) },
          { text, bold: true },
          { text: i % 2 ? 'A3' : 'A4' },
          { text: String(i + 1) },
          { text: i % 2 ? '$28.00' : '$16.00' },
        ]),
      ],
    },
  ];
}
