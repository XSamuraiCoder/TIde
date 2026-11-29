// Source control for the open project folder. Runs the git command line, so it uses the user's own
// git configuration, credentials and hooks. Each command does one thing the Source Control view needs.
use serde::Serialize;
use std::io::ErrorKind;
use std::process::Command;

#[derive(Serialize)]
pub struct GitResult {
    pub ok: bool,
    pub output: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFile {
    pub path: String,
    /// Staged state, as in `git status --porcelain`: M, A, D, R, C, U, ? or a space.
    pub index: String,
    /// Working tree state, same letters.
    pub worktree: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    pub repo: bool,
    pub branch: String,
    pub upstream: bool,
    pub ahead: u32,
    pub behind: u32,
    pub files: Vec<GitFile>,
    /// The repository's top folder. Git's paths are from here, which isn't the folder TIde opened
    /// when that's a folder inside the repository.
    pub top: String,
}

fn git(dir: &str, args: &[&str]) -> Result<GitResult, String> {
    git_env(dir, args, &[])
}

/// The repository's top folder, where git's paths start; `dir` if git can't say.
fn top_level(dir: &str) -> String {
    match git(dir, &["rev-parse", "--show-toplevel"]) {
        Ok(r) if r.ok && !r.output.trim().is_empty() => r.output.trim().to_string(),
        _ => dir.to_string(),
    }
}

/// A git command that may reach a remote and need to sign in: git asks in TIde's window (askpass.rs).
/// Where no credential helper is set up, what's typed is kept in memory for an hour (Linux and
/// macOS), so it isn't asked for at every push.
fn git_remote(app: &tauri::AppHandle, dir: &str, args: &[&str]) -> Result<GitResult, String> {
    let env = crate::askpass::env(app);
    let helper = git(dir, &["config", "--get", "credential.helper"]).map(|r| r.ok && !r.output.trim().is_empty()).unwrap_or(true);
    let mut full: Vec<&str> = Vec::new();
    if !helper && !cfg!(windows) {
        full.extend(["-c", "credential.helper=cache --timeout=3600"]);
    }
    full.extend(args);
    git_env(dir, &full, &env)
}

fn git_env(dir: &str, args: &[&str], env: &[(&str, String)]) -> Result<GitResult, String> {
    let mut command = Command::new("git");
    command.current_dir(dir).args(args);
    command.envs(env.iter().map(|(k, v)| (*k, v.as_str())));
    // Never wait on a password prompt in a terminal nobody can see.
    command.env("GIT_TERMINAL_PROMPT", "0");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let out = command.output().map_err(|e| match e.kind() {
        ErrorKind::NotFound => "git was not found. Install Git and add it to PATH.".to_string(),
        _ => e.to_string(),
    })?;
    let mut output = String::from_utf8_lossy(&out.stdout).into_owned();
    output.push_str(&String::from_utf8_lossy(&out.stderr));
    Ok(GitResult { ok: out.status.success(), output })
}

/// Parses `git status --porcelain=v1 --branch -z`.
fn parse_status(raw: &str) -> GitStatus {
    let mut status = GitStatus { repo: true, branch: String::new(), upstream: false, ahead: 0, behind: 0, files: Vec::new(), top: String::new() };
    let mut parts = raw.split('\0').filter(|p| !p.is_empty());
    while let Some(part) = parts.next() {
        if let Some(head) = part.strip_prefix("## ") {
            // "main...origin/main [ahead 1, behind 2]", "No commits yet on main", or "HEAD (no branch)"
            let (names, counts) = head.split_once(" [").unwrap_or((head, ""));
            let names = names.strip_prefix("No commits yet on ").unwrap_or(names);
            let (branch, upstream) = names.split_once("...").map_or((names, false), |(b, _)| (b, true));
            status.branch = branch.to_string();
            status.upstream = upstream;
            for count in counts.trim_end_matches(']').split(", ") {
                if let Some(n) = count.strip_prefix("ahead ") { status.ahead = n.parse().unwrap_or(0); }
                if let Some(n) = count.strip_prefix("behind ") { status.behind = n.parse().unwrap_or(0); }
            }
            continue;
        }
        if part.len() < 4 { continue; }
        let (index, worktree) = (&part[0..1], &part[1..2]);
        // A rename or copy is followed by the old path, which the view doesn't need.
        if index == "R" || index == "C" { parts.next(); }
        status.files.push(GitFile { path: part[3..].to_string(), index: index.to_string(), worktree: worktree.to_string() });
    }
    status
}

#[tauri::command(async)]
pub fn git_status(dir: String) -> Result<GitStatus, String> {
    let result = git(&dir, &["status", "--porcelain=v1", "--branch", "-z", "--untracked-files=all"])?;
    if !result.ok {
        if result.output.contains("not a git repository") {
            return Ok(GitStatus { repo: false, branch: String::new(), upstream: false, ahead: 0, behind: 0, files: Vec::new(), top: String::new() });
        }
        return Err(result.output.trim().to_string());
    }
    let mut status = parse_status(&result.output);
    status.top = top_level(&dir);
    Ok(status)
}

/// A file as git has it, for the diff tab: `rev` "HEAD" (the last commit) or "index" (what's staged),
/// `path` as git status gave it. None when it isn't there, as for a file that's new.
#[tauri::command(async)]
pub fn git_show(dir: String, rev: String, path: String) -> Result<Option<Vec<u8>>, String> {
    let spec = if rev == "index" { format!(":{path}") } else { format!("HEAD:{path}") };
    let mut command = Command::new("git");
    command.current_dir(&dir).args(["show", "--no-textconv", &spec]).env("GIT_TERMINAL_PROMPT", "0");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let out = command.output().map_err(|e| match e.kind() {
        ErrorKind::NotFound => "git was not found. Install Git and add it to PATH.".to_string(),
        _ => e.to_string(),
    })?;
    Ok(out.status.success().then_some(out.stdout))
}

#[tauri::command(async)]
pub fn git_stage(dir: String, paths: Vec<String>) -> Result<GitResult, String> {
    // The paths are git status's, from the repository's top folder.
    let dir = top_level(&dir);
    let mut args = vec!["add", "-A", "--"];
    args.extend(paths.iter().map(String::as_str));
    git(&dir, &args)
}

#[tauri::command(async)]
pub fn git_unstage(dir: String, paths: Vec<String>) -> Result<GitResult, String> {
    let dir = top_level(&dir);
    let mut args = vec!["restore", "--staged", "--"];
    args.extend(paths.iter().map(String::as_str));
    let result = git(&dir, &args)?;
    if result.ok { return Ok(result); }
    // Before the first commit there is no HEAD to restore from, so take the files out of the index instead.
    let mut args = vec!["rm", "--cached", "-r", "-q", "--"];
    args.extend(paths.iter().map(String::as_str));
    git(&dir, &args)
}

/// Commits what's staged. `amend`: into the last commit instead, keeping its message when `message` is empty.
#[tauri::command(async)]
pub fn git_commit(dir: String, message: String, amend: Option<bool>) -> Result<GitResult, String> {
    match (amend.unwrap_or(false), message.trim().is_empty()) {
        (true, true) => git(&dir, &["commit", "--amend", "--no-edit"]),
        (true, false) => git(&dir, &["commit", "--amend", "-m", &message]),
        _ => git(&dir, &["commit", "-m", &message]),
    }
}

/// What pushing runs: a plain push when the branch has an upstream; otherwise publishing it to the
/// first remote and tracking it. Err (git's style of message) when there's no remote to push to.
fn push_args(dir: &str) -> Result<Vec<String>, String> {
    if git(dir, &["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"])?.ok {
        return Ok(vec!["push".into()]);
    }
    let remotes = git(dir, &["remote"])?;
    let Some(remote) = remotes.output.lines().map(str::trim).find(|r| !r.is_empty()) else {
        return Err("error: This repository has no remote to push to. Add one with git remote add origin <url>.".into());
    };
    Ok(vec!["push".into(), "--set-upstream".into(), remote.to_string(), "HEAD".into()])
}

/// Pushes the branch; one with no upstream yet is published to the first remote and set to track it.
#[tauri::command(async)]
pub fn git_push(app: tauri::AppHandle, dir: String) -> Result<GitResult, String> {
    match push_args(&dir) {
        Ok(args) => git_remote(&app, &dir, &args.iter().map(String::as_str).collect::<Vec<_>>()),
        Err(output) => Ok(GitResult { ok: false, output }),
    }
}

#[tauri::command(async)]
pub fn git_fetch(app: tauri::AppHandle, dir: String) -> Result<GitResult, String> {
    git_remote(&app, &dir, &["fetch", "--all", "--prune"])
}

/// Throws away changes not staged: tracked files go back to what's staged, and untracked files
/// (`untracked`) are deleted.
#[tauri::command(async)]
pub fn git_discard(dir: String, paths: Vec<String>, untracked: Vec<String>) -> Result<GitResult, String> {
    let dir = top_level(&dir);
    let mut output = String::new();
    if !paths.is_empty() {
        let mut args = vec!["restore", "--worktree", "--"];
        args.extend(paths.iter().map(String::as_str));
        let result = git(&dir, &args)?;
        if !result.ok { return Ok(result); }
        output.push_str(&result.output);
    }
    if !untracked.is_empty() {
        let mut args = vec!["clean", "-f", "-q", "--"];
        args.extend(untracked.iter().map(String::as_str));
        let result = git(&dir, &args)?;
        if !result.ok { return Ok(result); }
        output.push_str(&result.output);
    }
    Ok(GitResult { ok: true, output })
}

#[derive(Serialize)]
pub struct GitBranch {
    pub name: String,
    /// The branch that's checked out.
    pub current: bool,
    /// A remote's branch with no local branch of that name yet (switching to it makes one).
    pub remote: bool,
}

/// The local branches, then the remotes' branches that have no local one.
#[tauri::command(async)]
pub fn git_branches(dir: String) -> Result<Vec<GitBranch>, String> {
    let result = git(&dir, &["for-each-ref", "--format=%(HEAD)\t%(refname)", "refs/heads", "refs/remotes"])?;
    if !result.ok { return Err(result.output.trim().to_string()); }
    let mut local = Vec::new();
    let mut remote = Vec::new();
    for line in result.output.lines() {
        let Some((head, refname)) = line.split_once('\t') else { continue };
        if let Some(name) = refname.strip_prefix("refs/heads/") {
            local.push(GitBranch { name: name.into(), current: head == "*", remote: false });
        } else if let Some(name) = refname.strip_prefix("refs/remotes/")
            && !name.ends_with("/HEAD")
        {
            remote.push(name.to_string());
        }
    }
    for name in remote {
        let short = name.split_once('/').map_or(name.as_str(), |(_, b)| b);
        if !local.iter().any(|b| b.name == short) {
            local.push(GitBranch { name, current: false, remote: true });
        }
    }
    Ok(local)
}

/// Switches to a branch: `create` makes a new one from here; a remote's branch ("origin/x") gets a
/// local branch that tracks it.
#[tauri::command(async)]
pub fn git_switch(dir: String, name: String, create: bool, remote: Option<bool>) -> Result<GitResult, String> {
    if create { return git(&dir, &["switch", "-c", &name]); }
    if remote.unwrap_or(false) { return git(&dir, &["switch", "--track", &name]); }
    git(&dir, &["switch", &name])
}

/// Puts every change (untracked files too) aside on the stash, or with `pop`, brings the last back.
#[tauri::command(async)]
pub fn git_stash(dir: String, pop: bool) -> Result<GitResult, String> {
    if pop { git(&dir, &["stash", "pop"]) } else { git(&dir, &["stash", "push", "--include-untracked"]) }
}

#[tauri::command(async)]
pub fn git_pull(app: tauri::AppHandle, dir: String) -> Result<GitResult, String> {
    git_remote(&app, &dir, &["pull", "--ff-only"])
}

#[tauri::command(async)]
pub fn git_init(dir: String) -> Result<GitResult, String> {
    git(&dir, &["init"])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_branch_counts_and_files() {
        let s = parse_status("## main...origin/main [ahead 2, behind 1]\0M  src/a.c\0 M b.h\0?? new.txt\0R  new.s\0old.s\0");
        assert_eq!((s.branch.as_str(), s.upstream, s.ahead, s.behind), ("main", true, 2, 1));
        let files: Vec<_> = s.files.iter().map(|f| format!("{}{}{}", f.index, f.worktree, f.path)).collect();
        assert_eq!(files, ["M src/a.c", " Mb.h", "??new.txt", "R new.s"]);
    }

    #[test]
    fn parses_a_repo_with_no_commits() {
        let s = parse_status("## No commits yet on main\0A  x\0");
        assert_eq!((s.branch.as_str(), s.upstream), ("main", false));
        assert_eq!(s.files.len(), 1);
    }

    #[test]
    fn stages_commits_and_reports_status() {
        let dir = std::env::temp_dir().join(format!("tide-git-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let d = dir.to_string_lossy().into_owned();
        assert!(git_init(d.clone()).unwrap().ok);
        git(&d, &["config", "user.email", "test@example.com"]).unwrap();
        git(&d, &["config", "user.name", "Test"]).unwrap();
        std::fs::write(dir.join("a.txt"), "hi").unwrap();
        assert_eq!(git_status(d.clone()).unwrap().files[0].index, "?");
        assert!(git_stage(d.clone(), vec!["a.txt".into()]).unwrap().ok);
        assert_eq!(git_status(d.clone()).unwrap().files[0].index, "A");
        assert!(git_unstage(d.clone(), vec!["a.txt".into()]).unwrap().ok); // no HEAD yet
        assert!(git_stage(d.clone(), vec!["a.txt".into()]).unwrap().ok);
        assert!(git_commit(d.clone(), "first".into(), None).unwrap().ok);
        assert!(git_status(d.clone()).unwrap().files.is_empty());
        // Discarding: a change goes back, a new file goes away.
        std::fs::write(dir.join("a.txt"), "changed").unwrap();
        std::fs::write(dir.join("b.txt"), "new").unwrap();
        assert!(git_discard(d.clone(), vec!["a.txt".into()], vec!["b.txt".into()]).unwrap().ok);
        assert_eq!(std::fs::read_to_string(dir.join("a.txt")).unwrap(), "hi");
        assert!(!dir.join("b.txt").exists());
        // Branches, and amending.
        assert!(git_switch(d.clone(), "feature".into(), true, None).unwrap().ok);
        let branches = git_branches(d.clone()).unwrap();
        assert!(branches.iter().any(|b| b.name == "feature" && b.current));
        assert_eq!(branches.len(), 2);
        assert!(git_commit(d.clone(), "".into(), Some(true)).unwrap().ok);
        // Stash and pop.
        std::fs::write(dir.join("a.txt"), "stashed").unwrap();
        assert!(git_stash(d.clone(), false).unwrap().ok);
        assert_eq!(std::fs::read_to_string(dir.join("a.txt")).unwrap(), "hi");
        assert!(git_stash(d.clone(), true).unwrap().ok);
        assert_eq!(std::fs::read_to_string(dir.join("a.txt")).unwrap(), "stashed");
        // No remote: push says so instead of failing oddly.
        assert!(push_args(&d).unwrap_err().contains("no remote"));
        // The repository's top folder, from a folder inside it.
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        let top = git_status(dir.join("sub").to_string_lossy().into_owned()).unwrap().top;
        assert_eq!(std::fs::canonicalize(top).unwrap(), std::fs::canonicalize(&dir).unwrap());
        assert_eq!(git_status(d.clone()).unwrap().files[0].worktree, "M");
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
