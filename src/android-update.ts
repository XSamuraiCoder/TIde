// Updating the Android app without the Play Store: asks GitHub for the newest stable release, and
// if it's newer than this app, offers its APK. The APK opens in the phone's browser, which downloads
// it; opening the download installs it over this app (every release is signed with the same key,
// see the Android job in build.yml). The desktop app's updater (updater.ts) doesn't exist on Android.
import { getVersion } from "@tauri-apps/api/app";
import { ask } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

const REPO = "XSamuraiCoder/TIde";
const SKIP_PREF = "tide-pref-skip-update"; // not "tide:", which the browser store treats as a program

interface Release { tag_name: string; body?: string; assets: { name: string; browser_download_url: string }[] }

/** Whether version `a` is newer than `b` ("2.3.1" > "2.3.0"). */
function newer(a: string, b: string): boolean {
  const x = a.split(".").map((n) => parseInt(n, 10) || 0), y = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

/** Checks for a newer release. On start-up (`quiet`) it says nothing unless one is found and skips a declined version. */
export async function checkAndroidUpdate(report: (text: string) => void, quiet = false): Promise<void> {
  if (!quiet) report("Checking for updates…");
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const release = (await res.json()) as Release;
    const version = release.tag_name.replace(/^v/, "");
    const current = await getVersion();
    const apk = release.assets.find((a) => a.name.endsWith("_android.apk"));
    if (!apk || !newer(version, current)) {
      if (!quiet) report(`TIde ${current} is up to date.`);
      return;
    }
    let skipped: string | null = null;
    try { skipped = localStorage.getItem(SKIP_PREF); } catch { /* storage unavailable */ }
    if (quiet && skipped === version) return;
    const yes = await ask(`TIde ${version} is available (you have ${current}). Download it now? Open the download when it finishes to install it over this app.`, {
      title: "Update TIde",
      okLabel: "Download",
      cancelLabel: "Not now",
    });
    if (yes) {
      await openUrl(apk.browser_download_url);
      report(`Downloading TIde ${version}: open it from your notifications or Downloads to install.`);
    } else {
      try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ }
    }
  } catch (err) {
    if (!quiet) report(`Could not check for updates: ${err}`);
  }
}
