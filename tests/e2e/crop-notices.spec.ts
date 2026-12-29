import {test, expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test.use({serviceWorkers:'block'});

for(const width of [320,768,1440]){
 test('crop edges, ratio and PNG export at '+width,async({page},info)=>{
   await page.setViewportSize({width,height:900});
   await page.goto('/tools/image-crop/');
   await page.getByRole('button',{name:'Load Sample Image'}).click();
   const box=page.locator('.crop-image');
   await box.scrollIntoViewIfNeeded();
   const start=(await box.boundingBox())!;
   const x=start.x+start.width, y=start.y+start.height/2;
   await page.mouse.move(x,y);
   await page.mouse.down();
   await page.mouse.move(x-start.width*.35,y,{steps:6});
   await page.mouse.up();
   const cropWidth=page.getByLabel('Crop width',{exact:true});
   const w=Number(await cropWidth.inputValue());
   expect(w).toBeGreaterThan(305);
   expect(w).toBeLessThan(320);
   await page.getByRole('button',{name:'Crop top left',exact:true}).press('ArrowDown');
   await expect(page.getByLabel('Crop Y',{exact:true})).toHaveValue('1');
   await expect(page.getByRole('button',{name:'Download ('+w+'×319)'})).toBeVisible();
   await page.screenshot({path:info.outputPath('crop.png')});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
   const download=page.waitForEvent('download');
   await page.getByRole('button',{name:'Download ('+w+'×319)'}).click();
   const png=await readFile(await (await download).path());
   expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([w,319]);
   await page.getByRole('button',{name:'1:1',exact:true}).click();
   await page.locator('[data-edge=se]').press('Shift+ArrowLeft');
   expect(await cropWidth.inputValue()).toBe(await page.getByLabel('Crop height',{exact:true}).inputValue());
   await page.getByText('Reset crop',{exact:true}).click();
   await expect(cropWidth).toHaveValue('480');
 });
}
test('history notifications reflect persisted changes',async({page})=>{
 await page.goto('/settings/');
 const toggle=page.getByRole('switch',{name:/Remember names/});
 await toggle.check();
 const notices=page.locator('.xvo-notices');
 await expect(notices).toContainText('File history enabled');
 await page.getByText('Clear recent files',{exact:true}).click();
 await expect(notices).toContainText('File history cleared');
 await toggle.uncheck();
 await expect(notices).toContainText('File history disabled and cleared');
 await notices.getByRole('button').last().click();
 await expect(notices).not.toContainText('File history disabled');
 await page.reload();
 await expect(toggle).not.toBeChecked();
});

for(const slug of ['circle-crop','image-transform','batch-crop']){
 test(slug+' supports adjustable crops', async ({page})=>{
   await page.goto('/tools/'+slug+'/');
   await page.getByRole('button',{name:'Load Sample Image'}).click();
   if(slug==='batch-crop')await page.getByLabel('Batch crop preset').selectOption('manual');
   const crop=page.locator('.crop-actions span').first();
   await expect(crop).toBeVisible();
   const before=await crop.innerText();
   await page.locator('[data-edge=se]').press('Shift+ArrowLeft');
   await expect(crop).not.toHaveText(before);
   if(slug==='circle-crop'){
     expect(await page.getByLabel('Crop width').inputValue()).toBe(await page.getByLabel('Crop height').inputValue());
   }
 });
}
