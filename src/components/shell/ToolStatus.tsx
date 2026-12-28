import { useT } from '../../i18n';
export function ToolStatus({ slug, status }: { slug: string; status?: string | null }) {
  const { t } = useT();
  const notice =
    slug === 'transfer'
      ? 'Send to a paired device or share via your system'
      : slug === 'http-client'
        ? 'Requests go to the URL you choose'
        : undefined;
  return (
    <footer className="kit-status">
      <span role="status">{status || (notice ? 'Ready' : t('toolShell.statusReady'))}</span>
      <span>{notice || t('toolShell.statusFooter')}</span>
    </footer>
  );
}
