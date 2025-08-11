import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

// Helper to POST multipart form (minimal)
function postFiles(port, files, fields={}) {
  return new Promise((resolve, reject) => {
    const boundary = '----boundarytest' + Date.now();
    const bodyChunks = [];
    const pushField = (name, value) => {
      bodyChunks.push(Buffer.from(`--${boundary}\r\n`));
      bodyChunks.push(Buffer.from(`Content-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
    };
    Object.entries(fields).forEach(([k,v])=> pushField(k,v));
    for (const f of files) {
      const data = fs.readFileSync(f.path);
      bodyChunks.push(Buffer.from(`--${boundary}\r\n`));
      bodyChunks.push(Buffer.from(`Content-Disposition: form-data; name="files"; filename="${f.name}"\r\n`));
      bodyChunks.push(Buffer.from(`Content-Type: image/png\r\n\r\n`));
      bodyChunks.push(data);
      bodyChunks.push(Buffer.from(`\r\n`));
    }
    bodyChunks.push(Buffer.from(`--${boundary}--\r\n`));
    const length = bodyChunks.reduce((a,b)=> a + b.length, 0);

    const req = http.request({ method:'POST', port, path:'/api/convert', headers:{ 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': length }}, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', ()=> {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch(e){ reject(e); }
      });
    });
    req.on('error', reject);
    for (const c of bodyChunks) req.write(c);
    req.end();
  });
}

// Prepare test image
const root = process.cwd();
const tmpDir = path.join(root, 'tmp_api');
fs.mkdirSync(tmpDir, { recursive: true });
const pngPath = path.join(tmpDir, 'api.png');
const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVQoU2NkYGD4z0AEYBxVSFUBAAAW7gG4JAvX2wAAAABJRU5ErkJggg=='
fs.writeFileSync(pngPath, Buffer.from(base64, 'base64'));

// Start server
const srv = spawn(process.execPath, ['src/server.js'], { stdio: ['ignore','pipe','pipe'] });
let started = false;
const port = 5178;
await new Promise((resolve, reject) => {
  const to = setTimeout(()=> reject(new Error('server start timeout')), 5000);
  srv.stdout.on('data', d => {
    if(d.toString().includes('SVG Creator GUI running')) { started = true; clearTimeout(to); resolve(); }
  });
  srv.on('error', reject);
});

const resp = await postFiles(port, [{ path: pngPath, name: 'api.png' }], { threshold: '180' });
assert.ok(resp.results && resp.results.length === 1, 'API results length');
assert.match(resp.results[0].svg, /<svg/);
assert.match(resp.results[0].svg, /currentColor/);

srv.kill();
console.log('API test passed');
