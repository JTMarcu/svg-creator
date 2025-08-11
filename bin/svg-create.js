#!/usr/bin/env node
import { Command } from 'commander';
import fg from 'fast-glob';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import chalk from 'chalk';
import sharp from 'sharp';
import potrace from 'potrace';
const { Potrace } = potrace;
import { sanitizeSvg } from '../src/convert.js';

const program = new Command();

program
  .name('svg-create')
  .description('Batch convert raster images (png/jpg/webp) to traced SVGs')
  .argument('<input...>', 'Input file(s) or glob(s) e.g. icons/*.png')
  .option('-o, --out <dir>', 'Output directory', 'svgs')
  .option('-t, --threshold <n>', 'B/W threshold 0-255 (auto if omitted)', v => parseInt(v, 10))
  .option('--color <hex>', 'Forced fill color (hex)', null)
  .option('--background <hex>', 'Background color to flatten transparency before tracing')
  .option('--invert', 'Invert bitmap before tracing', false)
  .option('--alpha-threshold <n>', 'Ignore pixels below alpha threshold (0-255)', v => parseInt(v, 10), 0)
  .option('--simplify <n>', 'Simplify curve (0-1, higher = simpler)', v => parseFloat(v), 0)
  .option('--opt-curve <n>', 'Curve optimization tolerance (0-1)', v => parseFloat(v), 0.2)
  .option('--progress', 'Show progress per file', true)
  .option('-q, --quiet', 'Minimal output', false)
  .action(async (inputs, opts) => {
    const patterns = Array.isArray(inputs) ? inputs : [inputs];
    const files = (await fg(patterns, { absolute: true, onlyFiles: true }))
      .filter(f => /\.(png|jpe?g|webp|gif)$/i.test(f));
    if (!files.length) {
      console.error(chalk.red('No matching image files.'));
      process.exit(1);
    }
    const outDir = path.resolve(process.cwd(), opts.out);
    await fs.mkdir(outDir, { recursive: true });

    const results = [];
    let processed = 0;

    for (const file of files) {
      try {
        const svgPath = path.join(outDir, path.basename(file).replace(/\.[^.]+$/, '.svg'));
        const buffer = await fs.readFile(file);
        let img = sharp(buffer);
        const meta = await img.metadata();

        if (opts.background) {
          // Flatten transparency
            img = img.flatten({ background: opts.background });
        }
        // Premultiply alpha and remove low alpha noise
        if (meta.hasAlpha && opts.alphaThreshold > 0) {
          img = img.ensureAlpha().png();
          // Convert to RGBA raw to zero out low alpha
          const raw = await img.raw().toBuffer({ resolveWithObject: true });
          const { data, info } = raw;
          for (let i = 0; i < data.length; i += info.channels) {
            const aIdx = i + (info.channels - 1);
            if (data[aIdx] < opts.alphaThreshold) {
              data[aIdx] = 0;
              // also zero rgb to avoid halos
              for (let c = 0; c < info.channels - 1; c++) data[i + c] = 255; // white background assumption
            }
          }
          img = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
        }

        // Convert to grayscale for Potrace input
        const pngBuffer = await img
          .grayscale()
          .toFormat('png')
          .toBuffer();

        const traceOpts = {
          threshold: isNaN(opts.threshold) ? Potrace.THRESHOLD_AUTO : opts.threshold,
          color: opts.color || undefined,
          background: opts.background || undefined,
          invert: !!opts.invert,
          turdSize: 2,
          optTolerance: opts.optCurve ?? 0.2,
          turnPolicy: Potrace.TURNPOLICY_MINORITY,
        };

    const svgRaw = await new Promise((resolve, reject) => {
          const tracer = new Potrace(traceOpts);
          tracer.loadImage(pngBuffer, (err) => {
            if (err) return reject(err);
            try {
      resolve(tracer.getSVG());
            } catch (e) {
              reject(e);
            }
          });
        });
    const svg = sanitizeSvg(svgRaw);
    await fs.writeFile(svgPath, svg, 'utf8');
        results.push({ file, svgPath, ok: true });
        processed++;
        if (opts.progress && !opts.quiet) console.log(chalk.green(`✔ ${path.basename(file)} -> ${path.basename(svgPath)}`));
      } catch (err) {
        results.push({ file, error: err.message, ok: false });
        if (!opts.quiet) console.error(chalk.red(`✖ ${path.basename(file)}: ${err.message}`));
      }
    }

    const failures = results.filter(r => !r.ok).length;
    if (!opts.quiet) {
      console.log(chalk.cyan(`Done. ${processed} / ${files.length} succeeded. ${failures} failed.`));
      console.log(chalk.gray(`Output dir: ${outDir}`));
    }
    process.exit(failures ? 2 : 0);
  });

program.parseAsync();
