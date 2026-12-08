import {
  AsYouType,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from "libphonenumber-js/max";
import { z } from "zod";

import type { AuthDictionary } from "@/i18n/auth-dictionaries";
import type { UserRole } from "@/types";

export interface PasswordRuleCheck {
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
  isValid: boolean;
}

export type PhoneValidationErrorKey =
  "phoneInvalid" | "phoneTooShort" | "phoneTooLong" | "phoneNationalOnly" | "phoneEgypt11Digits";

export type FullNameValidationErrorKey = "fullNameMin" | "fullNameInvalid";
export type EmailValidationErrorKey = "emailInvalid" | "emailUppercase";

export type PhoneValidationResult =
  | {
      ok: true;
      e164: string;
      nationalNumber: string;
      formattedNational: string;
      countryIso2: CountryCode;
    }
  | {
      ok: false;
      errorKey: PhoneValidationErrorKey;
      message: string;
    };

export type FullNameValidationResult =
  | {
      ok: true;
      fullName: string;
    }
  | {
      ok: false;
      errorKey: FullNameValidationErrorKey;
      message: string;
    };

export type EmailValidationResult =
  | {
      ok: true;
      email: string;
    }
  | {
      ok: false;
      errorKey: EmailValidationErrorKey;
      message: string;
    };

const FULL_NAME_PATTERN =
  /^[\p{Script=Latin}\p{Script=Arabic}\p{M}]+(?:[ '\u2019-][\p{Script=Latin}\p{Script=Arabic}\p{M}]+)*$/u;

const STRICT_LOWERCASE_EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const DEFAULT_VALIDATION_MESSAGES = {
  fullNameMin: "Full name must be at least 2 characters.",
  fullNameInvalid:
    "Full name may only contain Arabic or English letters, spaces, hyphens, and apostrophes (no numbers or special characters).",
  emailInvalid: "Please enter a valid email address.",
  emailUppercase:
    "Email address must contain lowercase letters only (uppercase characters are not allowed).",
  phoneInvalid: "Please enter a valid phone number for the selected country.",
  phoneTooShort: "Phone number is too short for the selected country.",
  phoneTooLong: "Phone number is too long for the selected country.",
  phoneNationalOnly: "Enter the national phone number only without the international dialing code.",
  phoneEgypt11Digits:
    "Enter a valid 11-digit Egyptian mobile number starting with 01 (e.g. 01012345678).",
} as const;

/**
 * Normalizes and validates a user's Full Name:
 * - Trims outer whitespace and collapses repeated internal spaces
 * - Accepts Arabic and English/Latin letters, spaces, hyphens (-), and apostrophes (' / ’)
 * - Rejects digits, special symbols, and empty/whitespace-only values
 */
export function validateSignupFullName(
  rawInput: string,
  dictionary?: AuthDictionary["signup"]["validation"],
): FullNameValidationResult {
  const msgs = dictionary ?? DEFAULT_VALIDATION_MESSAGES;
  const normalized = rawInput.trim().replace(/\s+/g, " ");

  if (normalized.length < 2) {
    return {
      ok: false,
      errorKey: "fullNameMin",
      message: msgs.fullNameMin,
    };
  }

  if (normalized.length > 80 || /\d/.test(normalized) || !FULL_NAME_PATTERN.test(normalized)) {
    return {
      ok: false,
      errorKey: "fullNameInvalid",
      message: msgs.fullNameInvalid,
    };
  }

  return {
    ok: true,
    fullName: normalized,
  };
}

/**
 * Validates signup email address:
 * - Trims leading/trailing whitespace
 * - Rejects any uppercase letters (lowercase letters only; never silently lowercases)
 * - Enforces valid RFC-compliant email structure
 */
export function validateSignupEmail(
  rawInput: string,
  dictionary?: AuthDictionary["signup"]["validation"],
): EmailValidationResult {
  const msgs = dictionary ?? DEFAULT_VALIDATION_MESSAGES;
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      ok: false,
      errorKey: "emailInvalid",
      message: msgs.emailInvalid,
    };
  }

  if (/[A-Z]/.test(trimmed) || trimmed !== trimmed.toLowerCase()) {
    return {
      ok: false,
      errorKey: "emailUppercase",
      message: msgs.emailUppercase,
    };
  }

  if (
    trimmed.length > 254 ||
    trimmed.includes("..") ||
    trimmed.startsWith(".") ||
    trimmed.includes(".@") ||
    !STRICT_LOWERCASE_EMAIL_PATTERN.test(trimmed) ||
    !z.string().email().safeParse(trimmed).success
  ) {
    return {
      ok: false,
      errorKey: "emailInvalid",
      message: msgs.emailInvalid,
    };
  }

  return {
    ok: true,
    email: trimmed,
  };
}

/**
 * Formats a national phone number input progressively using the selected country's national pattern
 * while stripping accidental non-phone characters.
 */
export function formatNationalPhoneInput(rawInput: string, rawCountryIso2: string): string {
  const iso2 = rawCountryIso2.trim().toUpperCase();
  if (!isSupportedCountry(iso2)) {
    return rawInput;
  }

  // Keep '+' visible if user typed it so validation can show a clear "national number only" message.
  if (rawInput.trim().startsWith("+")) {
    return rawInput;
  }

  const digitsOnly = rawInput.replace(/[^\d]/g, "");
  if (!digitsOnly) return "";

  if (iso2 === "EG") {
    // Format 11-digit Egyptian mobile cleanly: 010 1234 5678 without truncating beyond user input
    if (digitsOnly.length <= 3) return digitsOnly;
    if (digitsOnly.length <= 7) return `${digitsOnly.slice(0, 3)} ${digitsOnly.slice(3)}`;
    if (digitsOnly.length <= 11) {
      return `${digitsOnly.slice(0, 3)} ${digitsOnly.slice(3, 7)} ${digitsOnly.slice(7)}`;
    }
    return digitsOnly;
  }

  const formatter = new AsYouType(iso2);
  const formatted = formatter.input(digitsOnly);
  return formatted || digitsOnly;
}

/**
 * Validates a national phone number against the selected ISO2 country region using
 * `libphonenumber-js/max` strict metadata and returns canonical international E.164 format.
 */
export function validateInternationalPhone(
  rawNationalInput: string,
  rawCountryIso2: string,
  dictionary?: AuthDictionary["signup"]["validation"],
): PhoneValidationResult {
  const msgs = dictionary ?? DEFAULT_VALIDATION_MESSAGES;
  const iso2Raw = rawCountryIso2.trim().toUpperCase();

  if (!isSupportedCountry(iso2Raw)) {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  const countryIso2: CountryCode = iso2Raw;
  const trimmed = rawNationalInput.trim();

  if (!trimmed) {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  // National number must be entered separately from the international dialing code
  if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
    return {
      ok: false,
      errorKey: "phoneNationalOnly",
      message: msgs.phoneNationalOnly,
    };
  }

  // Allow only digits and standard phone separators (spaces, hyphens, parentheses, dots)
  if (!/^[\d\s().-]+$/.test(trimmed)) {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  const digits = trimmed.replace(/\D/g, "");
  if (!digits) {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  // Country-specific strict national mobile rule for Egypt (+20):
  // Require exactly 11 national digits (e.g. 01012345678); reject 10-digit or 12-digit inputs.
  if (countryIso2 === "EG") {
    if (digits.length < 11) {
      return {
        ok: false,
        errorKey: "phoneEgypt11Digits",
        message: msgs.phoneEgypt11Digits,
      };
    }
    if (digits.length > 11) {
      return {
        ok: false,
        errorKey: "phoneTooLong",
        message: msgs.phoneTooLong,
      };
    }
    if (!/^01[0125]\d{8}$/.test(digits)) {
      return {
        ok: false,
        errorKey: "phoneEgypt11Digits",
        message: msgs.phoneEgypt11Digits,
      };
    }
  }

  // NANP (+1: US, CA, etc.): national number is strictly 10 digits without leading '1' country code
  const callingCode = getCountryCallingCode(countryIso2);
  if (callingCode === "1") {
    if (digits.length < 10) {
      return {
        ok: false,
        errorKey: "phoneTooShort",
        message: msgs.phoneTooShort,
      };
    }
    if (digits.length > 10) {
      return {
        ok: false,
        errorKey: digits.startsWith("1") ? "phoneNationalOnly" : "phoneTooLong",
        message: digits.startsWith("1") ? msgs.phoneNationalOnly : msgs.phoneTooLong,
      };
    }
  }

  const lengthCheck = validatePhoneNumberLength(digits, countryIso2);
  if (lengthCheck === "TOO_SHORT") {
    return {
      ok: false,
      errorKey: "phoneTooShort",
      message: msgs.phoneTooShort,
    };
  }
  if (lengthCheck === "TOO_LONG") {
    return {
      ok: false,
      errorKey: "phoneTooLong",
      message: msgs.phoneTooLong,
    };
  }
  if (lengthCheck === "INVALID_LENGTH" || lengthCheck === "NOT_A_NUMBER") {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  const parsed = parsePhoneNumberFromString(digits, countryIso2);
  if (!parsed || !parsed.isValid() || parsed.country !== countryIso2) {
    return {
      ok: false,
      errorKey: "phoneInvalid",
      message: msgs.phoneInvalid,
    };
  }

  // Prevent silent acceptance if the user embedded the country calling code at the start of digits
  // (e.g., typing "201012345678" or "966501234567" into the national box)
  if (
    callingCode.length >= 2 &&
    digits.startsWith(callingCode) &&
    digits === `${callingCode}${parsed.nationalNumber}`
  ) {
    return {
      ok: false,
      errorKey: "phoneNationalOnly",
      message: msgs.phoneNationalOnly,
    };
  }

  return {
    ok: true,
    e164: parsed.number,
    nationalNumber: parsed.nationalNumber,
    formattedNational:
      countryIso2 === "EG" ? formatNationalPhoneInput(digits, "EG") : parsed.formatNational(),
    countryIso2,
  };
}

/**
 * Evaluates all 5 required password security rules:
 * - At least 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export function evaluatePasswordStrength(password: string): PasswordRuleCheck {
  const minLength = password.length >= 8;
  const uppercase = /[A-Z]/.test(password);
  const lowercase = /[a-z]/.test(password);
  const number = /[0-9]/.test(password);
  const special = /[^A-Za-z0-9]/.test(password);

  return {
    minLength,
    uppercase,
    lowercase,
    number,
    special,
    isValid: minLength && uppercase && lowercase && number && special,
  };
}

export function buildStrongPasswordSchema(rules: AuthDictionary["passwordRules"]) {
  return z
    .string()
    .min(8, rules.minLength)
    .regex(/[A-Z]/, rules.uppercase)
    .regex(/[a-z]/, rules.lowercase)
    .regex(/[0-9]/, rules.number)
    .regex(/[^A-Za-z0-9]/, rules.special);
}

/** Server-side canonical password schema (English fallback messages). */
export const serverStrongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character.");

export const serverSignupFullNameSchema = z
  .string()
  .superRefine((val, ctx) => {
    const res = validateSignupFullName(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.message,
      });
    }
  })
  .transform((val) => val.trim().replace(/\s+/g, " "));

export const serverSignupLowercaseEmailSchema = z
  .string()
  .superRefine((val, ctx) => {
    const res = validateSignupEmail(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.message,
      });
    }
  })
  .transform((val) => val.trim());

/** Trusted role-to-dashboard route mapping. */
export function getDashboardPathForRole(role: UserRole): "/admin" | "/teacher" | "/student" {
  switch (role) {
    case "admin":
      return "/admin";
    case "teacher":
      return "/teacher";
    case "student":
    default:
      return "/student";
  }
}
