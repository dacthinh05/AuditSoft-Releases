import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { writeAgentResources } from './agent-ready.mjs';
import { route } from './agent-edge.mjs';

test('generates resolvable catalogs and a self-verifying skill', () => {
  const out=mkdtempSync(join(tmpdir(),'tenstartup-agent-'));
  try {
    writeFileSync(join(out,'robots.txt'),'User-agent: *\r\nAllow: /\r\nSitemap: https://tenstartup.com/sitemap.xml\r\n');
    writeAgentResources(out);
    const read=p=>readFileSync(join(out,p),'utf8');
    const index=JSON.parse(read('.well-known/agent-skills/index.json'));
    const [skill]=index.skills;
    assert.equal(skill.digest,'sha256:'+createHash('sha256').update(read(new URL(skill.url).pathname.slice(1))).digest('hex'));
    const catalog=JSON.parse(read('.well-known/api-catalog'));
    const [item]=catalog.linkset;
    assert.equal(new URL(item.anchor).pathname,'/version.json');
    const spec=JSON.parse(read(new URL(item['service-desc'][0].href).pathname.slice(1)));
    assert.ok(spec.paths['/version.json'].get);
    const ard=JSON.parse(read('.well-known/ai-catalog.json'));
    for(const entry of ard.entries) {
      assert.equal(typeof read(new URL(entry.url).pathname.slice(1)),'string');
      assert.ok(entry.representativeQueries.length >= 2);
    }
    assert.match(read('robots.txt'),/Content-Signal: ai-train=no, search=yes, ai-input=no/);
    assert.match(read('robots.txt'),/Allow: \/\nSitemap:/);
    assert.match(read('index.md'),/InvoiceDesk/);
  } finally { rmSync(out,{recursive:true,force:true}); }
});
test('edge negotiates only explicit Markdown requests and preserves HTML and cache separation', async () => {
  const origin=async req=>new Response(req.method==='HEAD'?null:new URL(req.url).pathname,{headers:{'Content-Type':'text/html','Vary':'Accept-Encoding'}});
  const get=(path,accept,method='GET')=>route(new Request('https://tenstartup.com'+path,{method,headers:{Accept:accept}}),origin);
  const normal=await get('/','text/html,*/*;q=0.8');
  assert.equal(await normal.text(),'/');
  assert.equal(normal.headers.get('Vary'),'Accept-Encoding, Accept');
  assert.match(normal.headers.get('Link'),/rel="api-catalog"/);
  const alternate=await get('/','text/markdown');
  assert.equal(await alternate.text(),'/index.md');
  assert.match(alternate.headers.get('Content-Type'),/^text\/markdown/);
  assert.equal(await (await get('/','text/html,text/markdown;q=0.3')).text(),'/');
  assert.equal(await (await get('/','*/*')).text(),'/');
  assert.equal(await (await get('/','text/markdown;q=0')).text(),'/');
  assert.equal(await (await get('/','text/markdown','HEAD')).text(),'');
  const catalog=await get('/.well-known/api-catalog','*/*');
  assert.equal(catalog.headers.get('Content-Type'),'application/linkset+json');
  assert.equal(await catalog.text(),'/.well-known/api-catalog.json');
  assert.equal(await (await get('/version.json','text/markdown')).text(),'/version.json');
});
