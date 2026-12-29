import { expect, test } from 'vitest';
import { defaultLayout, sheetPages, readSpreadsheet } from '../../src/engines/spreadsheet-pdf';
import ExcelJS from 'exceljs';

test('worksheet print metadata controls the visible cells and repeated header', async () => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Budget');
  for(let i=0;i<90;i++) sheet.addRow([i,'Tea',11,13]);
  sheet.getRow(3).hidden=true;
  sheet.getColumn(2).hidden=true;
  sheet.pageSetup.printArea='A1:C80';
  sheet.pageSetup.printTitlesRow='1:1';
  const bytes=await book.xlsx.writeBuffer();
  const loaded=await readSpreadsheet({name:'budget.xlsx',size:bytes.byteLength,arrayBuffer:async()=>bytes} as File);
  const pages=sheetPages(loaded,false,'a4');
  expect(pages.length).toBeGreaterThan(1);
  expect(pages[0].columns).toEqual([0,2]);
  expect(pages[1].indices[0]).toBe(0);
  expect(pages[0].indices).not.toContain(2);
  expect(pages.at(-1)?.indices.at(-1)).toBe(79);
  const full=sheetPages(loaded,false,'a4',{...defaultLayout,hidden:true,printArea:false,scale:'Fit page'});
  expect(full).toHaveLength(1);
  expect(full[0].columns).toEqual([0,1,2,3]);
  expect(full[0].indices).toHaveLength(90);
});
