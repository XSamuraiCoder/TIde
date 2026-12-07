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

interface Release { tag_name: string; body?: string; assets: { name: string; url: string; browser_download_url: string }[] }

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

/** A small dialog that says what the update is doing: text, and a bar when the size is known. */
function progressDialog(title: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "update-dialog";
  dialog.setAttribute("aria-label", title);
  const h = document.createElement("h2"); h.textContent = title;
  const text = document.createElement("p"); text.setAttribute("role", "status"); text.setAttribute("aria-live", "polite");
  const bar = document.createElement("progress"); bar.max = 100; bar.style.width = "100%"; bar.hidden = true;
  const actions = document.createElement("div"); actions.className = "actions";
  const close = document.createElement("button"); close.type = "button"; close.textContent = "Close";
  actions.append(close);
  dialog.append(h, text, bar, actions);
  document.body.append(dialog);
  dialog.showModal();
  let locked = false;
  const api = {
    /** While locked (a download is running) there is no Close button and Escape/Back does nothing. */
    lock(on: boolean) { locked = on; close.hidden = on; },
    say(t: string, percent?: number | null) {
      text.textContent = t;
      bar.hidden = percent == null;
      if (percent != null) bar.value = percent;
    },
    button(label: string, run: () => void, keepOpen = false) {
      const b = document.createElement("button"); b.type = "button"; b.className = "primary"; b.textContent = label;
      b.addEventListener("click", () => { run(); if (keepOpen) b.remove(); else api.close(); });
      actions.prepend(b);
    },
    close() { if (dialog.open) dialog.close(); dialog.remove(); },
  };
  close.addEventListener("click", api.close);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); if (!locked) api.close(); });
  return api;
}

/** Downloads the IPA inside TIde (the API's asset address allows cross-site reads, and redirects to the file) and
 * hands it to the share sheet, which has "Save to Files" and the sideloading apps. Used inside LiveContainer, where
 * opening LiveContainer's own link from the app it is running does nothing. */
async function downloadIpa(asset: { name: string; browser_download_url: string }, dlg: ReturnType<typeof progressDialog>) {
  dlg.lock(true);
  dlg.say("Starting…");
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    // The app downloads it (download_release in lib.rs) while this polls how far it is.
    const timer = setInterval(() => {
      void invoke<[number, number]>("download_progress").then(([done, total]) => {
        dlg.say(total ? `${Math.floor((done / total) * 100)}%: ${megabytes(done)} of ${megabytes(total)}` : megabytes(done), total ? (done / total) * 100 : null);
      }).catch(() => undefined);
    }, 300);
    let bytes: ArrayBuffer;
    try { bytes = await invoke<ArrayBuffer>("download_release", { url: asset.browser_download_url }); } finally { clearInterval(timer); }
    const parts = [bytes];
    const file = new File(parts, asset.name, { type: "application/octet-stream" });
    dlg.lock(false);
    dlg.say("Downloaded. Choose where to put it: save it to Files, then in LiveContainer tap + and pick it to install over this app.", 100);
    dlg.button("Save or share the file", () => {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) void nav.share({ files: [file], title: asset.name }).catch(() => undefined);
      else void openUrl(asset.browser_download_url);
    }, true);
  } catch (err) {
    dlg.lock(false);
    dlg.say(`The download failed: ${err}`);
    dlg.button("Download in the browser", () => void openUrl(asset.browser_download_url));
  }
}

/** Inside LiveContainer: the app unpacks the new IPA over its own folder (install_in_livecontainer in lib.rs), then
 * closes with exit code 0; the next launch from LiveContainer is the new version. If it isn't running from there,
 * or anything fails, it says why and offers the IPA for the share sheet. */
async function installInLiveContainer(asset: { name: string; browser_download_url: string }, dlg: ReturnType<typeof progressDialog>) {
  const { invoke } = await import("@tauri-apps/api/core");
  dlg.lock(true);
  dlg.say("Starting…");
  const timer = setInterval(() => {
    void invoke<[number, number]>("download_progress").then(([done, total]) => {
      dlg.say(total ? `${Math.floor((done / total) * 100)}%: ${megabytes(done)} of ${megabytes(total)}` : megabytes(done), total ? (done / total) * 100 : null);
    }).catch(() => undefined);
  }, 300);
  try {
    await invoke<number>("install_in_livecontainer", { url: asset.browser_download_url });
  } catch (err) {
    clearInterval(timer);
    // Keep the reason on screen (it says where TIde is running from); the file is a button away.
    dlg.lock(false);
    dlg.say(`Couldn't install it in LiveContainer: ${err}`);
    dlg.button("Get the file instead", () => void downloadIpa(asset, dlg), true);
    return;
  }
  clearInterval(timer);
  dlg.say("Installed. TIde is closing: open it again from LiveContainer.", 100);
  setTimeout(() => void invoke("quit_app"), 2000);
}

const megabytes = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

/** Checks for a newer release. On start-up (`quiet`) it says nothing unless one is found and skips a declined version. */
export async function checkAndroidUpdate(report: (text: string) => void, quiet = false, force = false): Promise<void> {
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
    if (!apk || (!force && !newer(version, current))) {
      if (!quiet) report(`TIde ${current} is up to date.`);
      return;
    }
    let skipped: string | null = null;
    try { skipped = localStorage.getItem(SKIP_PREF); } catch { /* storage unavailable */ }
    if (quiet && !force && skipped === version) return;
    if (IOS_APP) {
      // The sideloading apps install from a link: AltStore, SideStore and LiveContainer each open their own
      // scheme with the IPA's address, download it and replace TIde, with no file to find and open.
      const { pick } = await import("./ext-ui");
      const { invoke } = await import("@tauri-apps/api/core");
      const link = encodeURIComponent(apk.browser_download_url);
      const schemes: Record<string, [label: string, url: string]> = {
        altstore: ["AltStore", `altstore://install?url=${link}`],
        sidestore: ["SideStore", `sidestore://install?url=${link}`],
        livecontainer: ["LiveContainer", `livecontainer://install?url=${link}`],
      };
      // Which one installed TIde, if it can tell (see ios_sideloader in lib.rs), else the one used last.
      let which = await invoke<string>("ios_sideloader").catch(() => "");
      let remembered = "";
      try { remembered = localStorage.getItem(INSTALLER_PREF) ?? ""; } catch { /* storage unavailable */ }
      if (!schemes[which]) which = schemes[remembered] ? remembered : "";
      let chosenUrl: string;
      if (which) {
        const go = await ask(`TIde ${version} is available (you have ${current}). Install it with ${schemes[which][0]}, which this app was installed with?`, {
          title: "Update TIde", okLabel: `Update with ${schemes[which][0]}`, cancelLabel: "Not now",
        });
        if (!go) { try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ } return; }
        chosenUrl = schemes[which][1];
      } else {
        const choices = [
          ...Object.entries(schemes).map(([id, [label, url]]) => ({ label, detail: "Installs it over this app", value: url, id })),
          { label: "Download the file", detail: "Open it in a sideloading app yourself", value: apk.browser_download_url, id: "file" },
        ];
        const chosen = await pick(choices, { title: `TIde ${version} is available (you have ${current}). Install with:` });
        if (chosen === undefined) { try { localStorage.setItem(SKIP_PREF, version); } catch { /* storage unavailable */ } return; }
        which = choices.find((c) => c.value === chosen)!.id;
        chosenUrl = String(chosen);
      }
      try { localStorage.setItem(INSTALLER_PREF, which); } catch { /* storage unavailable */ }
      const label = schemes[which]?.[0] ?? "the browser";
      const dlg = progressDialog(`Updating to TIde ${version}`);
      if (which === "livecontainer") { await installInLiveContainer(apk, dlg); return; }
      dlg.say(which === "file" ? "Downloading the file. Open it in AltStore, Sideloadly or LiveContainer to install it." : `Opening ${label}. It downloads and installs TIde ${version}; come back when it's done.`);
      await openUrl(chosenUrl).catch((err) => {
        dlg.say(`Couldn't open ${label}: ${err}. Is it installed? You can download the file instead.`);
        dlg.button("Download the file", () => void openUrl(apk.browser_download_url));
      });
      // The downloaded file lands in the Files app (Downloads), where AltStore, SideStore and LiveContainer can open it.
      if (which === "file") dlg.button("Open the Files app", () => void openUrl("shareddocuments://"));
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
      const updater = (window as unknown as { TideUpdater?: { install(url: string, anyNetwork: boolean): void; status(): string } }).TideUpdater;
      if (updater) {
        const dlg = progressDialog(`Downloading TIde ${version}`);
        const start = (anyNetwork: boolean) => {
          dlg.say("Starting…");
          dlg.lock(true);
          updater.install(apk.browser_download_url, anyNetwork);
          // The app downloads it (MainActivity.kt) and reports "state|bytes done|bytes in all|problem", then opens
          // Android's installer, which replaces this app.
          const timer = setInterval(() => {
            const [state, done, total, problem] = updater.status().split("|");
            const d = Number(done), t = Number(total);
            if (state === "downloading") { dlg.say(t > 0 ? `${Math.floor((d / t) * 100)}%: ${megabytes(d)} of ${megabytes(t)}` : megabytes(d), t > 0 ? (d / t) * 100 : null); return; }
            clearInterval(timer);
            dlg.lock(false);
            if (state === "wifi") {
              dlg.say("Not on Wi-Fi. Connect to Wi-Fi and update again, or use mobile data for this download.");
              dlg.button("Use mobile data", () => start(true), true);
            } else if (state === "ready") dlg.say("Downloaded. Android asks to install it over this app: choose Update.", 100);
            else if (state === "permission") dlg.say("Allow installs from TIde in the settings that opened, then come back and update again.");
            else { dlg.say(`The download failed: ${problem}`); dlg.button("Download in the browser", () => void openUrl(apk.browser_download_url)); }
          }, 300);
        };
        start(false);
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
