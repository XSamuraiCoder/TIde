// Where TIde is running.
// - The desktop app (Windows, macOS, Linux): the Tauri shell with its Rust commands (files, git,
//   shells, toolchain, USB).
// - The Android app (the APK): the same Tauri shell, but without those commands (a phone has no
//   shell, git or native toolchain, and no libusb). It runs as the web version does: files in the
//   app's own storage (webfs.ts), the WebAssembly toolchain, the built-in emulators.
// - A browser: the web version.
// So "the desktop app" is Tauri on anything but Android; everything else takes the browser's paths.

/** TIde as the Android app, or a page in an Android browser. */
export const ANDROID = /Android/i.test(navigator.userAgent);

/** True only in the desktop app: Tauri, with its Rust commands. */
export const DESKTOP_APP = "__TAURI_INTERNALS__" in window && !ANDROID;

/** A touch-first device, as opposed to a mouse and keyboard one. */
export const TOUCH = matchMedia("(pointer: coarse)").matches;

/** The window is phone-sized (as opposed to a tablet's or a desktop's). */
export const PHONE_QUERY = "(max-width: 700px)";

/** The Android app itself (the Tauri shell), as opposed to a page in an Android browser. */
export const ANDROID_APP = ANDROID && "__TAURI_INTERNALS__" in window;
