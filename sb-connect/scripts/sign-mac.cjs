// Developer ID signing hook for electron-builder (mac.sign).
// The login keychain can hold several certificates with the same name, so the
// identity is chosen by its SHA-1 hash in SB_MAC_SIGN_IDENTITY.
// The DAW plug-ins (VST3 bundle and Audio Unit) are signed as whole bundles first,
// with hardened runtime and a secure timestamp, then skipped by the app signer so
// their bundle seals stay intact for notarisation and for DAW loading.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {signAsync} = require('@electron/osx-sign');

const PLUGINS = ['SBConnectBridge.vst3', 'SBConnectAudio.component'];

module.exports = async function sign(configuration) {
  const identity = process.env.SB_MAC_SIGN_IDENTITY;
  if (!identity || !/^[0-9A-F]{40}$/i.test(identity)) throw Error('Set SB_MAC_SIGN_IDENTITY to the 40-character SHA-1 of a Developer ID Application certificate.');
  const bridge = path.join(configuration.app, 'Contents', 'Resources', 'sb-connect', 'bridge');
  const bundles = PLUGINS.map(name => path.join(bridge, name)).filter(file => fs.existsSync(file));
  for (const bundle of bundles) {
    execFileSync('codesign', ['--force', '--options', 'runtime', '--timestamp', '--sign', identity, bundle], {stdio: 'inherit'});
    execFileSync('codesign', ['--verify', '--deep', '--strict', bundle], {stdio: 'inherit'});
  }
  const previousIgnore = configuration.ignore;
  await signAsync({
    ...configuration,
    identity,
    identityValidation: false,
    ignore: file => bundles.some(bundle => file === bundle || file.startsWith(bundle + path.sep)) || (typeof previousIgnore === 'function' && previousIgnore(file))
  });
};
