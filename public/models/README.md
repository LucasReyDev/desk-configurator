# Optional GLB models

Drop a `.glb` file here with one of these names and it replaces the procedural
model at load time. It is scaled uniformly so its largest dimension matches the
real product, then seated with its bottom center on the plate.

| File                     | Device                                                     | Status |
| ------------------------ | ---------------------------------------------------------- | ------ |
| `macbook-pro-14.glb`     | MacBook Pro 14" (real size, lid under `LidRoot`), all 3 modes | included |
| `keychron-k8.glb`        | Keychron K8 (TKL)                                          | included |
| `logitech-g502-x.glb`    | Logitech G502 X Lightspeed                                 | included |
| `iphone-13-pro.glb`      | iPhone 13 Pro, Graphite, laid flat by the app               | included |
| `lg-c3-42.glb`           | LG OLED C3 42" (panel + its two feet)                      | procedural |
| `yamaha-urx44.glb`       | Yamaha URX44                                               | procedural |
| `stream-deck-plus.glb`   | Elgato Stream Deck +                                       | procedural |
| `caldigit-ts3-plus.glb`  | CalDigit TS3 Plus, modeled upright (rotated when laid flat) | procedural |
| `focal-shape-twin.glb`   | Focal Shape Twin cabinet, one speaker (the stand stays procedural) | procedural |

## Credits (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/)

- MacBook Pro 14" by Jonas Silva: https://sketchfab.com/3d-models/macbook-pro-14-2021-silver-space-black-9570218619514f0988a0d25a16137939 (silver variant; screen and lid angle changed at runtime)
- Keychron K8 by MozzarellaARC: https://sketchfab.com/3d-models/keychron-k8-b00c531f3d8f4fd39c636eae56f23c0f (stray detached part removed)
- Logitech G502 X Lightspeed by EREMA_GEP: https://sketchfab.com/3d-models/logitech-g502-x-lightspeed-cda7107cc1444b4788d747f0361f7d40 (materials converted to metal/roughness)
- iPhone 13 Pro by DatSketch: https://sketchfab.com/3d-models/iphone-13-pro-0c34a039d50e42f4b46738ec26929c15 (recolored Graphite, screen off at runtime)

The same credits are shown in the app ("Crédits 3D"), from `src/data/modelCredits.ts`.

Models should be Y-up and face +Z (toward the user). Sketchfab downloads come as
GLB directly; FBX/OBJ/.blend/STEP sources need an export to GLB from Blender.
Check each license (CC-BY needs attribution).

## Sources found (December 2026)

| Device | Best candidate | License, price |
| --- | --- | --- |
| LG C3 42" | [LG OLED42C5PUA, CGTrader](https://www.cgtrader.com/3d-models/electronics/video/lg-oled42c5pua) (C5 42", near-identical, exact dimensions) | Royalty free, $7 |
| MacBook Pro 14" | [MacBook Pro 14" 2021+, voxvox, Sketchfab](https://sketchfab.com/3d-models/macbook-pro-14-2021-silver-space-black-9570218619514f0988a0d25a16137939) | CC-BY, free |
| Yamaha URX44 | none exact; look-alike [Steinberg UR24C, Sketchfab](https://sketchfab.com/3d-models/steinberg-ur24c-8bb2057e6018490eb80f38b92f7e7a3f) | CC-BY, free |
| Stream Deck + | official CAD (STEP) on the [Elgato Marketplace](https://marketplace.elgato.com/product/render-asset-stream-deck-afa64cad-a62d-4962-be36-aa811310411c); or [BlendSwap](https://www.blendswap.com/blend/31841) | Elgato terms / CC-BY 4.0, free |
| 75% keyboard | [Keyboard 75%, kennypang, Sketchfab](https://sketchfab.com/3d-models/keyboard-75-d859eb1b182d46dbad4e1cdefd8255b4) (light) or [Keychron Q1 Pro](https://sketchfab.com/3d-models/keychron-q1-pro-f8b6d0b2812c4e31b3d9b999510a4545) (592k tris, decimate) | CC-BY, free |
| MX Master 3S | [CGTrader](https://www.cgtrader.com/3d-models/electronics/computer/wireless-mouse-logitech-mx-master-3s-pale-gray) (modeled) or [Sketchfab scan](https://sketchfab.com/3d-models/mouse-logitech-mx-master-3s-white-dc82de97cbe64c6a8deae3328208c984) | $27.20 / CC-BY free |
| CalDigit TS3 Plus | none; procedural model uses the official 131 x 40 x 98.4 mm | |
| Focal Shape Twin | [CGTrader, spastor92](https://www.cgtrader.com/3d-models/electronics/audio/focal-shape-twin-studio-audio-speaker) (exact, 276 MB .blend) | Royalty free, $17.40 |
| Hue Play bar | none; procedural model | |
