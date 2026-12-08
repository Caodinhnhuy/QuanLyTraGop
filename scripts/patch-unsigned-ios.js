const fs = require('fs');
const path = require('path');

const iosDir = path.join(process.cwd(), 'ios');
const podfilePath = path.join(iosDir, 'Podfile');

if (!fs.existsSync(podfilePath)) {
  console.error('ios/Podfile not found');
  process.exit(1);
}

let podfile = fs.readFileSync(podfilePath, 'utf8');
const marker = '# PATCH_UNSIGNED_ESIGN_SIGNING';

if (!podfile.includes(marker)) {
  const hookSnippet = `
  ${marker}
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO'
      config.build_settings['CODE_SIGNING_REQUIRED'] = 'NO'
      config.build_settings['EXPANDED_CODE_SIGN_IDENTITY'] = ''
    end
  end
  if installer.respond_to?(:target_installation_results)
    installer.target_installation_results.pod_target_installation_results.each do |_pod_name, result|
      result.resource_bundle_targets.each do |bundle_target|
        bundle_target.build_configurations.each do |config|
          config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO'
          config.build_settings['CODE_SIGNING_REQUIRED'] = 'NO'
        end
      end
    end
  end
`;

  if (podfile.includes('post_install do |installer|')) {
    podfile = podfile.replace(
      'post_install do |installer|',
      `post_install do |installer|\n${hookSnippet}`
    );
  } else {
    podfile += `\npost_install do |installer|\n${hookSnippet}\nend\n`;
  }

  fs.writeFileSync(podfilePath, podfile, 'utf8');
  console.log('Patched ios/Podfile for unsigned CI build.');
}

// Strip com.apple.developer.applesignin entitlement for ESign compatibility
// (ESign certificates normally lack the Sign in with Apple entitlement).
function walkAndCleanEntitlements(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAndCleanEntitlements(full);
    } else if (entry.name.endsWith('.entitlements')) {
      let xml = fs.readFileSync(full, 'utf8');
      const cleaned = xml.replace(
        /\s*<key>com\.apple\.developer\.applesignin<\/key>\s*<array>[\s\S]*?<\/array>/g,
        ''
      );
      if (cleaned !== xml) {
        fs.writeFileSync(full, cleaned, 'utf8');
        console.log('Cleaned Apple Sign-In entitlement from:', full);
      }
    }
  }
}

walkAndCleanEntitlements(iosDir);
