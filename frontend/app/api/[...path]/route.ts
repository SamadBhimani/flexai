import { NextRequest } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const path = (await params).path.map(encodeURIComponent).join("/");
  if (Number(req.headers.get("content-length") || 0) > 2000000)
    return Response.json({ detail: "Request too large" }, { status: 413 });
  const headers = new Headers();
  for (const key of ["content-type", "cookie", "origin", "sec-fetch-site"]) {
    const value = req.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const response = await fetch(
      `${process.env.BACKEND_URL || "http://127.0.0.1:8000"}/${path}${req.nextUrl.search}`,
      {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method)
          ? undefined
          : await req.arrayBuffer(),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      },
    );
    const out = new Headers();
    for (const key of ["content-type", "content-disposition"]) {
      const v = response.headers.get(key);
      if (v) out.set(key, v);
    }
    for (const cookie of response.headers.getSetCookie())
      out.append("set-cookie", cookie);
    out.set("cache-control", "no-store");
    return new Response(response.body, {
      status: response.status,
      headers: out,
    });
  } catch {
    return Response.json(
      { detail: "FlexAI backend is offline. Start FastAPI on port 8000." },
      { status: 503 },
    );
  }
}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
