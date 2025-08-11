import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bin = path.join(root, 'bin', 'svg-create.js');

function run(args) {
  return execFileSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8' });
}

// Create temp icon (black square)
const tmpDir = path.join(root, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });
const pngPath = path.join(tmpDir, 'test.png');
const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVQoU2NkYGD4z0AEYBxVSFUBAAAW7gG4JAvX2wAAAABJRU5ErkJggg=='
fs.writeFileSync(pngPath, Buffer.from(base64, 'base64'));

// Run conversion
// Use explicit file (CLI accepts direct paths) but ensure quoting not needed.
run([pngPath.replace(/\\/g,'/'), '-o', 'tmp_out']);

const svgOut = path.join(root, 'tmp_out', 'test.svg');
assert.ok(fs.existsSync(svgOut), 'SVG output missing');
const svgContent = fs.readFileSync(svgOut, 'utf8');
assert.match(svgContent, /<svg/);
assert.match(svgContent, /fill="currentColor"/);

// Test threshold option
run([pngPath, '-o', 'tmp_out2', '--threshold', '200']);
const svgOut2 = path.join(root, 'tmp_out2', 'test.svg');
const svg2 = fs.readFileSync(svgOut2, 'utf8');
assert.ok(svg2.includes('currentColor'));

console.log('CLI tests passed');
