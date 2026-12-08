import { getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";

export type { CountryCode };

export interface CountryCallingCode {
  iso2: CountryCode;
  name: string;
  dialCode: string;
  flag: string;
}

const PRIORITY_ISO2_ORDER: readonly CountryCode[] = [
  "EG",
  "US",
  "GB",
  "SA",
  "AE",
  "DE",
  "FR",
  "IT",
  "CA",
  "QA",
  "KW",
  "JO",
  "MA",
  "TN",
  "AT",
  "CH",
  "ES",
  "NL",
  "SE",
  "IN",
];

function iso2ToFlagEmoji(iso2: string): string {
  const upper = iso2.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🌐";
  return String.fromCodePoint(
    0x1f1e6 + upper.charCodeAt(0) - 65,
    0x1f1e6 + upper.charCodeAt(1) - 65,
  );
}

const FALLBACK_REGION_NAMES: Readonly<Record<string, string>> = {
  EG: "Egypt",
  US: "United States",
  GB: "United Kingdom",
  SA: "Saudi Arabia",
  AE: "United Arab Emirates",
  DE: "Germany",
  FR: "France",
  IT: "Italy",
  CA: "Canada",
  QA: "Qatar",
  KW: "Kuwait",
  JO: "Jordan",
  MA: "Morocco",
  TN: "Tunisia",
  AC: "Ascension Island",
  TA: "Tristan da Cunha",
  XK: "Kosovo",
};

function buildAllCountryCallingCodes(): readonly CountryCallingCode[] {
  const displayNames =
    typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
      ? new Intl.DisplayNames(["en"], { type: "region" })
      : null;

  const allCountries = getCountries();
  const priorityRank = new Map<string, number>(PRIORITY_ISO2_ORDER.map((code, idx) => [code, idx]));

  const mapped: CountryCallingCode[] = allCountries.map((iso2) => {
    let resolvedName = FALLBACK_REGION_NAMES[iso2] ?? iso2;
    if (displayNames) {
      try {
        resolvedName = displayNames.of(iso2) || resolvedName;
      } catch {
        // Fallback to static code/name
      }
    }
    return {
      iso2,
      name: resolvedName,
      dialCode: `+${getCountryCallingCode(iso2)}`,
      flag: iso2ToFlagEmoji(iso2),
    };
  });

  mapped.sort((a, b) => {
    const rankA = priorityRank.get(a.iso2);
    const rankB = priorityRank.get(b.iso2);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return a.name.localeCompare(b.name, "en");
  });

  return mapped;
}

export const COUNTRY_CALLING_CODES: readonly CountryCallingCode[] = buildAllCountryCallingCodes();

export const DEFAULT_COUNTRY_ISO2: CountryCode = "EG";

export function isSupportedCountryIso2(iso2: string): iso2 is CountryCode {
  const normalized = iso2.trim().toUpperCase();
  return COUNTRY_CALLING_CODES.some((c) => c.iso2 === normalized);
}

export function findCountryByIso2(iso2: string): CountryCallingCode {
  const normalized = iso2.trim().toUpperCase();
  return COUNTRY_CALLING_CODES.find((c) => c.iso2 === normalized) ?? COUNTRY_CALLING_CODES[0]!;
}
