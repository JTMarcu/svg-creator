# SVG Creator

🎨 Batch convert raster icons (PNG/JPG/WEBP/GIF) into traced SVG paths using Node.js (Sharp + Potrace).

Perfect for converting icon libraries to scalable SVGs for web projects.

## Features
- Glob input: `svg-create assets/icons/*.png`
- Alpha threshold cleanup
- Optional background flatten + forced fill color
- Threshold auto or manual
- Curve optimization controls
- Progress + exit codes (0 success, 2 partial failures, 1 no files)

## Quick Start

### CLI Usage
```bash
# Install dependencies
npm install

# Convert icons
node bin/svg-create.js "icons/**/*.{png,jpg}" -o svgs
```

### GUI Usage  
```bash
# Start web interface
npm run gui
# Open http://localhost:5178 in browser
```

## Install
```bash
npm install
```

## Detailed Usage

### Command Line
```bash
node bin/svg-create.js "icons/**/*.{png,jpg}" -o svgs --threshold 180 --color #222 --background #ffffff
```
Or after global link (optional):
```bash
npm link
svg-create icons/*.png -o svgs
```

### Options
| Flag | Description |
|------|-------------|
| `<input...>` | One or more file paths or globs |
| `-o --out` | Output directory (default `svgs`) |
| `-t --threshold` | B/W threshold 0-255 (auto if omitted) |
| `--color` | Hex fill color to bake in (e.g. `#000000`) |
| `--background` | Background color to flatten transparency before trace |
| `--invert` | Invert bitmap before tracing |
| `--alpha-threshold` | Drop pixels below alpha (0-255) |
| `--simplify` | (Planned) curve simplification factor (currently placeholder) |
| `--opt-curve` | Curve optimization tolerance (0-1) |
| `--progress` | Show each file result (default on) |
| `-q --quiet` | Minimal output |

## Notes
- Multi-color input will be converted to grayscale prior to tracing (this is a monochrome trace tool). For multi-color vectorization you need a different approach (e.g. multiple passes / color quantization) - can be added later.
- GIFs: only first frame is used.

## Roadmap
- Multi-color (layered) tracing option
- Simplify parameter wiring (currently placeholder)
- Parallel processing
- Add tests

## License
MIT
