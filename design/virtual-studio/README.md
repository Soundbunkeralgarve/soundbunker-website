# Tactile virtual studio — current design kit

The current direction opens into a realistic, plush virtual studio: a full-room environment, four mounted camera monitors and a continuous physical mixing console. Walnut cheeks, charcoal brushed metal, padded leather, long faders, rotary controls, illuminated switches and an inset master/transport section are the interface.

Steven approved the realistic concept in `concepts/tactile-studio-direction.webp` on 14 December 2026. Public product name/logo remain open; the small endorsement is **Powered by SoundBunker**. The earlier generic sidebar/card composition is superseded. Its source is retained under `preview/` for reference; **start with `tactile-preview/`**.

## Open and export

Open `review-tactile.html` through a static server to compare actual desktop, tablet and phone frame sizes. The app source is `tactile-preview/index.html`, `styles.css` and `preview.js`. Produce portable, self-contained files with Python 3 and no dependency installation:

```bash
python build-tactile-preview.py /absolute/path/to/output
```

This produces:

- `Tactile-Studio-Preview.html` — the full-window interactive studio design.
- `Tactile-Studio-Device-Review.html` — Mac/web, iPad and phone layout comparison.
- `Tactile-Studio-Claude-Kit.zip` — artwork, textures, concept, source, design specifications, guided routing requirements, tokens and technical handover.

## Current experience

- Four coordinated environments: Control Room, Writing Room, Live Room and a writing/step-out Lounge. Room art remains edge-to-edge rather than a banner inside a page.
- Four prominent camera monitors, expandable fictional views and truthful camera-off placeholders. Demo identities are Alex, Maya, Nia and Jonah.
- Independent channel strips, faders, pan controls, arm/mute/solo keys, master/headphone controls, talkback and substantial transport/Stop audio keys. Phone banks preserve touch-sized controls.
- Integrated studio displays for chat, writing, takes, people/control handover and the connection walkthrough.
- A guided mic-input-to-lead-channel path, optional two-screen session/DAW arrangement, DAW-specific routing profiles and clear sound-check/return-route prompts.
- A lounge flow for stepping out of the main session, writing and returning. Production isolation is a separate required engineering capability.

See `TACTILE-DIRECTION.md` for the approved visual hierarchy, `TOKENS-TACTILE.json` for the current palette/material tokens, `ROUTING-EXPERIENCE.md` for setup and host-profile requirements, and `QA-TACTILE.md` for actual verification. `DESIGN-SYSTEM.md` retains general platform/state contracts but its earlier three appearance presets and page layout are not the current composition.

## Assets

The four architectural masters are 1672×941; phone derivatives are 840×473. Four 640×480 fictional portraits demonstrate camera tiles. Two 768px material textures add metal/leather detail. `ASSETS.json` records dimensions, bytes and SHA-256; `GENERATIVE-ASSETS.md` records provenance and prompts. Artwork depicts imaginary rooms and fictional people, not the actual private studio or clients.

Keep actual controls and text in HTML/native components. The concept image is art direction, not a clickable screenshot or proof of native functionality. Use the same clear controls with adapted camera/desk arrangements on Mac, web, iPad and phones.

## Design preview and engineering

This is a local interactive design prototype. It does not access cameras/microphones, authenticate users, connect rooms, upload files, capture production takes or operate a remote DAW. Its people, recordings, meter examples, chat and room state are fictional. Device choices and routing acknowledgements are examples, not real hardware tests.

Continue the live implementation using `../../docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md` in the repository or `TECHNICAL-HANDOVER.md` in the exported ZIP. The Mac AU failure, missing TURN configuration, real multitrack/chat/breakout implementation and physical DAW/network/native-device acceptance remain required. DAW guides must identify supported and unverified paths; “any DAW” is a guided compatibility goal, not an already-tested universal claim.
