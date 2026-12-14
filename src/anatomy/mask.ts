// Mode révision : le nom d'un élément est caché ; on le retire aussi des textes de sa fiche pour pouvoir se tester.

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");

/** Variantes du nom : tel quel, et avec le premier mot au singulier ou au pluriel (« Lattes » / « latte »). */
function variants(name: string): string[] {
  const [first = '', ...rest] = name.split(' ');
  const other = first.endsWith('s') ? first.slice(0, -1) : `${first}s`;
  return [name, [other, ...rest].join(' ')].sort((a, b) => b.length - a.length);
}

/** Remplace chaque occurrence du nom (mot entier, sans tenir compte de la casse) par « … ». */
export function maskName(text: string, name: string): string {
  const alt = variants(name).map(escape).join('|');
  return text.replace(new RegExp(`(?<!\\p{L})(?:${alt})(?!\\p{L})`, 'giu'), '…');
}
