import { convert } from './process';
self.onmessage = async ({ data }) => {
  try {
    const file = await convert(data.file, data.recipe, undefined, stage => self.postMessage({ stage }));
    self.postMessage({ file });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
