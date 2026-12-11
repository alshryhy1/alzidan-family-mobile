/**
 * Verifies force-update gate keeps older working installs open unless admin
 * explicitly sets a reachable app_ios_min_* floor.
 */
import assert from 'node:assert/strict';

function parseVersionParts(value) {
  return String(value || '')
    .trim()
    .split(/[.+-]/)
    .map((part) => {
      const n = Number.parseInt(part.replace(/[^0-9].*$/, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

function compareVersions(a, b) {
  const left = parseVersionParts(a);
  const right = parseVersionParts(b);
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const d = (left[i] || 0) - (right[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** Mirror of checkAppStoreGate decision without network/Constants. */
function decideGate({ localVersion, localBuild, storeVersion, remoteVersion, remoteBuild }) {
  const hasRemoteVersion = Boolean(remoteVersion);
  const hasRemoteBuild = Number(remoteBuild || 0) > 0;
  if (!hasRemoteVersion && !hasRemoteBuild) return false;

  if (
    hasRemoteVersion &&
    storeVersion &&
    compareVersions(remoteVersion, storeVersion) > 0
  ) {
    return false;
  }

  if (hasRemoteVersion && localVersion && compareVersions(localVersion, remoteVersion) < 0) {
    return true;
  }
  if (hasRemoteBuild && localBuild > 0 && localBuild < remoteBuild) {
    return true;
  }
  return false;
}

const cases = [
  {
    name: 'no admin floor → old 2.0.3 stays open even if store is 2.0.6',
    input: {
      localVersion: '2.0.3',
      localBuild: 62,
      storeVersion: '2.0.6',
      remoteVersion: '',
      remoteBuild: 0,
    },
    required: false,
  },
  {
    name: 'store newer alone never blocks',
    input: {
      localVersion: '2.0.5',
      localBuild: 78,
      storeVersion: '2.0.6',
      remoteVersion: '',
      remoteBuild: 0,
    },
    required: false,
  },
  {
    name: 'admin floor above store → fail open (no trap)',
    input: {
      localVersion: '2.0.5',
      localBuild: 78,
      storeVersion: '2.0.6',
      remoteVersion: '2.0.9',
      remoteBuild: 0,
    },
    required: false,
  },
  {
    name: 'admin floor reachable → older local blocked',
    input: {
      localVersion: '2.0.3',
      localBuild: 62,
      storeVersion: '2.0.6',
      remoteVersion: '2.0.6',
      remoteBuild: 0,
    },
    required: true,
  },
  {
    name: 'local already on admin floor → open',
    input: {
      localVersion: '2.0.6',
      localBuild: 79,
      storeVersion: '2.0.6',
      remoteVersion: '2.0.6',
      remoteBuild: 79,
    },
    required: false,
  },
];

let failed = 0;
for (const test of cases) {
  const got = decideGate(test.input);
  try {
    assert.equal(got, test.required, test.name);
    console.log(`ok  ${test.name}`);
  } catch (error) {
    failed += 1;
    console.error(`fail ${test.name}: got ${got}, want ${test.required}`);
    console.error(error.message);
  }
}

if (failed) {
  console.error(`\n${failed} gate check(s) failed`);
  process.exit(1);
}
console.log('\napp-store-gate: older installs stay unless admin floor is set');
