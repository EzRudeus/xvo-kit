export function notify(message: string, error = false) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('xvo-notice', { detail: { message, error } }));
}
