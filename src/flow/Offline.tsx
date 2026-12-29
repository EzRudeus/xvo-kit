import { useEffect, useState } from 'react';

export default function Offline() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let active = true;
    navigator.serviceWorker.ready.then(async registration => {
      if (!active || !registration.active) return;
      const channel = new MessageChannel();
      channel.port1.onmessage = event => {
        if (event.data < 0 || event.data === 100) {
          channel.port1.close();
          if (active) setFailed(event.data < 0);
        }
      };
      registration.active.postMessage('save-library', [channel.port2]);
    });
    return () => { active = false; };
  }, []);
  return failed ? <p role="status">Offline storage is incomplete. Check available space and reload.</p> : null;
}
