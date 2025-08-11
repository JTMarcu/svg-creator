import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { rasterToSvg, sanitizeSvg } from './convert.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

app.use(express.static(path.join(process.cwd(), 'public')));

app.post('/api/convert', upload.array('files'), async (req, res) => {
  try {
    const params = {
      threshold: req.body.threshold ? parseInt(req.body.threshold, 10) : undefined,
      color: req.body.color || undefined,
      background: req.body.background || undefined,
      invert: req.body.invert === 'true',
      alphaThreshold: req.body.alphaThreshold ? parseInt(req.body.alphaThreshold, 10) : 0,
      optCurve: req.body.optCurve ? parseFloat(req.body.optCurve) : 0.2,
    };
    const out = [];
    for (const f of req.files) {
      try {
  const svg = sanitizeSvg(await rasterToSvg(f.buffer, params));
        out.push({ name: f.originalname.replace(/\.[^.]+$/, '.svg'), svg });
      } catch (e) {
        out.push({ name: f.originalname, error: e.message });
      }
    }
    res.json({ results: out });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/health', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 5178;
app.listen(PORT, () => console.log(`SVG Creator GUI running http://localhost:${PORT}`));
