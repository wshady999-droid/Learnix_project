import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

const aiEnvSchema = z.object({
  AI_ROUTER_MODE: z.enum(["automatic", "single"]).default("automatic"),
  AI_BUDGET_MODE: z.enum(["free", "balanced", "performance"]).default("free"),
  AI_ALLOW_PAID_FALLBACK: z.coerce.boolean().default(false),
  AI_REQUEST_TIMEOUT: z.coerce.number().int().positive().default(60000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AI_MAX_TOOL_CALLS: z.coerce.number().int().min(1).max(10).default(5),
  RAG_ENABLED: z.coerce.boolean().default(true),
  RAG_TOP_K: z.coerce.number().int().min(1).max(50).default(5),
  RAG_EMBEDDING_PROVIDER: z.string().trim().min(1).default("cohere"),
  RAG_RERANKING_PROVIDER: z.string().trim().min(1).default("jina"),
});

export type AiEnv = z.infer<typeof aiEnvSchema>;

function parseBooleanEnv(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function getAiEnv(): AiEnv {
  return aiEnvSchema.parse({
    AI_ROUTER_MODE: process.env.AI_ROUTER_MODE,
    AI_BUDGET_MODE: process.env.AI_BUDGET_MODE,
    AI_ALLOW_PAID_FALLBACK: parseBooleanEnv(process.env.AI_ALLOW_PAID_FALLBACK),
    AI_REQUEST_TIMEOUT: process.env.AI_REQUEST_TIMEOUT,
    AI_MAX_RETRIES: process.env.AI_MAX_RETRIES,
    AI_MAX_TOOL_CALLS: process.env.AI_MAX_TOOL_CALLS,
    RAG_ENABLED: parseBooleanEnv(process.env.RAG_ENABLED),
    RAG_TOP_K: process.env.RAG_TOP_K,
    RAG_EMBEDDING_PROVIDER: process.env.RAG_EMBEDDING_PROVIDER,
    RAG_RERANKING_PROVIDER: process.env.RAG_RERANKING_PROVIDER,
  });
}

const AI_SECRET_NAMES = [
  "GROQ_API_KEY",
  "GROQ_API_KEY_2",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "MISTRAL_API_KEY",
  "OPENROUTER_API_KEY",
  "COHERE_API_KEY",
  "JINA_API_KEY",
] as const;

export function getAvailableAiProviderNames(): Array<(typeof AI_SECRET_NAMES)[number]> {
  return AI_SECRET_NAMES.filter((name) => {
    const value = process.env[name]?.trim();
    return Boolean(value && !value.toLowerCase().includes("your_"));
  });
}

export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  });
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    !env.NEXT_PUBLIC_SUPABASE_URL.includes("your-project-ref"),
  );
}

export function requireSupabasePublicConfig(): { url: string; publishableKey: string } {
  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      "Missing Supabase public configuration. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
    );
  }
  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

const PLACEHOLDER_SERVICE_KEYS = [
  "your_service_role_key_here",
  "sb_secret_xxxxxxxxxxxxxxxxxxxx",
  "<your-service-role-key>",
];

export function getSupabaseServiceRoleKey(): string | null {
  const rawKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();

  if (
    !rawKey ||
    PLACEHOLDER_SERVICE_KEYS.some((pattern) => rawKey.toLowerCase().includes(pattern))
  ) {
    return null;
  }

  return rawKey;
}
