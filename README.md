# Swatch Fan

Live site: [https://peterkuo.github.io/swatch-fan/](https://peterkuo.github.io/swatch-fan/) · Catalog: [https://peterkuo.github.io/webApps/](https://peterkuo.github.io/webApps/)

A tactile Pantone-style matte swatch fan deck (`v001 · Beta`) for phones, tablets, and desktop browsers. Brush across fanned matte swatch cards with your thumb (accompanied by subtle synthesized paper friction audio), tap to pull up to 4 cards side by side, inspect live HEX / RGB / HSL / approximate CMYK values and WCAG 2.1 contrast ratios, optionally sample a reference color with the camera or a local photo, and export a minimal 1200×1500 PNG palette card offline.

## Key Features

- **4 curated matte decks (80 swatches)**: Paper & Ink, Muted Mist, Earth Mineral, and Vivid Contrast.
- **Physical fan interaction**: Thumb scrubbing with paper-friction Web Audio feedback (mute toggle included), spread slider, fold/expand button, and arrow-key navigation.
- **Side-by-side WCAG comparison**: Pull up to 4 cards with adjacent contrast ratio badges (`AAA`, `AA`, `AA-L`, `LOW`), Undo after clearing, and URL-hash palette sharing.
- **Optional Reference Picker**: On-device camera eyedropper (HTTPS + permission), local photo sampling, Chromium screen eyedropper (when supported), and manual HEX input with CIE Lab ΔE nearest-swatch matching. **Readings vary with screen, lens, and ambient light and are for pairing reference only — not calibrated color measurement.**
- **Minimal PNG Palette Card**: Renders a crisp 1200×1500 matte paper card offline with codes, values, approximate CMYK, and WCAG contrast strips.
- **Privacy & offline**: Zero runtime external CDNs, zero uploads, 100% local processing. Only language, sound preference, and active tray state are stored locally in `localStorage`.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/swatch-fan/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, camera imagery, palette selections, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, press Ctrl+S, ⌘S, or **? → Download offline HTML** to save a fixed standalone single-file copy. Download again for a newer version.

For iPhone and iPad, use Safari's Share menu → Add to Home Screen. For Android phones and tablets, open Chrome's ⋮ menu → Install or Add to Home screen.

Automatic uses the browser's primary language or English if unsupported. Supports 18 languages.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
