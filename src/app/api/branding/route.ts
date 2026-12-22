const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function GET() {
  return Response.json(
    {
      inviteDomain: "https://learnix-project-delta.vercel.app/meet",
      logoClickUrl: "https://learnix-project-delta.vercel.app",
    },
    { headers },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
