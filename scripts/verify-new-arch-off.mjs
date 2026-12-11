/**
 * New Architecture must stay off: Expo 56 defaults it on, and that path
 * is the likely native launch crash on latest iOS.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function readJson(rel) {
  return JSON.parse(read(rel));
}

const app = readJson('app.json');
assert.equal(app.expo.newArchEnabled, false, 'app.json expo.newArchEnabled');

const podProps = readJson('ios/Podfile.properties.json');
assert.equal(String(podProps.newArchEnabled), 'false', 'ios/Podfile.properties.json newArchEnabled');

const podfile = read('ios/Podfile');
assert.match(
  podfile,
  /ENV\['RCT_NEW_ARCH_ENABLED'\]\s*=\s*'0'/,
  'ios/Podfile must force RCT_NEW_ARCH_ENABLED=0',
);

const appPlist = read('ios/aaelhalzydan/Info.plist');
assert.match(
  appPlist,
  /<key>RCTNewArchEnabled<\/key>\s*<false\/>/,
  'main Info.plist RCTNewArchEnabled must be false',
);

const plugins = app.expo.plugins || [];
const hasPlugin = plugins.some(
  (entry) =>
    entry === './plugins/withDisableNewArch' ||
    (Array.isArray(entry) && entry[0] === './plugins/withDisableNewArch'),
);
assert.equal(hasPlugin, true, 'app.json plugins includes withDisableNewArch');

assert.equal(String(app.expo.ios.buildNumber), '83', 'ios.buildNumber 83 for resubmission');

console.log('ok  new architecture disabled; buildNumber 83');
