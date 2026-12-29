import { expect, test } from '@playwright/test';

for (const width of [320, 1440]) {
  test('Local audio playback and privacy navigation at ' + width, async ({ page }) => {
    test.setTimeout(100_000);
    page.setDefaultTimeout(15000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 880 });
    await page.goto('/');
    const privacy = page.locator('.privacy-feature');
    await expect(privacy.locator('.privacy-links > [data-tool]')).toHaveCount(8);
    await privacy.getByRole('button', { name: /Text Redactor/ }).click();
    await expect(page).toHaveURL(/\/tools\/text-redactor\/$/);
    await page.goto('/media/');
    const search = page.locator('.category-filter');
    await search.getByRole('searchbox').fill('audio');
    expect(await search.evaluate(el => el.querySelector('input')!.getBoundingClientRect().left -
      el.querySelector('svg')!.getBoundingClientRect().right)).toBeGreaterThan(0);

    for (const slug of ['audio-inspector', 'audio-spectrogram']) {
      await page.goto('/tools/' + slug + '/');
      await page.getByRole('button', { name: 'Load Sample Audio', exact: true }).click();
      const panel = page.locator('.audio-monitor');
      const player = panel.locator('audio');
      await expect(player).toBeVisible();
      const pixels = () => panel.locator('canvas').evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
          .reduce((sum, component) => sum + component, 0));
      const initial = await pixels();
      await player.evaluate(async (audio: HTMLAudioElement) => {
        audio.muted = true;
        await audio.play();
      });
      await expect.poll(() => player.evaluate((audio: HTMLAudioElement) => audio.currentTime),
        { timeout: 15000 }).toBeGreaterThan(0.2);
      if (slug === 'audio-spectrogram') {
        await expect.poll(pixels).not.toBe(initial);
      } else {
        const download = page.waitForEvent('download');
        await panel.getByRole('button', { name: /Waveform PNG/ }).click();
        expect((await download).suggestedFilename()).toBe('waveform.png');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.goto('/tools/browser-info/');
    await page.getByRole('button', { name: 'Refresh Metrics' }).click();
    await page.goto('/tools/font-pairing/');
    await page.getByRole('button', { name: /^editorial$/i }).click();
    await page.goto('/tools/voice-recorder/');
    await page.getByRole('button', { name: 'Load Sample Recording' }).click();
    await expect(page.locator('main audio').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
