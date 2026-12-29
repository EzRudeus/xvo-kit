import { useEffect, useState } from 'react';
import { CircleCheck, CircleAlert, X } from 'lucide-react';
import './notices.css';
type Notice = { message: string; error: boolean; id: number };
function Toast({ item, remove }: { item: Notice; remove: () => void }) {
  const [paused, pause] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(remove, item.error ? 7500 : 4000);
    return () => clearTimeout(timer);
  }, [item, paused]);
  const Icon = item.error ? CircleAlert : CircleCheck;
  return (
    <div
      className="xvo-notice"
      data-error={item.error}
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={() => pause(false)}
    >
      <Icon aria-hidden size={18} />
      <span role={item.error ? 'alert' : 'status'}>{item.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={remove}>
        <X size={15} />
      </button>
    </div>
  );
}
export function Notices() {
  const [items, set] = useState<Notice[]>([]);
  useEffect(() => {
    let id = 0;
    function receive(event: Event) {
      const item = { ...(event as CustomEvent<Notice>).detail, id: ++id };
      set((previous) => [...previous.filter((n) => n.message !== item.message).slice(-2), item]);
    }
    window.addEventListener('xvo-notice', receive);
    return () => window.removeEventListener('xvo-notice', receive);
  }, []);
  return (
    <div className="xvo-notices">
      {items.map((item) => (
        <Toast key={item.id} item={item} remove={() => set((old) => old.filter((n) => n.id !== item.id))} />
      ))}
    </div>
  );
}
