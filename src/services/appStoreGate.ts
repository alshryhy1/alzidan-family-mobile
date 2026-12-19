import Constants from 'expo-constants';

import { selectPublicRows } from './supabase';

const BUNDLE_ID = 'com.alzidan.family2';
const FALLBACK_STORE_URL = 'https://apps.apple.com/sa/app/id6797335229';
const LOOKUP_URLS = [
  `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&country=sa`,
  `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&country=us`,
];

export type AppStoreGateResult = {
  required: boolean;
  storeUrl: string;
};

type SettingRow = { key?: string; value?: string | null };

function parseVersionParts(value: string) {
  return String(value || '')
    .trim()
    .split(/[.+-]/)
    .map((part) => {
      const n = Number.parseInt(part.replace(/[^0-9].*$/, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

export function compareVersions(a: string, b: string) {
  const left = parseVersionParts(a);
  const right = parseVersionParts(b);
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const d = (left[i] || 0) - (right[i] || 0);
    if (d) return d;
  }
  return 0;
}

export function localAppVersion() {
  return String(
    Constants.nativeApplicationVersion || Constants.expoConfig?.version || '',
  ).trim();
}

export function localAppBuild() {
  const raw = String(
    Constants.nativeBuildVersion || Constants.expoConfig?.ios?.buildNumber || '',
  ).trim();
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : 0;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

async function fetchStoreListingAt(url: string): Promise<{ version: string; storeUrl: string } | null> {
  try {
    const res = await withTimeout(fetch(url), 8000);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{ version?: string; trackViewUrl?: string }>;
    };
    const row = Array.isArray(data?.results) ? data.results[0] : null;
    const version = String(row?.version || '').trim();
    if (!version) return null;
    return {
      version,
      storeUrl: String(row?.trackViewUrl || '').trim() || FALLBACK_STORE_URL,
    };
  } catch {
    return null;
  }
}

async function fetchStoreListing(): Promise<{ version: string; storeUrl: string } | null> {
  const rows = await Promise.all(LOOKUP_URLS.map((url) => fetchStoreListingAt(url)));
  let best: { version: string; storeUrl: string } | null = null;
  for (const row of rows) {
    if (!row) continue;
    if (!best || compareVersions(row.version, best.version) > 0) best = row;
  }
  return best;
}

async function fetchRemoteMinimum(): Promise<{ version: string; build: number; storeUrl: string }> {
  const empty = { version: '', build: 0, storeUrl: '' };
  try {
    const rows = await withTimeout(
      selectPublicRows<SettingRow>(
        'site_settings?select=key,value&key=in.(app_ios_min_version,app_ios_min_build,app_store_url)',
      ),
      8000,
    );
    const map: Record<string, string> = {};
    (rows || []).forEach((row) => {
      const key = String(row?.key || '').trim();
      if (!key) return;
      map[key] = row?.value == null ? '' : String(row.value).trim();
    });
    const build = Number.parseInt(map.app_ios_min_build || '', 10);
    return {
      version: map.app_ios_min_version || '',
      build: Number.isFinite(build) ? build : 0,
      storeUrl: map.app_store_url || '',
    };
  } catch {
    return empty;
  }
}

/**
 * Fail-open by default so working older installs keep opening.
 * Do NOT auto-block just because the App Store has a newer marketing version.
 * Block only when admin explicitly sets app_ios_min_* AND that minimum is
 * actually available on the store (otherwise users get stuck).
 */
export async function checkAppStoreGate(): Promise<AppStoreGateResult> {
  if (__DEV__) {
    return { required: false, storeUrl: FALLBACK_STORE_URL };
  }
  const localVersion = localAppVersion();
  const localBuild = localAppBuild();
  const [store, remote] = await Promise.all([fetchStoreListing(), fetchRemoteMinimum()]);
  const storeUrl = remote.storeUrl || store?.storeUrl || FALLBACK_STORE_URL;

  const hasRemoteVersion = Boolean(remote.version);
  const hasRemoteBuild = remote.build > 0;
  if (!hasRemoteVersion && !hasRemoteBuild) {
    return { required: false, storeUrl };
  }

  if (
    hasRemoteVersion &&
    store?.version &&
    compareVersions(remote.version, store.version) > 0
  ) {
    // Admin asked for a version the store cannot deliver yet.
    return { required: false, storeUrl };
  }

  if (hasRemoteVersion && localVersion && compareVersions(localVersion, remote.version) < 0) {
    return { required: true, storeUrl };
  }
  if (hasRemoteBuild && localBuild > 0 && localBuild < remote.build) {
    return { required: true, storeUrl };
  }
  return { required: false, storeUrl };
}
