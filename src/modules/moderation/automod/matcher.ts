import type { GuildAutomodSettings } from '../../../db/client.ts';
import starterEnglishTerms from '../presets/starter-en.json' with { type: 'json' };

export const STARTER_ENGLISH_TERM_COUNT = starterEnglishTerms.length;

export function normalizeAutomodTerm(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function termPattern(term: string): RegExp | null {
  const normalizedTerm = normalizeAutomodTerm(term);
  if (!normalizedTerm) return null;

  const pattern = normalizedTerm.split(' ').map(escapeRegex).join('[^\\p{L}\\p{N}]+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${pattern}(?=$|[^\\p{L}\\p{N}])`, 'iu');
}

const starterEnglishMatchers = starterEnglishTerms.map((term) => ({
  term,
  matcher: termPattern(term),
}));

export function findAutomodMatch(content: string, settings: GuildAutomodSettings): string | null {
  const normalizedContent = content.normalize('NFKC');
  const ignoredTerms = new Set(settings.allowedTerms.map(normalizeAutomodTerm));
  const presetMatch =
    settings.preset === 'starter-en'
      ? starterEnglishMatchers.find(
          ({ term, matcher }) =>
            matcher && !ignoredTerms.has(normalizeAutomodTerm(term)) && matcher.test(normalizedContent),
        )?.term
      : undefined;
  if (presetMatch) return presetMatch;

  return (
    settings.blockedTerms.find((term) => {
      const matcher = termPattern(term);
      return matcher !== null && !ignoredTerms.has(normalizeAutomodTerm(term)) && matcher.test(normalizedContent);
    }) ?? null
  );
}
