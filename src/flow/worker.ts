import { convert } from './process';
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ file: await convert(data.file, data.recipe) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
