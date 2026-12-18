# ASCII Portrait Studio

**Choose a photo. Generate real ASCII art. Move your mouse to make water-like ripples.**

[Open the app](https://aschoube.github.io/ascii-portrait-studio/)

No account, API key, Python installation or image upload service is needed.
Images are decoded and processed **inside your browser**. They are not sent to
the server, stored in the repository or saved in browser storage.

The included demo is an original procedural landscape, not a personal photo.
No private photograph, portrait derivative, silhouette mask or video is included.

## Use it

1. Open the app and choose or drop a JPEG, PNG, WebP, AVIF or BMP.
2. The ASCII portrait generates automatically. Adjust detail, brightness,
   inversion or the optional center crop.
3. Hover or drag over the completed artwork for ripples.
4. Save a high-resolution **PNG** or plain **text**. Exports contain the
   undisturbed image, regardless of the current animation.

The default preserves the entire photo and its proportions. Backgrounds are
retained: use a tightly cropped image or a transparent PNG for a clean silhouette.
This is not automatic person segmentation or face generation.

The text export is best viewed in a monospace font; its apparent proportions
depend on the terminal's character-cell ratio. PNG exports use the measured
font and exact cell dimensions. Reduced-motion preferences disable animation.
Supported input limits: 30 MB and 40 megapixels. Unsupported formats such as
HEIC should be converted locally to JPEG or PNG first.

## Run locally

Node.js 20+ is needed only for the local server and development tools:

```bash
git clone https://github.com/aschoube/ascii-portrait-studio.git
cd ascii-portrait-studio
npm start
```

Open **http://127.0.0.1:4183** and choose your own photo. No dependencies are
needed to run the app locally. The server only serves static application files
on loopback; there is no upload endpoint.

For tests:

```bash
npm ci
npm test
npx playwright-core install chromium
npm run test:browser
npm run build
```

Set `CHROME=/path/to/chrome` when using an existing browser. The `dist/` directory
can be hosted on any static website, including GitHub Pages.

## Real implementation

- `src/ascii.js`: aspect-correct grids and luminance-to-glyph mapping.
- `src/app.js`: local file decoding, measured glyph atlas, progressive reveal,
  pointer handling and PNG/text downloads.
- `src/ripple.js`: bounded, damped radial displacements; every character returns
  to its exact original position after the wave decays.
- `public/demo.svg`: original non-personal demo artwork.

Each glyph is drawn and its alpha coverage measured, then the palette is sorted
by ink density. Image samples use weighted RGB luminance and transparency.
Characters are chosen by nearest measured density, not random letter placement.
No source photo is drawn behind the ASCII artwork.

## Privacy and licensing

No analytics, remote image APIs, external fonts or runtime dependencies.
Normal static hosting requests are made for the app itself; selected image
pixels are never included in network requests. Clear Photo releases the app's
image reference; refresh or close the tab to discard the session. Downloads
remain on your own device.

Raster photos, videos, `inputs/`, `outputs/` and `private/` are ignored by Git as
an extra guard. Do not force-add personal images or their generated derivatives.
Only use photos you have permission to use.

Code and original demo: MIT. Bundled DejaVu font: see
[`licenses/DejaVu-copyright.txt`](licenses/DejaVu-copyright.txt).
