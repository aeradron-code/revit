import type { PagesContext } from "../cloudflare/pages-functions/_lib/types";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env, next } = context;
  if (!next) {
    return new Response("Static asset handler is unavailable.", {
      status: 500,
    });
  }

  const accept = request.headers.get("Accept") ?? "";
  if (request.method === "GET" && accept.includes("text/html")) {
    try {
      const requestUrl = new URL(request.url);
      const appUrl = new URL(env.APP_ORIGIN);
      const isLoopbackAlias =
        requestUrl.protocol === "http:" &&
        appUrl.protocol === "http:" &&
        requestUrl.port === appUrl.port &&
        requestUrl.hostname !== appUrl.hostname &&
        LOCAL_HOSTNAMES.has(requestUrl.hostname) &&
        LOCAL_HOSTNAMES.has(appUrl.hostname);

      if (isLoopbackAlias) {
        const destination = new URL(
          `${requestUrl.pathname}${requestUrl.search}`,
          appUrl.origin,
        );
        return new Response(null, {
          status: 307,
          headers: {
            Location: destination.toString(),
            "Cache-Control": "no-store",
          },
        });
      }
    } catch {
      // Let Pages handle the request if local origin configuration is invalid.
    }
  }

  return next();
}
