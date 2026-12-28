export const POSITIVE_TAGS = [
  'on_time',
  'clean_work',
  'polite',
  'explained',
  'fair_material',
] as const;
export const NEGATIVE_TAGS = [
  'late',
  'rude',
  'poor_work',
  'messy',
  'overcharged',
] as const;

/** 1-2 stars asks what went wrong; 3-5 asks what went well. */
export const needsProblem = (stars: number) => stars >= 1 && stars <= 2;

export const tagsFor = (stars: number): readonly string[] =>
  needsProblem(stars) ? NEGATIVE_TAGS : POSITIVE_TAGS;

export const ratingWordKey = (stars: number) =>
  ['', 'poor', 'fair', 'okay', 'good', 'great'][stars] ?? '';

/** Toggles a tag; keeps only tags valid for the star level. */
export function toggleTag(tags: string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter(x => x !== tag) : [...tags, tag];
}

export const pruneTags = (tags: string[], stars: number) =>
  tags.filter(t => tagsFor(stars).includes(t));

export const canSubmitRating = (stars: number) => stars >= 1 && stars <= 5;
