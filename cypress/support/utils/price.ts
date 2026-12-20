// Nedělitelnou mezeru (a další bílé znaky) sjednotí na jednu obyčejnou mezeru.
export const normalizeSpaces = (text: string): string => text.replace(/\s+/g, ' ').trim();

// Z textu ceny na stránce udělá číslo: '23,14 Kč' -> 23.14, '€1.19' -> 1.19. Vzorec ceny shopu to není.
export const parseDisplayedPrice = (text: string): number => {
  const digits = normalizeSpaces(text).replace(/[^\d,.]/g, '');
  const normalized = digits.includes(',') ? digits.replace(/\./g, '').replace(',', '.') : digits;
  const value = Number.parseFloat(normalized);
  if (Number.isNaN(value)) {
    throw new Error(`Text "${text}" neobsahuje cenu.`);
  }
  return value;
};
