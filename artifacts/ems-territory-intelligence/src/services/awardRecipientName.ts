export function normalizeAwardRecipientName(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\bdept\b/g, 'department')
    .replace(/\b(?:twp|twnshp|townshp)\b/g, 'township')
    .replace(/\bv\s*f\s*d\b/g, 'volunteer fire department')
    .replace(/\bfire\s+dist\b/g, 'fire district')
    .replace(/\bfire\s+co\b/g, 'fire company')
    .replace(/\bfire\s+pro(?:t|tection)?\s+dist(?:rict)?\b/g, 'fire protection district')
    .replace(/\s+(?:incorporated|inc)(?=\s*$)/, '')
    .replace(/\bvol\b/g, 'volunteer')
    .replace(/\s+/g, ' ')
    .trim();
}
