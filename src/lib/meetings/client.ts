interface MeetingCredentials {
  token: string;
  roomUrl: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function fetchMeetingCredentials(meetingId: string): Promise<MeetingCredentials> {
  const response = await fetch(`/api/meetings/${meetingId}/join`, { method: "POST" });
  const responseText = await response.text();
  let payload: unknown = null;

  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error(
        response.ok
          ? "Meeting service returned an invalid response."
          : `Meeting service returned an invalid error response (HTTP ${response.status}).`,
      );
    }
  }

  const data = isRecord(payload) ? payload : null;
  if (!response.ok) {
    const message =
      data && typeof data.error === "string"
        ? data.error
        : `Unable to join meeting (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (!data || typeof data.token !== "string" || typeof data.roomUrl !== "string") {
    throw new Error("Meeting service returned an empty or incomplete response.");
  }

  return { token: data.token, roomUrl: data.roomUrl };
}
