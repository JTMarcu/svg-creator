import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Simple smoke: create a tiny png, run tool, check svg exists
const outDir = path.join(process.cwd(), 'svgs_test');
fs.rmSync(outDir, { recursive: true, force: true });

// Create a 10x10 black square png using base64
const pngPath = path.join(process.cwd(), 'tmp_test.png');
const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVQoU2NkYGD4z0AEYBxVSFUBAAAW7gG4JAvX2wAAAABJRU5ErkJggg=='
fs.writeFileSync(pngPath, Buffer.from(base64, 'base64'));

execSync('node bin/svg-create.js tmp_test.png -o svgs_test', { stdio: 'inherit' });

const svgPath = path.join(outDir, 'tmp_test.svg');
if (!fs.existsSync(svgPath)) {
  console.error('SVG not created');
  process.exit(1);
}
console.log('Smoke test passed.');
