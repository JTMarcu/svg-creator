import sharp from 'sharp';
import potrace from 'potrace';
const { Potrace } = potrace;

/**
 * Convert a raster image buffer to SVG string.
 * @param {Buffer} buffer - Image bytes.
 * @param {Object} opts - Options.
 * @param {number} [opts.threshold] - 0-255 or auto.
 * @param {string} [opts.color]
 * @param {string} [opts.background]
 * @param {boolean} [opts.invert]
 * @param {number} [opts.alphaThreshold]
 * @returns {Promise<string>} SVG markup
 */
export async function rasterToSvg(buffer, opts = {}) {
  let img = sharp(buffer);
  const meta = await img.metadata();
  if (opts.background) {
    img = img.flatten({ background: opts.background });
  }
  if (meta.hasAlpha && opts.alphaThreshold > 0) {
    img = img.ensureAlpha().png();
    const raw = await img.raw().toBuffer({ resolveWithObject: true });
    const { data, info } = raw;
    for (let i = 0; i < data.length; i += info.channels) {
      const aIdx = i + (info.channels - 1);
      if (data[aIdx] < opts.alphaThreshold) {
        data[aIdx] = 0;
        for (let c = 0; c < info.channels - 1; c++) data[i + c] = 255;
      }
    }
    img = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  }
  const pngBuffer = await img.grayscale().toFormat('png').toBuffer();
  const traceOpts = {
    threshold: Number.isInteger(opts.threshold) ? opts.threshold : Potrace.THRESHOLD_AUTO,
    color: opts.color || undefined,
    background: opts.background || undefined,
    invert: !!opts.invert,
    turdSize: 2,
    optTolerance: opts.optCurve ?? 0.2,
    turnPolicy: Potrace.TURNPOLICY_MINORITY,
  };
  return await new Promise((resolve, reject) => {
    const tracer = new Potrace(traceOpts);
    tracer.loadImage(pngBuffer, err => {
      if (err) return reject(err);
      try { resolve(tracer.getSVG()); } catch (e) { reject(e); }
    });
  });
}

// Clean up Potrace output where it may emit fill="undefined" when background/color omitted.
export function sanitizeSvg(svg) {
  if (!svg) return svg;
  // Replace any fill="undefined" with fill="currentColor" for paths, or none for background rect.
  svg = svg.replace(/<rect([^>]*?)fill="undefined"([^>]*?)\/>/g, (m, a, b) => {
    // Drop the rect entirely (transparent background)
    return '';
  });
  svg = svg.replace(/fill="undefined"/g, 'fill="currentColor"');
  // Remove potential empty lines left by removed rects
  return svg.replace(/\n{2,}/g, '\n');
}
