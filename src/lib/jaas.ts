import "server-only";
import crypto from "crypto";
import fs from "fs";
import path from "path";

function b64url(input: Buffer | string) {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function normalizePemPrivateKey(raw: string): string {
  let value = raw.trim();

  // Strip accidental surrounding quotes from env dashboards (e.g. Vercel UI)
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }

  // Convert literal escaped newlines and CRLF to real LF
  value = value.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");

  // Support base64-encoded PEM passed directly in JAAS_PRIVATE_KEY or JAAS_PRIVATE_KEY_BASE64
  if (!value.includes("-----BEGIN")) {
    try {
      const decoded = Buffer.from(value.replace(/\s+/g, ""), "base64").toString("utf8").trim();
      if (decoded.includes("-----BEGIN")) {
        value = decoded.replace(/\r\n/g, "\n");
      }
    } catch {
      // Keep original value if not valid base64
    }
  }

  // Re-wrap PEM body cleanly so single-line or space-flattened keys always parse in OpenSSL
  const pemMatch = value.match(
    /(-----BEGIN [A-Z0-9 ]+-----)([\s\S]+?)(-----END [A-Z0-9 ]+-----)/,
  );
  if (pemMatch) {
    const header = pemMatch[1]!.trim();
    const body = pemMatch[2]!.replace(/\s+/g, "");
    const footer = pemMatch[3]!.trim();
    const wrappedBody = body.match(/.{1,64}/g)?.join("\n") ?? body;
    return `${header}\n${wrappedBody}\n${footer}\n`;
  }

  return value;
}

export function getJaasConfig() {
  const rawPrivateKey =
    process.env.JAAS_PRIVATE_KEY || process.env.JAAS_PRIVATE_KEY_BASE64 || null;

  return {
    appId: process.env.JAAS_APP_ID?.trim() || null,
    apiKeyId: process.env.JAAS_API_KEY_ID?.trim() || null,
    domain: process.env.JAAS_DOMAIN?.trim() || "8x8.vc",
    privateKey: rawPrivateKey ? normalizePemPrivateKey(rawPrivateKey) : null,
    privateKeyPath: process.env.JAAS_PRIVATE_KEY_PATH?.trim() || null,
  };
}

export function signJaasJwt(params: {
  room: string;
  userId: string;
  userName: string;
  email?: string;
  moderator: boolean;
  expSeconds?: number;
}) {
  const { appId, apiKeyId, privateKey, privateKeyPath } = getJaasConfig();
  if (!appId || !apiKeyId) throw new Error("Missing JaaS configuration");

  let signingKeyPem: string;
  if (privateKey) {
    signingKeyPem = privateKey;
  } else if (privateKeyPath) {
    const resolvedPath = fs.existsSync(/* turbopackIgnore: true */ privateKeyPath)
      ? privateKeyPath
      : path.resolve(process.cwd(), privateKeyPath);
    signingKeyPem = normalizePemPrivateKey(
      fs.readFileSync(/* turbopackIgnore: true */ resolvedPath, "utf8"),
    );
  } else {
    throw new Error("Missing JaaS configuration");
  }

  const keyObject = crypto.createPrivateKey(signingKeyPem);
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (params.expSeconds ?? 60 * 60);

  const header = { alg: "RS256", kid: apiKeyId, typ: "JWT" };
  const payload = {
    aud: "jitsi",
    iss: "chat",
    sub: appId,
    room: params.room,
    exp,
    nbf: now - 10,
    context: {
      user: {
        id: params.userId,
        name: params.userName,
        email: params.email,
        moderator: params.moderator ? "true" : "false",
      },
      features: {
        recording: false,
        livestreaming: false,
        transcription: false,
      },
      room: { regex: false },
    },
  };

  const encodedHeader = b64url(JSON.stringify(header));
  const encodedPayload = b64url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), keyObject);
  return `${signingInput}.${b64url(signature)}`;
}
