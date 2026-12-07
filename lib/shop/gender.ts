// The Termékek page's "Kinek?" filter and which Malfini genderCodes each choice matches.
// Shared with the SEO landing pages so both list the same products for a gender.

export type GenderFilter = "Összes" | "Férfi" | "Női" | "Gyerek";

export const GENDER_FILTERS: GenderFilter[] = ["Összes", "Férfi", "Női", "Gyerek"];

// Which UI gender labels each Malfini genderCode matches.
export const GENDER_MATCH: Record<string, GenderFilter[]> = {
  GENTS: ["Férfi"],
  LADIES: ["Női"],
  KIDS: ["Gyerek"],
  UNISEX: ["Férfi", "Női"],
  "GENTS/KIDS": ["Férfi", "Gyerek"],
  "UNISEX/KIDS": ["Férfi", "Női", "Gyerek"],
};

export function matchesGender(genderCode: string | null | undefined, gender: GenderFilter): boolean {
  if (gender === "Összes") return true;
  return (GENDER_MATCH[genderCode ?? ""] ?? []).includes(gender);
}
