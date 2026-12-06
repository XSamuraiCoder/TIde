// Updating the Android app without the Play Store (and the iPhone app, which has no App Store either): asks GitHub for the newest stable release (or, on the
// Nightly channel, the rolling "latest" build), and if it's newer than this app, offers its APK. The APK opens in the phone's browser, which downloads
// it; opening the download installs it over this app (every release is signed with the same key,
// see the Android job in build.yml). The desktop app's updater (updater.ts) doesn't exist on Android.
import { getVersion } from "@tauri-apps/api/app";
import { ask } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { settings } from "./settings";
import { IOS_APP } from "./platform";

const REPO = "XSamuraiCoder/TIde";
const SKIP_PREF = "tide-pref-skip-update"; // not "tide:", which the browser store treats as a program

interface Release { tag_name: string; body?: string; assets: { name: string; browser_download_url: string }[] }

/** Whether version `a` is newer than `b`: "2.3.1" > "2.3.0", and 2.4.0 > 2.4.0-120 (a nightly is below its release) > 2.4.0-119. */
function newer(a: string, b: string): boolean {
  const [ma, pa] = a.split("-"), [mb, pb] = b.split("-");
  const x = ma.split(".").map((n) => parseInt(n, 10) || 0), y = mb.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0;
  }
  if (pa === undefined || pb === undefined) return pa === undefined && pb !== undefined;
  return (parseInt(pa, 10) || 0) > (parseInt(pb, 10) || 0);
}

/** Checks for a newer release. On start-up (`quiet`) it says nothing unless one is found and skips a declined version. */
export async function checkAndroidUpdate(report: (text: string) => void, quiet = false): Promise<void> {
  if (!quiet) report("Checking for updates…");
  try {
    const nightly = settings().updateChannel === "nightly";
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/${nightly ? "tags/latest" : "latest"}`, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const release = (await res.json()) as Release;
    const kind = IOS_APP ? "ios.ipa" : "android.apk";
    const apk = release.assets.find((a) => a.name.endsWith(`_${kind}`));
    // The rolling release is tagged "latest": its version is in the APK's name (TIde_2.4.0-124_android.apk).
    const version = nightly ? (apk?.name.match(/^TIde_(.+)_(?:android\.apk|ios\.ipa)$/)?.[1] ?? "0") : release.tag_name.replace(/^v/, "");
    const current = await getVersion();
    if (!apk || !newer(version, current)) {
      if (!quiet) report(`TIde ${current} is up to date.`);
      return;
    }
    let skipped: string | null = null;
    try { skipped = localStorage.getItem(SKIP_PREF); } catch { /* storage unavailable */ }
    if (quiet && skipped === version) return;
    const yes = await ask(IOS_APP
      ? `TIde ${version} is available (you have ${current}). Download it now? Open the downloaded file in AltStore or Sideloadly to install it over this app.`
      : `TIde ${version} is available (you have ${current}). Download it now? Open the download when it finishes to install it over this app.`, {
      title: "Update TIde",
      okLabel: "Download",
      cancelLabel: "Not now",
    });
    if (yes) {
      await openUrl(apk.browser_download_url);
      report(IOS_APP ? `Downloading TIde ${version}: open the file in AltStore or Sideloadly to install it.` : `Downloading TIde ${version}: open it from your notifications or Downloads to install.`);
    } else {
      try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ }
    }
  } catch (err) {
    if (!quiet) report(`Could not check for updates: ${err}`);
  }
}
