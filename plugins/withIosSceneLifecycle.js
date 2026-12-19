/**
 * iOS 27 will not launch an app built with the iOS 27 SDK unless Info.plist
 * declares a scene manifest. EAS builds this committed ios/ folder, and a
 * later prebuild must not drop the manifest again.
 */
const { createRunOncePlugin, withInfoPlist } = require('expo/config-plugins');

function withIosSceneLifecycle(config) {
  return withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return mod;
  });
}

module.exports = createRunOncePlugin(withIosSceneLifecycle, 'withIosSceneLifecycle', '1.0.0');
