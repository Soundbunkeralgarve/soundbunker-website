# Virtual studio — design kit

High-end room imagery, three interface skins and adaptive app layouts for Mac, web, iPhone, Android and iPad. Prepared 14 December 2026 for Claude’s next implementation session. Public product name and logo remain open; the preview uses **Studio · Powered by SoundBunker**.

## Review

Open `review.html` through a static server to switch between real desktop, tablet and phone frame sizes. The responsive app source is in `preview/`. `build-preview.py` also creates one self-contained HTML review file that can be opened locally without a server or external image/font requests.

```bash
python build-preview.py /absolute/path/to/output
```

This produces the full-window `Virtual-Studio-Design-Preview.html`, a `Virtual-Studio-Device-Review.html` comparison viewer and `Virtual-Studio-Design-Kit.zip`. The ZIP includes the room images, fictional participant images, preview source, tokens, design system, asset manifest, generation brief and this README. No dependency installation is needed for the preview. Python 3 is sufficient to generate the portable exports.

## Included

- Four coordinated architectural environments: Control Room, Writing Room, Live Room and Collaboration Lounge. Full images are 1672×941; lighter phone derivatives are 840×473.
- Four 640×480 fictional participant portraits for demonstration camera tiles. These are sample artwork, not live cameras or actual clients.
- Afterhours, Warm Session and Daylight interface presets with reusable colour/spacing/type tokens.
- Adaptive app-style layouts with visible cameras, local camera pinning, room selection, writing workspace, channel desk, local demo chat, guided connection example and engineer-handover states.
- Separate platform rules for full desktop/Mac, touch-first iPad and focused phone participation.

See `DESIGN-SYSTEM.md`, `TOKENS.json` and `ASSETS.json` for integration details. See `GENERATIVE-ASSETS.md` for artwork provenance and prompts. Continue the existing engineering work using `../../docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md` in the repository, or `TECHNICAL-HANDOVER.md` in the exported ZIP.

## Preview boundary

This is an interactive **design preview**. Local buttons and example state help review the experience; they do not capture audio/video, connect users, control a DAW, upload files, save production takes or prove feedback prevention. The preview does not request device permissions or call services. Names, portraits, tracks, chat and meter examples are fictional. Production components must bind to actual authenticated session/media state.

Keep the art as atmosphere behind genuine UI. Printed hardware in the room art is decorative; controls are separate HTML/native components. Never use a portrait to imply a real participant’s camera is live. A skin or room-view change must not alter production permissions or audio routing by itself.

No Mac/phone binaries, iOS/Android project or store submission are included in this design kit. Their implementation and hardware tests remain in the technical handover. This kit establishes the visual and interaction direction across those platforms.
