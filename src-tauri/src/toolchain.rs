// The toolchains a project's build needs: whether they're installed, and installing the CE C/C++
// toolchain (CEdev, https://github.com/CE-Programming/toolchain), which has a release for every
// platform. TIde downloads it once into its data folder, as it does CEmu, and Settings → Toolchains
// → CE toolchain folder points there. The Ndless SDK and Luna have no ready-made downloads, so
// TIde only looks for them; the page that asks links to how to install them.
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::Manager;

const CEDEV_VERSION: &str = "v15.0";

#[derive(Serialize)]
pub struct ToolchainStatus {
    /** Whether the toolchain is there: its folder in Settings, or on PATH. */
    found: bool,
    /** Where it is: the toolchain's folder, or Luna's program. */
    path: Option<String>,
    /** Whether make is there too, for the toolchains whose builds run it. */
    make: bool,
}

/// A program's file name on this system: "make.exe" on Windows.
fn exe(name: &str) -> String {
    if cfg!(windows) { format!("{name}.exe") } else { name.to_string() }
}

/// A program in one of `dirs`, then on PATH.
fn which(name: &str, dirs: &[PathBuf]) -> Option<PathBuf> {
    let file = exe(name);
    let path = std::env::var_os("PATH");
    dirs.iter()
        .cloned()
        .chain(path.iter().flat_map(std::env::split_paths))
        .map(|dir| dir.join(&file))
        .find(|p| p.is_file())
}

/// The CE toolchain's own folder, from any of its programs: <CEDEV>/bin/convbin → <CEDEV>, when
/// that folder has the toolchain's makefile (meta/makefile.mk).
fn cedev_root(bin_file: &Path) -> Option<PathBuf> {
    let root = bin_file.parent()?.parent()?;
    root.join("meta/makefile.mk").is_file().then(|| root.to_path_buf())
}

/// Whether a project's toolchain is installed. `kind`: "ce" (the CE toolchain), "ndless" (the
/// Ndless SDK) or "luna". `home`: its setting, the folder (or for Luna, the command), if any.
#[tauri::command]
pub fn toolchain_status(kind: String, home: Option<String>) -> Result<ToolchainStatus, String> {
    let home = home.map(|h| h.trim().to_string()).filter(|h| !h.is_empty());
    let home_dir = home.as_deref().map(PathBuf::from);
    Ok(match kind.as_str() {
        "ce" => {
            let path = home_dir
                .clone()
                .filter(|h| h.join("meta/makefile.mk").is_file())
                .or_else(|| which("convbin", &[]).and_then(|p| cedev_root(&p)));
            // On Windows the toolchain has its own make.
            let bins: Vec<PathBuf> = path.iter().map(|p| p.join("bin")).collect();
            ToolchainStatus { found: path.is_some(), make: which("make", &bins).is_some(), path: path.map(display) }
        }
        "ndless" => {
            let bins: Vec<PathBuf> = home_dir
                .iter()
                .flat_map(|h| [h.join("bin"), h.join("ndless-sdk/bin")])
                .collect();
            let gcc = which("nspire-gcc", &bins);
            let path = gcc.as_deref().and_then(|g| g.parent()).map(|p| display(p.to_path_buf()));
            ToolchainStatus { found: gcc.is_some(), path, make: which("make", &bins).is_some() }
        }
        "luna" => {
            let command = home.unwrap_or_else(|| "luna".to_string());
            let found = if command.contains('/') || command.contains('\\') {
                Some(PathBuf::from(&command)).filter(|p| p.is_file())
            } else {
                which(&command, &[])
            };
            ToolchainStatus { found: found.is_some(), path: found.map(display), make: true }
        }
        other => return Err(format!("TIde doesn't know the toolchain \"{other}\".")),
    })
}

fn display(path: PathBuf) -> String {
    path.to_string_lossy().into_owned()
}

/// Where the Android toolchain is downloaded from: the tarball toolchain/android/build.sh makes, on
/// this repository's "android-toolchain" release (.github/workflows/toolchain-android.yml).
#[cfg(target_os = "android")]
const ANDROID_TOOLCHAIN_URL: &str = "https://github.com/XSamuraiCoder/TIde/releases/download/android-toolchain/CEdev-android-arm64.tar.gz";

/// The release file for this platform.
fn cedev_asset() -> Result<&'static str, String> {
    if cfg!(target_os = "windows") {
        Ok("CEdev-Windows.zip")
    } else if cfg!(all(target_os = "macos", target_arch = "aarch64")) {
        Ok("CEdev-macOS-arm.dmg")
    } else if cfg!(target_os = "macos") {
        Ok("CEdev-macOS-intel.dmg")
    } else if cfg!(all(target_os = "linux", target_arch = "x86_64")) {
        Ok("CEdev-Linux.tar.gz")
    } else {
        Err("The CE toolchain has no download for this system. Build it from https://github.com/CE-Programming/toolchain".into())
    }
}

/// Quiet child processes: no console window flashes up on Windows.
fn command(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

fn run(cmd: &mut Command, what: &str) -> Result<(), String> {
    let out = cmd.output().map_err(|e| format!("Could not run {what}: {e}"))?;
    if out.status.success() {
        return Ok(());
    }
    Err(format!("{what} failed: {}", String::from_utf8_lossy(&out.stderr).trim()))
}

/// The CE toolchain's folder anywhere under `dir`: the one with meta/makefile.mk.
fn find_cedev(dir: &Path, depth: u32) -> Option<PathBuf> {
    if dir.join("meta/makefile.mk").is_file() {
        return Some(dir.to_path_buf());
    }
    if depth == 0 {
        return None;
    }
    fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).filter(|p| p.is_dir()).find_map(|p| find_cedev(&p, depth - 1))
}

/// Downloads the CE toolchain's release for this platform into TIde's data folder
/// (toolchains/CEdev) and returns its folder, for Settings → CE toolchain folder.
/// Android: downloads the toolchain tarball (no curl or tar on a phone) and unpacks it, keeping the
/// programs' permissions, into <app data>/toolchains/CEdev.
#[cfg(target_os = "android")]
#[tauri::command(async)]
pub fn toolchain_install_ce(app: tauri::AppHandle) -> Result<String, String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?.join("toolchains");
    let target = base.join("CEdev");
    let work = base.join("download");
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|e| e.to_string())?;
    let response = ureq::get(ANDROID_TOOLCHAIN_URL)
        .call()
        .map_err(|e| format!("Downloading the CE toolchain failed: {e}. The Android toolchain may not be published yet."))?;
    let decoder = flate2::read::GzDecoder::new(response.into_reader());
    let mut archive = tar::Archive::new(decoder);
    archive.set_preserve_permissions(true);
    archive.unpack(&work).map_err(|e| format!("Unpacking the CE toolchain failed: {e}"))?;
    let found = find_cedev(&work, 3).ok_or_else(|| "The CE toolchain's download has no toolchain in it.".to_string())?;
    let _ = fs::remove_dir_all(&target);
    fs::rename(&found, &target).map_err(|e| format!("Couldn't move the CE toolchain into place: {e}"))?;
    let _ = fs::remove_dir_all(&work);
    Ok(display(target))
}

/// Android: the folder projects live in (the app's own storage, so the toolchain's programs can read
/// and write them), created if needed.
#[cfg(target_os = "android")]
#[tauri::command]
pub fn android_home(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("projects");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(display(dir))
}

#[cfg(not(target_os = "android"))]
#[tauri::command(async)]
pub fn toolchain_install_ce(app: tauri::AppHandle) -> Result<String, String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?.join("toolchains");
    let target = base.join("CEdev");
    let name = cedev_asset()?;
    let work = base.join("download");
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|e| e.to_string())?;
    let download = work.join(name);
    let url = format!("https://github.com/CE-Programming/toolchain/releases/download/{CEDEV_VERSION}/{name}");
    // curl ships with Windows 10+, macOS and Linux, and follows GitHub's redirect to the file.
    run(
        command("curl").args(["--location", "--fail", "--silent", "--show-error", "--output"]).arg(&download).arg(&url),
        "Downloading the CE toolchain",
    )?;
    let unpacked = work.join("unpacked");
    fs::create_dir_all(&unpacked).map_err(|e| e.to_string())?;
    if cfg!(target_os = "macos") {
        let mount = work.join("mount");
        run(
            command("hdiutil").args(["attach", "-nobrowse", "-readonly", "-mountpoint"]).arg(&mount).arg(&download),
            "Opening the CE toolchain's disk image",
        )?;
        let copied = find_cedev(&mount, 3)
            .ok_or_else(|| "The CE toolchain's disk image has no toolchain in it.".to_string())
            .and_then(|dir| run(command("cp").arg("-R").arg(&dir).arg(unpacked.join("CEdev")), "Copying the CE toolchain"));
        let _ = command("hdiutil").args(["detach", "-quiet"]).arg(&mount).output();
        copied?;
    } else {
        // tar unpacks the Linux .tar.gz, and on Windows (bsdtar, in Windows 10 and later) the .zip too.
        run(command("tar").arg("-xf").arg(&download).arg("-C").arg(&unpacked), "Unpacking the CE toolchain")?;
    }
    let found = find_cedev(&unpacked, 3).ok_or_else(|| "The CE toolchain's download has no toolchain in it.".to_string())?;
    let _ = fs::remove_dir_all(&target);
    fs::rename(&found, &target).map_err(|e| format!("Couldn't move the CE toolchain into place: {e}"))?;
    let _ = fs::remove_dir_all(&work);
    // So make, convbin and cedev-config work in any terminal too, not only in TIde's builds. The
    // toolchain is installed either way, so a PATH TIde couldn't change isn't an error.
    let _ = set_user_path("ce", &toolchain_bin_dirs("ce", &display(target.clone())));
    Ok(display(target))
}

/// Each toolchain's entry on the user's PATH: the line that marks its block in a shell's startup
/// file, and the name its own files (and on Windows, its registry value) go by.
fn path_names(kind: &str) -> Result<(&'static str, &'static str), String> {
    match kind {
        "ce" => Ok(("# Added by TIde: the CE toolchain's programs", "ce-toolchain")),
        "ndless" => Ok(("# Added by TIde: the Ndless SDK's programs", "ndless-sdk")),
        "luna" => Ok(("# Added by TIde: Luna", "luna")),
        _ => Err(format!("TIde has no toolchain called {kind}")),
    }
}

/// The folders of a toolchain's programs, from its setting: the CE toolchain's bin; the Ndless SDK's
/// bin and ndless-sdk/bin; and Luna's folder when the setting is its path rather than a command.
/// Only folders that exist; none for an empty setting.
fn toolchain_bin_dirs(kind: &str, home: &str) -> Vec<PathBuf> {
    let home = home.trim();
    if home.is_empty() {
        return Vec::new();
    }
    let home = Path::new(home);
    let dirs: Vec<PathBuf> = match kind {
        "ce" => vec![home.join("bin")],
        "ndless" => vec![home.join("bin"), home.join("ndless-sdk/bin")],
        "luna" if home.is_file() => home.parent().map(Path::to_path_buf).into_iter().collect(),
        _ => Vec::new(),
    };
    dirs.into_iter().filter(|d| d.is_dir()).collect()
}

/// Puts a toolchain's programs on the user's PATH, from its setting (`home`, with ~ expanded), in
/// place of the folders TIde put there for it before. An empty setting takes them off.
#[tauri::command(async)]
pub fn toolchain_set_path(kind: String, home: Option<String>) -> Result<(), String> {
    // A phone has no login shell startup files to put a PATH in: builds add the toolchain's folders themselves.
    #[cfg(target_os = "android")]
    {
        let _ = (kind, home);
        return Ok(());
    }
    #[cfg(not(target_os = "android"))]
    set_user_path(&kind, &toolchain_bin_dirs(&kind, home.as_deref().unwrap_or("")))
}

/// Sets a toolchain's folders on the user's PATH (none: takes its entry off), for programs and
/// terminals started from now on (not ones already open). Windows: the user's Path in the registry.
/// Elsewhere: a block in the login shell's startup files (~/.profile, and ~/.bash_profile,
/// ~/.bash_login or ~/.zprofile when bash or zsh read those instead), fish's conf.d, and on Linux
/// systemd's environment.d, which desktop sessions read. Each toolchain's block replaces its last.
#[cfg(not(windows))]
fn set_user_path(kind: &str, dirs: &[PathBuf]) -> Result<(), String> {
    let (mark, name) = path_names(kind)?;
    let home = PathBuf::from(std::env::var_os("HOME").ok_or("HOME isn't set")?);
    let quoted: Vec<String> = dirs.iter().map(|d| d.to_string_lossy().replace('\\', "\\\\").replace('"', "\\\"")).collect();
    let joined = quoted.join(":");
    let block = if dirs.is_empty() { String::new() } else { format!("{mark}\nexport PATH=\"{joined}:$PATH\"\n{mark} end\n") };
    let mut files = vec![home.join(".profile")];
    for file in [".bash_profile", ".bash_login"] {
        if home.join(file).is_file() {
            files.push(home.join(file));
        }
    }
    // macOS's shell is zsh, which reads ~/.zprofile and not ~/.profile.
    if cfg!(target_os = "macos") || home.join(".zprofile").is_file() {
        files.push(home.join(".zprofile"));
    }
    for file in files {
        let old = fs::read_to_string(&file).unwrap_or_default();
        let new = with_block(&old, mark, &block);
        if new != old {
            fs::write(&file, new).map_err(|e| format!("{}: {e}", file.display()))?;
        }
    }
    let config = std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".config"));
    if config.join("fish").is_dir() {
        let fish = quoted.iter().map(|d| format!("\"{d}\"")).collect::<Vec<_>>().join(" ");
        own_file(&config.join("fish/conf.d").join(format!("tide-{name}.fish")), dirs, format!("{mark}\nfish_add_path --global {fish}\n"))?;
    }
    if cfg!(target_os = "linux") {
        own_file(&config.join("environment.d").join(format!("60-tide-{name}.conf")), dirs, format!("{mark}\nPATH=\"{joined}:${{PATH}}\"\n"))?;
    }
    Ok(())
}

/// A file that's TIde's alone: written with `text`, or removed when there are no folders.
#[cfg(not(windows))]
fn own_file(file: &Path, dirs: &[PathBuf], text: String) -> Result<(), String> {
    if dirs.is_empty() {
        return match fs::remove_file(file) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(format!("{}: {e}", file.display())),
            _ => Ok(()),
        };
    }
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(file, text).map_err(|e| format!("{}: {e}", file.display()))
}

/// `text` with the block that starts with `mark` put in: in place of the one already there, or at
/// the end. An empty block takes the old one out, with the blank line TIde put before it.
#[cfg(not(windows))]
fn with_block(text: &str, mark: &str, block: &str) -> String {
    let end = format!("{mark} end\n");
    if let (Some(start), Some(stop)) = (text.find(&format!("{mark}\n")), text.find(&end))
        && start < stop
    {
        let (before, after) = (&text[..start], &text[stop + end.len()..]);
        let before = if block.is_empty() && before.ends_with("\n\n") { &before[..before.len() - 1] } else { before };
        return format!("{before}{block}{after}");
    }
    if block.is_empty() {
        return text.to_string();
    }
    let gap = if text.is_empty() || text.ends_with("\n\n") { "" } else if text.ends_with('\n') { "\n" } else { "\n\n" };
    format!("{text}{gap}{block}")
}

/// Windows: sets a toolchain's folders in the user's Path in the registry. The folders TIde added
/// for it are kept in a value of their own (TIDE_PATH_<name>), so a new folder replaces the last
/// one, and a folder that was on Path before TIde is never taken off. Path stays an expandable
/// string, so entries like %USERPROFILE%\... still work; then Windows is told it changed.
#[cfg(windows)]
fn set_user_path(kind: &str, dirs: &[PathBuf]) -> Result<(), String> {
    const SCRIPT: &str = r#"
$name = $env:TIDE_PATH_NAME
$new = @($env:TIDE_PATH_DIRS -split ';' | Where-Object { $_ -ne '' })
$key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
$old = @(([string]$key.GetValue($name, '')) -split ';' | Where-Object { $_ -ne '' })
$path = [string]$key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
$before = @($path -split ';' | Where-Object { $_ -ne '' })
$parts = [System.Collections.ArrayList]@($before | Where-Object { $old -notcontains $_ })
$mine = @()
foreach ($dir in $new) {
    if ($parts -notcontains $dir) { [void]$parts.Add($dir) }
    if ($before -notcontains $dir -or $old -contains $dir) { $mine += $dir }
}
$key.SetValue('Path', ($parts -join ';'), [Microsoft.Win32.RegistryValueKind]::ExpandString)
if ($mine.Count) { $key.SetValue($name, ($mine -join ';')) } else { $key.DeleteValue($name, $false) }
[Environment]::SetEnvironmentVariable('TIDE_PATH_CHANGED', $null, 'User')
"#;
    let (_, name) = path_names(kind)?;
    let dirs: Vec<String> = dirs.iter().map(|d| d.to_string_lossy().into_owned()).collect();
    run(
        command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", SCRIPT])
            .env("TIDE_PATH_NAME", format!("TIDE_PATH_{}", name.to_uppercase().replace('-', "_")))
            .env("TIDE_PATH_DIRS", dirs.join(";")),
        "Adding the toolchain to your Path",
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_ce_toolchain_by_its_makefile() {
        let base = std::env::temp_dir().join(format!("tide-cedev-{}", std::process::id()));
        let root = base.join("unpacked/CEdev");
        fs::create_dir_all(root.join("meta")).unwrap();
        fs::create_dir_all(root.join("bin")).unwrap();
        fs::write(root.join("meta/makefile.mk"), "").unwrap();
        assert_eq!(find_cedev(&base, 3), Some(root.clone()));
        assert_eq!(cedev_root(&root.join("bin").join(exe("convbin"))), Some(root.clone()));
        assert_eq!(find_cedev(&base.join("unpacked/CEdev/bin"), 3), None);
        let status = toolchain_status("ce".into(), Some(display(root))).unwrap();
        assert!(status.found);
        fs::remove_dir_all(base).unwrap();
    }

    #[cfg(not(windows))]
    #[test]
    fn path_blocks_are_added_replaced_and_removed() {
        let (ce, _) = path_names("ce").unwrap();
        let (nd, _) = path_names("ndless").unwrap();
        let block = |mark: &str, dir: &str| format!("{mark}\nexport PATH=\"{dir}:$PATH\"\n{mark} end\n");
        let first = with_block("alias ll='ls -l'\n", ce, &block(ce, "/a/bin"));
        assert_eq!(first, format!("alias ll='ls -l'\n\n{}", block(ce, "/a/bin")));
        let both = with_block(&format!("{first}export EDITOR=vi\n"), nd, &block(nd, "/n/bin"));
        let moved = with_block(&both, ce, &block(ce, "/b/bin"));
        assert_eq!(moved, format!("alias ll='ls -l'\n\n{}export EDITOR=vi\n\n{}", block(ce, "/b/bin"), block(nd, "/n/bin")));
        let removed = with_block(&with_block(&moved, nd, ""), ce, "");
        assert_eq!(removed, "alias ll='ls -l'\nexport EDITOR=vi\n");
        assert_eq!(with_block("x\n", ce, ""), "x\n");
        assert_eq!(with_block("", ce, &block(ce, "/a/bin")), block(ce, "/a/bin"));
    }

    #[test]
    fn toolchain_bin_dirs_finds_each_kinds_folders() {
        let base = std::env::temp_dir().join(format!("tide-path-{}", std::process::id()));
        fs::create_dir_all(base.join("CEdev/bin")).unwrap();
        fs::create_dir_all(base.join("ndless/ndless-sdk/bin")).unwrap();
        fs::create_dir_all(base.join("luna")).unwrap();
        fs::write(base.join("luna/luna"), "").unwrap();
        let dirs = |kind: &str, home: &Path| toolchain_bin_dirs(kind, &display(home.to_path_buf()));
        assert_eq!(dirs("ce", &base.join("CEdev")), vec![base.join("CEdev/bin")]);
        assert_eq!(dirs("ndless", &base.join("ndless")), vec![base.join("ndless/ndless-sdk/bin")]);
        assert_eq!(dirs("luna", &base.join("luna/luna")), vec![base.join("luna")]);
        assert!(toolchain_bin_dirs("luna", "luna").is_empty());
        assert!(toolchain_bin_dirs("ce", "  ").is_empty());
        fs::remove_dir_all(base).unwrap();
    }

    #[test]
    fn luna_can_be_a_path_or_a_command() {
        assert!(!toolchain_status("luna".into(), Some("/no/such/luna".into())).unwrap().found);
        assert!(toolchain_status("mystery".into(), None).is_err());
    }
}
