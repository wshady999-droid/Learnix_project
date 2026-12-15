export interface GroqKeyState {
  key: string;
  label: "primary" | "secondary";
  unavailableUntil: number;
  failures: number;
}

function placeholderKey(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !normalized || normalized.includes("your_") || normalized.includes("replace");
}

export function getGroqKeyPool(): GroqKeyState[] {
  const pool: GroqKeyState[] = [];
  const primary = process.env.GROQ_API_KEY?.trim() ?? "";
  const secondary = process.env.GROQ_API_KEY_2?.trim() ?? "";

  if (!placeholderKey(primary)) {
    pool.push({ key: primary, label: "primary", unavailableUntil: 0, failures: 0 });
  }
  if (!placeholderKey(secondary) && secondary !== primary) {
    pool.push({ key: secondary, label: "secondary", unavailableUntil: 0, failures: 0 });
  }
  return pool;
}

export function markGroqKeyFailure(keyState: GroqKeyState, status: number): void {
  keyState.failures += 1;
  const delayMs =
    status === 429 ? 60_000 : status >= 500 || status === 0 ? 30_000 : 5 * 60_000;
  keyState.unavailableUntil = Date.now() + delayMs;
}

export function getAvailableGroqKeys(pool: GroqKeyState[]): GroqKeyState[] {
  const now = Date.now();
  return pool
    .filter((entry) => entry.unavailableUntil <= now)
    .sort((a, b) => a.failures - b.failures);
}
