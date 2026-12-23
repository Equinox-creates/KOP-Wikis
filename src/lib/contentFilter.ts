export type FeedbackCategory = 'FeedBack' | 'Error' | 'Suggestion' | 'Other';

export const ALLOWED_FEEDBACK_CATEGORIES: readonly FeedbackCategory[] = [
  'FeedBack',
  'Error',
  'Suggestion',
  'Other',
];

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  code?: 'empty' | 'too_short' | 'slang' | 'spam';
}

// Keep words focused on genuine profanity, slurs, abusive slang, and severe insults
// using whole-word checks to avoid false positives on normal documentation text.
const BLOCKED_WORDS: readonly string[] = [
  'fuck',
  'fucker',
  'fucking',
  'fucked',
  'shit',
  'shitty',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'bastard',
  'dick',
  'dickhead',
  'pussy',
  'cunt',
  'motherfucker',
  'mf',
  'stfu',
  'gtfo',
  'wtf',
  'dumbass',
  'jackass',
  'idiot',
  'moron',
  'retard',
  'retarded',
  'slut',
  'whore',
  'nigger',
  'nigga',
  'faggot',
  'chutiya',
  'madarchod',
  'behenchod',
  'bhenchod',
  'bhosdike',
  'lund',
  'randi',
  'kutta',
  'harami',
  'bc',
  'mc',
  'porn',
  'nsfw',
  'sexting',
  'hentai',
];

const OBFUSCATED_PATTERNS: readonly RegExp[] = [
  /\bf[\W_*]*u[\W_*]*c[\W_*]*k\b/i,
  /\bs[\W_*]*h[\W_*]*i[\W_*]*t\b/i,
  /\bb[\W_*]*i[\W_*]*t[\W_*]*c[\W_*]*h\b/i,
  /\ba[\W_*]*s[\W_*]*s[\W_*]*h[\W_*]*o[\W_*]*l[\W_*]*e\b/i,
  /\bc[\W_*]*u[\W_*]*n[\W_*]*t\b/i,
  /\bd[\W_*]*i[\W_*]*c[\W_*]*k\b/i,
];

const SPAM_PHRASE_PATTERNS: readonly RegExp[] = [
  /\bfree\s+(nitro|robux|vbucks|money|crypto|gift\s*card|followers)\b/i,
  /\b(crypto|btc|bitcoin|nft)\s+(giveaway|airdrop|doubler|investment)\b/i,
  /\b(earn|make)\s+\$?\d+\s*(k|per|a\s+day|fast|daily)\b/i,
  /\b(claim|win)\s+(your\s+)?(free\s+)?(prize|reward|bonus|gift)\b/i,
  /\bguaranteed\s+(profit|returns|income)\b/i,
  /\bdm\s+me\s+(for|to\s+buy|promo|collab)\b/i,
  /\bclick\s+here\s+(now|fast|to\s+claim)\b/i,
  /\bbuy\s+(cheap\s+)?(followers|likes|views|subscribers)\b/i,
  /\bwhatsapp\s*\+?\d{8,}/i,
  /(discord\.gg\/|discordapp\.com\/invite\/)/i,
  /(bit\.ly\/|tinyurl\.com\/|t\.me\/)/i,
];

function normalizeLeet(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

function collapseRepeats(input: string): string {
  return input.replace(/(.)\1{2,}/g, '$1$1');
}

export function checkMessageContent(rawMessage: string): ModerationResult {
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    return {
      allowed: false,
      code: 'empty',
      reason: 'Please write a message before submitting.',
    };
  }

  // Strip Markdown link syntax URLs before checking character noise so normal URLs aren't penalized
  const textWithoutUrls = trimmed
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, '$1')
    .replace(/https?:\/\/\S+/gi, ' ');

  const alphaNum = textWithoutUrls.replace(/[^a-zA-Z0-9]/g, '');
  if (alphaNum.length < 3) {
    return {
      allowed: false,
      code: 'too_short',
      reason: 'Please write at least a few meaningful characters.',
    };
  }

  // 1. Check spam phrases (including original text with URLs!)
  for (const pattern of SPAM_PHRASE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        code: 'spam',
        reason: 'Message blocked: looks like promotional spam or an invite link.',
      };
    }
  }

  // 2. Too many links in a single submission
  const urlMatches = trimmed.match(/https?:\/\/[^\s)]+/gi) ?? [];
  if (urlMatches.length > 3) {
    return {
      allowed: false,
      code: 'spam',
      reason: 'Message blocked: too many links (maximum 3 allowed).',
    };
  }

  // 3. Check profanity / abusive slang (including common obfuscations)
  for (const pattern of OBFUSCATED_PATTERNS) {
    if (pattern.test(textWithoutUrls)) {
      return {
        allowed: false,
        code: 'slang',
        reason: 'Message blocked: please remove profanity or abusive language.',
      };
    }
  }

  const normalized = collapseRepeats(normalizeLeet(textWithoutUrls));
  const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  for (const token of tokens) {
    if (BLOCKED_WORDS.includes(token)) {
      return {
        allowed: false,
        code: 'slang',
        reason: 'Message blocked: please remove profanity or inappropriate slang.',
      };
    }
  }

  // 4. Excessive repeated characters (e.g. "aaaaaaaa", "!!!!!!!!")
  if (/(.)\1{6,}/.test(textWithoutUrls)) {
    return {
      allowed: false,
      code: 'spam',
      reason: 'Message blocked: excessive repeated characters detected.',
    };
  }

  // 5. Repeated identical words (e.g. "spam spam spam spam spam")
  const rawWords = textWithoutUrls
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ''))
    .filter((w) => w.length >= 2);
  if (rawWords.length >= 5) {
    const counts = new Map<string, number>();
    let maxRepeat = 0;
    for (const word of rawWords) {
      const next = (counts.get(word) ?? 0) + 1;
      counts.set(word, next);
      if (next > maxRepeat) maxRepeat = next;
    }
    if (maxRepeat >= 4 && maxRepeat / rawWords.length >= 0.5) {
      return {
        allowed: false,
        code: 'spam',
        reason: 'Message blocked: too many repeated words detected.',
      };
    }
  }

  // 6. Excessive ALL CAPS shouting on longer messages
  const letters = textWithoutUrls.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 24) {
    const upper = letters.replace(/[^A-Z]/g, '').length;
    if (upper / letters.length > 0.8) {
      return {
        allowed: false,
        code: 'spam',
        reason: 'Message blocked: please avoid writing the entire message in all caps.',
      };
    }
  }

  // 7. Obvious keyboard mash (very long consonant-only sequences)
  if (/[bcdfghjklmnpqrstvwxyz]{9,}/i.test(textWithoutUrls)) {
    return {
      allowed: false,
      code: 'spam',
      reason: 'Message blocked: unreadable text or keyboard mashing detected.',
    };
  }

  return { allowed: true };
}
