# SoundBunker installer release verification — 14 December 2026

## Result

The live SoundBunker catalogue was updated from 1.0.3 to the latest published stable release, 1.0.4, for Armoury, Nuclear, Napalm, Shrapnel, Fallout, Sentinel and Complete. These releases were published on 7 December 2026 in the official SoundBunker-Downloads repository. No development branch or unversioned latest URL was used.

All 14 installer files were downloaded and their SHA-256 hashes and byte sizes matched the published GitHub release assets. The seven catalogue rows were changed in one transaction after locking the target rows and matching their previous version and exact URLs. A readback confirmed all 14 configured targets and all seven version fields. Only installer URLs, release version and the update timestamp changed. Prices, sales status, names, inclusions, seat counts and licences were unchanged. The public products API subsequently returned 1.0.4 for all seven released installer products.

The 3-Pack is a licence selection and continues delivering its chosen individual products; it has no separate installer. RECON remains inactive with no download URLs.

## Verification limits

macOS packages were inspected without installing or executing their contents. Every embedded application, AU and VST3 Info.plist reports 1.0.4. Complete contains 47 application/plugin bundles; the individual packages match the corresponding Complete executable bytes. The real Mach-O executables inspected are universal x86_64/arm64. All seven PKG containers include an installer signature, but Apple certificate trust, stapled notarisation and Gatekeeper acceptance were not evaluated on macOS.

Windows installer file size, checksum and PE ProductVersion 1.0.4 were verified without executing the installers. The payloads were safely decompressed and every extracted file matched its Inno Setup manifest SHA-256. Armoury contains 11 VST3 plugins and 11 standalone applications; Nuclear, Napalm, Shrapnel and Fallout each contain VST3 and standalone formats. Their internal AMD64 binaries and VST3 module metadata report 1.0.4. Sentinel contains only its AMD64 VST3 plugin, also 1.0.4. Complete embeds six individual setup EXEs, each byte-for-byte identical to the corresponding verified 1.0.4 release asset.

The Windows EXE wrappers and inspected payload binaries have no embedded Authenticode signature; external catalogue signatures were not evaluated. This audit does not replace a clean macOS/Windows installation, DAW scan, project compatibility or audio processing test.

Sentinel’s macOS package contains AU and VST3 formats; its Windows package contains VST3 only. Neither includes a standalone application. The other single-product macOS packages contain standalone, AU and VST3 formats; Armoury contains 11 of each.

## Pinned files and verified SHA-256

| Product | Platform | Installer | Bytes | SHA-256 |
|---|---|---|---:|---|
| Armoury | macOS | [SoundBunker-Armoury-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/armoury-1.0.4/SoundBunker-Armoury-1.0.4-macOS.pkg) | 317343387 | `1b3bc5e8c12b4720173674adbfd997568b6bf3bef8116332813211ca5af907f6` |
| Armoury | Windows x64 | [SoundBunker-Armoury-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/armoury-1.0.4/SoundBunker-Armoury-1.0.4-Windows-x64-Setup.exe) | 76006749 | `a375e3085c28d44933c9776b1aca95cb3de86e408179f0dd38482c7bfab3c3e5` |
| Nuclear | macOS | [NUCLEAR-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/nuclear-1.0.4/NUCLEAR-1.0.4-macOS.pkg) | 12902098 | `9bd87c05bb63083462480e40871c0a269f670ce074ddff967874fec49ca57664` |
| Nuclear | Windows x64 | [NUCLEAR-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/nuclear-1.0.4/NUCLEAR-1.0.4-Windows-x64-Setup.exe) | 5176090 | `c46ae34be11c117788619b3e50498797fda7352f10da77d0cc95f37ca7910a3d` |
| Napalm | macOS | [NAPALM-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/napalm-1.0.4/NAPALM-1.0.4-macOS.pkg) | 34838718 | `a782474e00dee63546b0a5475e3addfaae2781a93d257028ed3fb70bb00c63b3` |
| Napalm | Windows x64 | [NAPALM-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/napalm-1.0.4/NAPALM-1.0.4-Windows-x64-Setup.exe) | 6797588 | `35f99545bd8517f92f2dfc828df52b38a0c38b48ae269193c1cb5a25edf8ed34` |
| Shrapnel | macOS | [SHRAPNEL-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/shrapnel-1.0.4/SHRAPNEL-1.0.4-macOS.pkg) | 24489866 | `36d20d9ebbf37af84a7c179c1e17c2e608bd32e1cc0607ab099e52ff53a49104` |
| Shrapnel | Windows x64 | [SHRAPNEL-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/shrapnel-1.0.4/SHRAPNEL-1.0.4-Windows-x64-Setup.exe) | 5961152 | `a1081efa48c6644e25c8817ea83cdd9ae958368d60ae0fcd4e90474b567d7755` |
| Fallout | macOS | [FALLOUT-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/fallout-1.0.4/FALLOUT-1.0.4-macOS.pkg) | 17416556 | `fc82f8ccc685e7c3681235980a46b1de7064dd1c5c9d8785dd8c60a2010f5ec6` |
| Fallout | Windows x64 | [FALLOUT-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/fallout-1.0.4/FALLOUT-1.0.4-Windows-x64-Setup.exe) | 5875379 | `f2001f8c33c185fa1076ae8c61579d580dce06a6f0a35c7d102a94137f78c6d2` |
| Sentinel | macOS | [SENTINEL-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/sentinel-1.0.4/SENTINEL-1.0.4-macOS.pkg) | 18938848 | `47bf103feda0f2c31c2c7d2c683b341e61ade09fdf389b0df792962cca5ad4b4` |
| Sentinel | Windows x64 | [SENTINEL-1.0.4-Windows-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/sentinel-1.0.4/SENTINEL-1.0.4-Windows-Setup.exe) | 5196389 | `c4194214e6027208c75b79f6773f287a28dec2cc0a669169dc175c808e96f981` |
| Complete | macOS | [SoundBunker-Complete-1.0.4-macOS.pkg](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/complete-1.0.4/SoundBunker-Complete-1.0.4-macOS.pkg) | 425833531 | `26d7989d0aaf572b62673da7df37bbf8740602f69dcfc3490315fd101c72ed82` |
| Complete | Windows x64 | [SoundBunker-Complete-1.0.4-Windows-x64-Setup.exe](https://github.com/Soundbunkeralgarve/SoundBunker-Downloads/releases/download/complete-1.0.4/SoundBunker-Complete-1.0.4-Windows-x64-Setup.exe) | 78295122 | `f393dcc10532c7170beaa442c55b49bed84bbdd209f0dc7a43d17afa678e4fcb` |

## Rerun protection

`SUPABASE_PLUGIN_LICENCES.sql` now seeds the verified 1.0.4 URLs and version metadata. Its numeric version guard updates older/current releases while preserving newer versions and nonstandard version labels. An isolated Postgres-compatible check exercised an upgrade from 1.0.3, correction of current 1.0.4 links, preservation of 1.0.5 and preservation of an unknown future prerelease label.

## Delivery path

Existing signed client-area and email URLs continue using `/download/<product>/<mac|windows>`. The licence endpoint resolves the product’s current catalogue URL at request time, so previously issued valid links use the updated installer targets. Authentication and signed-link validation were not changed. Target downloads and live catalogue/API state were verified; a live authenticated download from every client account was not performed.

## Prior release / rollback reference

Before the update, all seven installer products used version 1.0.3 and the matching `*-1.0.3` tags in the same repository. Complete used the old basename `SB-COMPLETE-1.0.3`; Armoury used `SoundBunker-Armoury-1.0.3`; the other individual product basenames were unchanged. Catalogue snapshots before and after the transaction were retained during the task.

The audit deliberately did not rebuild or replace the released assets. No licence keys, customer data or credentials are included here.
