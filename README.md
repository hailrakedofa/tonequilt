# Tonequilt

**An offline image value study tool for painters and illustrators.** Simplify a reference into three to nine grayscale groups, inspect exactly where each group lands, and take a labeled PNG reference sheet to the easel.

[![Tonequilt comparing an original Arroyo street illustration with its five-tone grayscale map](docs/demo.webp)](docs/demo.webp)

**Try the example:** Late light in Arroyo has a bright stucco wall next to a dark doorway. Start with the five-value split, then select swatch **3**. The app highlights those pixels in orange and reports their share of the composition. Export the reference PNG to keep the original, grayscale map and numbered value key together. The orange highlight never reaches the saved image.

## Quick start

1. Open [Tonequilt.html on the public release branch](https://github.com/hailrakedofa/tonequilt/blob/feat/tonequilt-first-release/dist/Tonequilt.html). Click **Download raw file**, then double-click the downloaded HTML. No server, setup or account.
2. **Open image**, or drag an image onto the preview. Adjust **Group count** and choose **Adaptive** or **Equal lightness**. In **Split**, drag the divider; the comparison slider below also has left/right and Home/End keyboard control.
3. Click a numbered swatch to isolate one tone. Toggle **Outline value boundaries** if you want a map with edge cues. **Value map PNG** saves the grayscale image; **Reference PNG** adds the color original and a numbered value key.

[See the exported reference sheet](docs/reference.webp) · [See the mobile studio](docs/mobile.webp)

### How Tonequilt groups values

- Decoded browser pixels are composited on white. The program linearizes sRGB, computes D65 relative luminance, then bins CIE L* from 0 to 100.
- **Adaptive** finds a global minimum of within-band squared lightness error using dynamic programming weighted by pixel count. It never invents unused groups in a flat image. **Equal lightness** partitions all possible L* codes into fixed contiguous intervals, which is useful when comparing separate images.
- Each displayed gray is the inverse-L* conversion of the group's mean. The percentages show **pixel area**, not how much attention a value receives. Outlines are an edge aid, not stroke or object detection.
- Image files remain in the tab and are not persisted or uploaded. The built HTML includes the original hand-authored demo and has no runtime dependencies or HTTP requests.
- PNG/JPEG/WebP and browser-supported GIF/AVIF/BMP are accepted. The first GIF frame is used. Up to 45 MB per input; working images cap at 4096 px on an edge and 12 megapixels. Transparent pixels become white. The reference PNG is printable at a size chosen by the user; it is not a dimension-calibrated print document.

## Build and checks

```sh
node build.cjs
node --test tests/engine.test.cjs
python -m pip install playwright Pillow
python -m playwright install chromium
python tests/browser.py
```

Set `CHROMIUM` to use a specific local Chromium binary. Set `AXE_JS` to a local axe-core script to enable six accessibility scans; `--artifacts` refreshes demo images. The browser test starts from the actual built HTML with networking disabled. Core tests compare adaptive splits against independent exhaustive enumeration for 750 weighted palettes. Physical printing, Firefox/Safari and physical devices are not part of this test run.

**Share note:** Tonequilt turns a source image into a readable value study with a printable side-by-side key. Pick a shade; see where it lands. Everything stays on your device.
