# App icons

The approved artwork is in `docs/assets/noise-icon-master.png`. The transparent outer corners remove the screenshot's white surround while retaining white strokes inside the artwork.

The web app uses `resources/images/favicon.png` and `favicon.ico`. The Android project uses density-specific PNGs and an adaptive foreground under `app/src/main/res` in the separate Android checkout.

To regenerate the resized artwork on macOS, run from the web checkout

```sh
mkdir -p /private/tmp/noise-icons
clang -isysroot "$(xcrun --show-sdk-path)" scripts/render-icons.c \
  -framework CoreFoundation -framework CoreGraphics -framework ImageIO \
  -o /private/tmp/noise-icons/render
/private/tmp/noise-icons/render "$PWD/docs/assets/noise-icon-master.png" /private/tmp/noise-icons
cp /private/tmp/noise-icons/icon-64.png resources/images/favicon.png
node scripts/pack-favicon.cjs /private/tmp/noise-icons resources/images/favicon.ico
```

The Android legacy sizes are 48, 72, 96, 144 and 192 pixels. The adaptive foreground is `adaptive-foreground.png`. Its background color is defined in the Android project's `icon_colors.xml`.
