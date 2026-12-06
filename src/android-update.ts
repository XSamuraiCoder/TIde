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
const INSTALLER_PREF = "tide-pref-ios-installer";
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
    if (IOS_APP) {
      // The sideloading apps install from a link: AltStore, SideStore and LiveContainer each open their own
      // scheme with the IPA's address, download it and replace TIde, with no file to find and open.
      const { pick } = await import("./ext-ui");
      let last = "";
      try { last = localStorage.getItem(INSTALLER_PREF) ?? ""; } catch { /* storage unavailable */ }
      const link = encodeURIComponent(apk.browser_download_url);
      const choices = [
        { label: "AltStore", detail: "Installs it over this app", value: `altstore://install?url=${link}`, id: "altstore" },
        { label: "SideStore", detail: "Installs it over this app", value: `sidestore://install?url=${link}`, id: "sidestore" },
        { label: "LiveContainer", detail: "Adds it to LiveContainer", value: `livecontainer://install?url=${link}`, id: "livecontainer" },
        { label: "Download the file", detail: "Open it in a sideloading app yourself", value: apk.browser_download_url, id: "file" },
      ].sort((x, y) => Number(y.id === last) - Number(x.id === last));
      const chosen = await pick(choices, { title: `TIde ${version} is available (you have ${current}). Install with:` });
      if (chosen === undefined) {
        try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ }
        return;
      }
      const picked = choices.find((c) => c.value === chosen)!;
      try { localStorage.setItem(INSTALLER_PREF, picked.id); } catch { /* storage unavailable */ }
      await openUrl(String(chosen));
      report(picked.id === "file" ? `Downloading TIde ${version}: open the file in AltStore, Sideloadly or LiveContainer.` : `Opening ${picked.label} to install TIde ${version}. If it doesn't open, install ${picked.label} first, or choose "Download the file".`);
      return;
    }
    const yes = await ask(`TIde ${version} is available (you have ${current}). Download and install it now? It keeps your projects.`, {
      title: "Update TIde",
      okLabel: "Download",
      cancelLabel: "Not now",
    });
    if (yes) {
      // The app's own installer (MainActivity, see build.yml) downloads it and opens Android's installer; a
      // browser download is the fallback.
      const updater = (window as unknown as { TideUpdater?: { install(url: string): void } }).TideUpdater;
      if (updater) {
        updater.install(apk.browser_download_url);
        report(`Downloading TIde ${version}: Android will ask to install it.`);
      } else {
        await openUrl(apk.browser_download_url);
        report(`Downloading TIde ${version}: open it from your notifications or Downloads to install.`);
      }
    } else {
      try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ }
    }
  } catch (err) {
    if (!quiet) report(`Could not check for updates: ${err}`);
  }
}
