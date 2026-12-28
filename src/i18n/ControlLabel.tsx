import { usePreferences } from '../state/preferences';
import controls from './controls.json';

type Label = keyof typeof controls.en;
export function ControlLabel({ name }: { name: Label }) {
  const { locale } = usePreferences();
  const dict: Partial<Record<string, typeof controls.en>> = controls;
  return <>{dict[locale]?.[name] ?? name}</>;
}
