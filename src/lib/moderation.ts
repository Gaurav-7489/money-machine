/**
 * Community rules shared by the app and the server review.
 * The word check runs on the device before anything is posted, commented or
 * sent; photos, videos and reports are reviewed by the server (src/lib/ai.ts).
 */
export const MOD_CATEGORIES = ["none", "nudity_sexual", "violence_war", "animal_abuse", "human_abuse", "harassment_bullying", "hate_abusive_language", "other"] as const;
export type ModCategory = (typeof MOD_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ModCategory, string> = {
  none: "No problem found",
  nudity_sexual: "Nudity or sexual content",
  violence_war: "Violence, gore or war",
  animal_abuse: "Animal abuse",
  human_abuse: "Abuse of people or self-harm",
  harassment_bullying: "Harassment or bullying",
  hate_abusive_language: "Hate or abusive language",
  other: "Something else",
};

/** Reasons offered when reporting a post. */
export const REPORT_REASONS: ModCategory[] = ["nudity_sexual", "violence_war", "animal_abuse", "human_abuse", "harassment_bullying", "hate_abusive_language", "other"];

// Abusive words and phrases aimed at people (English and common Hindi/Urdu).
// Matched on whole words after folding look-alike characters, so "class" or
// "Scunthorpe"-style words don't trip it.
const BLOCKED = [
  "fuck you", "fuck off", "f u", "stfu", "motherfucker", "mother fucker", "son of a bitch", "bitch", "bastard", "cunt", "dickhead", "asshole", "whore", "slut", "skank",
  "retard", "retarded", "faggot", "fag", "dyke", "tranny", "nigger", "nigga", "chink", "paki", "spic", "kike", "raghead",
  "kill yourself", "kys", "go die", "hope you die", "you should die", "nobody likes you", "ugly fat", "fat pig", "worthless piece",
  "madarchod", "maderchod", "behenchod", "bhenchod", "bhosdike", "bhosdi", "chutiya", "chutiye", "randi", "harami", "gaandu", "gandu", "lavde", "lodu", "mc bc",
];

const FOLD: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

function normalise(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => FOLD[c] ?? c)
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** The first blocked word or phrase in the text, or null when it's fine. */
export function findAbuse(text: string): string | null {
  if (!text.trim()) return null;
  const t = normalise(text);
  const squashed = ` ${t.replace(/\s/g, "")} `;
  for (const w of BLOCKED) {
    if (t.includes(` ${w} `)) return w;
    // "f.u.c.k y.o.u" and "k y s" written with spaces between letters
    if (w.length >= 5 && !w.includes(" ") && squashed.includes(w) && t.replace(/ /g, "").length < 40) return w;
  }
  return null;
}

export const ABUSE_MESSAGE = "This has language that breaks our rules on abuse, harassment and bullying. Please change it.";
