import "server-only";
import crypto from "crypto";
import fs from "fs";

function b64url(input: Buffer | string) {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function getJaasConfig() {
  return {
    appId: process.env.JAAS_APP_ID || null,
    apiKeyId: process.env.JAAS_API_KEY_ID || null,
    domain: process.env.JAAS_DOMAIN || "8x8.vc",
    privateKey: process.env.JAAS_PRIVATE_KEY?.replace(/\\n/g, "\n") || null,
    privateKeyPath: process.env.JAAS_PRIVATE_KEY_PATH || null,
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

  let signingKey: string;
  if (privateKey) {
    signingKey = privateKey;
  } else if (privateKeyPath) {
    signingKey = fs.readFileSync(/* turbopackIgnore: true */ privateKeyPath, "utf8");
  } else {
    throw new Error("Missing JaaS configuration");
  }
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
  const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), signingKey);
  return `${signingInput}.${b64url(signature)}`;
}
