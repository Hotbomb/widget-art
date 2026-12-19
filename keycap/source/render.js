// Serves this folder, opens the scene in headless Chromium, and saves the rendered PNG and the key zones.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = __dirname, out = process.argv[2] || 'deck.png';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
server.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('console', m => console.log('page:', m.text())); p.on('pageerror', e => console.log('error:', e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html?scale=${process.argv[3] || 4}&down=${process.argv[4] || 0}&scene=${process.argv[5] || 'deck'}`); await p.waitForFunction(() => window.__done, null, { timeout: 180000 });
  const err = await p.evaluate(() => window.__error); if (err) { console.log('FAILED', err); process.exitCode = 1; }
  else { const png = await p.evaluate(() => window.__png); fs.writeFileSync(path.join(root, out), Buffer.from(png.split(',')[1], 'base64')); fs.writeFileSync(path.join(root, 'zones.json'), JSON.stringify(await p.evaluate(() => window.__zones))); console.log('wrote', out, fs.statSync(path.join(root, out)).size, 'bytes'); }
  await b.close(); server.close();
});
