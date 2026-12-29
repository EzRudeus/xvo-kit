export interface Branch { label: string; children: Branch[] }
export function inspectSql(source: string): {
  title: string; tree: Branch[]; columns: string[]; rows: string[][];
}[];
