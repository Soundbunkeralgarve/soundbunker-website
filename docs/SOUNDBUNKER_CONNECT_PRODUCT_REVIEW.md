# SoundBunker Connect product review — 7 December 2026

The product should feel like a creative studio, not an audio-routing utility. One engineer directs the session. Singers, writers and musicians join by link, move between spaces, contribute live audio and words, and keep the work together. The engineer’s private computer and unrelated projects must remain inaccessible.

## Research and product choices

| Source | Verified observation | Decision for Connect |
| --- | --- | --- |
| [Muse](https://musesessions.co/) | Combines remote audio/MIDI, video/screen work, plugins and file exchange. Its download bundles plugins and drivers. | Put join, sound check and named channels before advanced settings. Do not claim driver-free universal routing. |
| [Muse plans](https://musesessions.co/plans) | Free sessions have time/participant limits. A Pro host’s guests share its access. Current prices were not exposed in the retrieved live page; older indexed prices conflict with newer plan limits. | A host-pays/guests-free model is the sensible initial commercial direction. Do not publish a price based on stale search snippets. |
| [SonoBus](https://www.sonobus.net/) | Free, configurable peer audio and plugins; its own guidance emphasizes headphones and wired connections. | Cost alone is not differentiation. Reduce setup friction and explain the exact settings. |
| [Audiomovers LISTENTO](https://audiomovers.com/listento/) | Offers high-resolution remote audio and adjustable latency; official material includes MIDI streaming. | Keep professional audio quality central and separate it from communication audio. |

These are product decisions inferred from the sources, not claims that the current beta is easier or better than those products. Validate that with new-user tests.

## Quality and cost

The first supported performance target is uncompressed 24-bit / 48 kHz PCM. Known sample values must survive transport and WAV writing unchanged. A higher-resolution file container does not improve the source ADC. Network gaps must be visible, and local originals must remain available. Internet delay and remote timeline alignment must be measured, not hidden.

A mono stream is 0.5184 GB/hour of raw PCM payload; stereo is 1.0368 GB/hour per delivered copy. Video, protocol overhead and multiple recipients add traffic. These are engineering calculations, not a billing forecast.

[Cloudflare’s current Realtime pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) states a shared 1,000 GB monthly free allowance for SFU/TURN and $0.05/GB of egress after that. No account or billable service has been provisioned. Measure actual relay traffic before setting a low-price plan; do not promise unlimited expensive relay traffic at a fixed cheap price.

## Commercial readiness gates

- New users can install, join and pass the sound check without an engineer explaining routing jargon. Target under three minutes; this is a target, not a verified result.
- Real Cubase 14 and Logic tests with physical Mac/Windows interfaces, mic and guitar inputs, headphones, MIDI and eight incoming outputs.
- Confirm backing+click cue and mix-minus routing, no delayed self-return, correct talkback isolation and private-space audience boundaries.
- Twenty-minute and two-hour WAN tests, including packet loss, constrained upload and relay-only networks. Recover clean originals after a dropped connection.
- Measure recording offsets and drift against the DAW timeline. Automatic sample-accurate overdub compensation remains unimplemented.
- Signed/notarized installers, a signed update channel, recoverable take files and diagnostic reports that omit credentials and project contents.
- Tenant-specific Dropbox consent/storage, public host entitlements, payments, fair usage and support. Current beta rooms are created by SoundBunker administrators.
- Pro Tools native AAX requires publisher SDK access and PACE signing. [Avid’s official process](https://developer.avid.com/aax/) is a separate release requirement; no native AAX build is included.

## What the current build has verified locally

Exact 24-bit sample preservation from encoded PCM into WAV, independent named multitrack files with aligned gaps, concurrent lyric convergence, membership/source permissions and guarded native MIDI. The VST3 build exposes four units, including eight-output Session and Send, and passed 188 Steinberg validator tests on Linux. Mac/Windows packaging and live PCM smoke checks are run in CI; inspect the actual run before declaring installers ready. Hardware/DAW/WAN validation is still required.
