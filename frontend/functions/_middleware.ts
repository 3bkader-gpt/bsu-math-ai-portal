interface PagesMiddlewareContext {
  request: Request;
  env: {
    ASSETS: { fetch: (input: RequestInfo | URL) => Promise<Response> };
  };
  next: () => Promise<Response>;
}

export async function onRequest(context: PagesMiddlewareContext): Promise<Response> {
  const { request } = context;
  const url = new URL(request.url);

  // Canonical host redirect (Cloudflare Pages _redirects ignores hostnames).
  // Keep /sw.js exempt so browsers never reject cross-origin SW update checks.
  if (
    (url.hostname === 'bsu-math-ai-portal.pages.dev' || url.hostname === 'www.bsumath.bond') &&
    url.pathname !== '/sw.js'
  ) {
    const target = `https://bsumath.bond${url.pathname}${url.search}`;
    return Response.redirect(target, 301);
  }

  // Markdown Content Negotiation on `/` for AI crawlers & agents
  if (url.pathname === '/' || url.pathname === '') {
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/markdown')) {
      const llmsUrl = new URL('/llms.txt', url.origin);
      const res = await context.env.ASSETS.fetch(llmsUrl.toString());
      const headers = new Headers(res.headers);
      headers.set('Content-Type', 'text/markdown; charset=utf-8');
      headers.set('Vary', 'Accept');
      headers.set('Cache-Control', 'public, max-age=300');
      return new Response(res.body, { status: res.status, headers });
    }
  }

  return context.next();
}
