import "server-only";

export function getDailyApiKey() {
  return process.env.DAILY_API_KEY || null;
}

export function getDailyDomain() {
  return process.env.DAILY_DOMAIN || process.env.NEXT_PUBLIC_DAILY_DOMAIN || null;
}

export async function createDailyRoom(roomName: string) {
  const key = getDailyApiKey();
  if (!key) throw new Error("Missing DAILY_API_KEY");
  const res = await fetch("https://api.daily.co/v1/rooms", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: roomName, privacy: "private" }),
  });
  if (!res.ok) throw new Error(`Daily room creation failed: ${res.status}`);
  return res.json();
}

export async function createDailyToken(
  roomName: string,
  userName: string,
  userId: string,
  isOwner: boolean,
  exp: number,
) {
  const key = getDailyApiKey();
  if (!key) throw new Error("Missing DAILY_API_KEY");
  const res = await fetch("https://api.daily.co/v1/meeting-tokens", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      properties: {
        room_name: roomName,
        user_name: userName,
        user_id: userId,
        is_owner: isOwner,
        exp,
      },
    }),
  });
  if (!res.ok) throw new Error(`Daily token creation failed: ${res.status}`);
  return res.json();
}
