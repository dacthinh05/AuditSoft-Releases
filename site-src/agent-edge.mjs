// Optional Cloudflare Worker for the existing proxied origin. Do not bind until origin/TLS and cache are verified.
const links = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"',
  '</index.md>; rel="alternate"; type="text/markdown"',
].join(', ');

function prefersMarkdown(accept) {
  const types = new Map(accept.toLowerCase().split(',').map(v => {
    const [mime, ...params] = v.trim().split(';').map(p => p.trim());
    const q = params.find(p => p.startsWith('q='));
    const weight = q ? Number(q.slice(2)) : 1;
    return [mime, Number.isFinite(weight) && weight >= 0 && weight <= 1 ? weight : 0];
  }));
  const markdown = types.get('text/markdown') ?? 0;
  const html = types.get('text/html') ?? types.get('text/*') ?? types.get('*/*') ?? 0;
  return markdown > 0 && markdown >= html;
}

export async function route(request, origin = fetch) {
  const url = new URL(request.url);
  if (!['GET','HEAD'].includes(request.method) || !['/','/index.md','/.well-known/api-catalog'].includes(url.pathname)) return origin(request);
  const home = url.pathname === '/';
  const markdown = url.pathname === '/index.md' || (home && prefersMarkdown(request.headers.get('Accept') ?? ''));
  if (url.pathname === '/.well-known/api-catalog') url.pathname += '.json';
  if (markdown) url.pathname = '/index.md';
  const headers = new Headers(request.headers);
  if (markdown || !home) {
    headers.set('Accept', '*/*');
    for (const h of ['If-None-Match','If-Modified-Since','Range']) headers.delete(h);
  }
  const response = await origin(new Request(url, {method:request.method,headers,redirect:'manual'}));
  if (!response.ok && response.status !== 304) return response;
  const outgoing = new Headers(response.headers);
  if (home) {
    const current = outgoing.get('Vary') ?? '';
    if (!current.split(',').some(v => ['accept','*'].includes(v.toLowerCase().trim()))) outgoing.set('Vary',current ? current+', Accept' : 'Accept');
    outgoing.append('Link',links);
    outgoing.set('Content-Signal','ai-train=no, search=yes, ai-input=no');
  }
  if (markdown) outgoing.set('Content-Type','text/markdown; charset=utf-8');
  if (url.pathname === '/.well-known/api-catalog.json') outgoing.set('Content-Type','application/linkset+json');
  return new Response(request.method === 'HEAD' ? null : response.body,{status:response.status,statusText:response.statusText,headers:outgoing});
}
export default {fetch: request => route(request)};
