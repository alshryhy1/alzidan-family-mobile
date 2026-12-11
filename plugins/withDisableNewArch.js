/**
 * Keep New Architecture off across `expo prebuild` / EAS so Info.plist and
 * Podfile.properties.json are not flipped back to Expo 56's default (on).
 */
const { createRunOncePlugin, withInfoPlist, withPodfileProperties } = require('expo/config-plugins');

function withDisableNewArch(config) {
  config.newArchEnabled = false;
  if (config.ios) config.ios.newArchEnabled = false;
  if (config.android) config.android.newArchEnabled = false;

  config = withInfoPlist(config, (mod) => {
    mod.modResults.RCTNewArchEnabled = false;
    return mod;
  });

  config = withPodfileProperties(config, (mod) => {
    mod.modResults.newArchEnabled = 'false';
    return mod;
  });

  return config;
}

module.exports = createRunOncePlugin(withDisableNewArch, 'withDisableNewArch', '1.0.0');
