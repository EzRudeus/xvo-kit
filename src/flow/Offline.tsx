import { useState } from 'react';
export default function Offline() {
  const [progress, set] = useState<number>();
  function save() {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return set(-1);
    const channel = new MessageChannel();
    set(0);
    channel.port1.onmessage = (e) => {
      set(e.data);
      if (e.data === 100 || e.data < 0) channel.port1.close();
    };
    sw.postMessage('save-library', [channel.port2]);
  }
  return (
    <section className="space-launch flow-row">
      <button disabled={progress !== undefined && progress >= 0 && progress < 100} onClick={save}>
        Cache tool library
      </button>
      <small role="status">
        {progress === undefined
          ? 'Optional large download for this version. Some tools require online services.'
          : progress === -1
            ? 'Check storage and connection, then reload and retry.'
            : progress + '% cached'}
      </small>
    </section>
  );
}
