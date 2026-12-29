import { useEffect, useState } from 'react';
export default function Offline() {
  const [progress, setProgress] = useState(0);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD || location.protocol === 'chrome-extension:')
      return;
    const channel = new MessageChannel();
    let active = true;
    setProgress(0);
    navigator.serviceWorker.ready
      .then((reg) => {
        if (!active) return;
        channel.port1.onmessage = (e) => setProgress(e.data);
        reg.active?.postMessage('save-library', [channel.port2]);
      })
      .catch(() => setProgress(-1));
    return () => {
      active = false;
      channel.port1.close();
    };
  }, [attempt]);
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD || location.protocol === 'chrome-extension:')
    return null;
  return (
    <div role="status">
      Offline library ·{' '}
      {progress === 100 ? (
        'Ready on this device'
      ) : progress < 0 ? (
        <button className="jk-tactile-sm p-2" onClick={() => retry(attempt + 1)}>
          Incomplete · Retry
        </button>
      ) : progress ? (
        progress + '%'
      ) : (
        'Checking files…'
      )}
    </div>
  );
}
