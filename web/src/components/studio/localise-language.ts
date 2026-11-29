import type { Lang } from "../../lib/languages";

export function filterLanguages(languages: Lang[], query: string) {
  const needle = query.trim().toLocaleLowerCase();
  return languages.filter((language) => !needle ||
    language.name.toLocaleLowerCase().includes(needle) ||
    language.code.toLocaleLowerCase().includes(needle) ||
    language.region.toLocaleLowerCase().includes(needle));
}
