import { usePreferences } from '../state/preferences';
import controls from './controls.json';

const dictionaries: Partial<Record<string, Record<string, string>>> = controls;
export function ControlLabel({ name }: { name: string }) {
  const { locale } = usePreferences();
  const dictionary = dictionaries[locale];
  return <>{dictionary && Object.hasOwn(dictionary, name) ? dictionary[name] : name}</>;
}
