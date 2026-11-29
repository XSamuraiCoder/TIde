// git's sign-in questions (a username, a password or token, an SSH key's passphrase), asked in
// TIde's own window. Git runs without a terminal here, so it can't ask there: TIde's commands that
// reach a remote (push, pull, fetch) give git TIde's own program as GIT_ASKPASS (and SSH_ASKPASS).
// Run that way, TIde doesn't open a window: it passes git's question to the TIde that's running, over
// a local connection only it knows the key to, prints the answer for git, and exits.
use serde::Serialize;
use std::collections::HashMap;
use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Mutex, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

const PORT_VAR: &str = "TIDE_ASKPASS_PORT";
const KEY_VAR: &str = "TIDE_ASKPASS_KEY";
/** How long a question waits for an answer before git is told there's none. */
const WAIT: Duration = Duration::from_secs(10 * 60);

struct Server {
    port: u16,
    key: String,
}
static SERVER: OnceLock<Option<Server>> = OnceLock::new();
static WAITING: OnceLock<Mutex<HashMap<u64, mpsc::Sender<Option<String>>>>> = OnceLock::new();
static NEXT: AtomicU64 = AtomicU64::new(1);

fn waiting() -> &'static Mutex<HashMap<u64, mpsc::Sender<Option<String>>>> {
    WAITING.get_or_init(Default::default)
}

/// A key no other program can guess: random bits from the standard library's hasher seeds.
fn random_key() -> String {
    (0..2)
        .map(|i| {
            let mut h = std::collections::hash_map::RandomState::new().build_hasher();
            h.write_u64(i ^ std::process::id() as u64);
            h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_nanos()));
            format!("{:016x}", h.finish())
        })
        .collect()
}

#[derive(Serialize, Clone)]
struct Question {
    id: u64,
    prompt: String,
}

fn start(app: AppHandle) -> Option<Server> {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).ok()?;
    let port = listener.local_addr().ok()?.port();
    let key = random_key();
    let expected = key.clone();
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let (app, expected) = (app.clone(), expected.clone());
            std::thread::spawn(move || answer(app, stream, &expected));
        }
    });
    Some(Server { port, key })
}

/// One question from git: its key, then the prompt, a line each. The answer goes back as a line;
/// none (cancelled, or no answer in time) closes the connection without one.
fn answer(app: AppHandle, stream: TcpStream, expected: &str) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let mut reader = BufReader::new(&stream);
    let (mut key, mut prompt) = (String::new(), String::new());
    if reader.read_line(&mut key).is_err() || key.trim_end() != expected || reader.read_line(&mut prompt).is_err() {
        return;
    }
    let id = NEXT.fetch_add(1, Ordering::Relaxed);
    let (tx, rx) = mpsc::channel();
    waiting().lock().unwrap().insert(id, tx);
    let asked = app.emit("tide://git-askpass", Question { id, prompt: prompt.trim_end().to_string() });
    let reply = if asked.is_ok() { rx.recv_timeout(WAIT).ok().flatten() } else { None };
    waiting().lock().unwrap().remove(&id);
    if let Some(reply) = reply {
        let mut stream = &stream;
        let _ = writeln!(stream, "{reply}");
    }
}

/// The window's answer to question `id`: the text typed, or none if it was cancelled.
#[tauri::command]
pub fn git_askpass_answer(id: u64, answer: Option<String>) {
    if let Some(tx) = waiting().lock().unwrap().get(&id) {
        let _ = tx.send(answer);
    }
}

/// The environment for a git command that may need to sign in: TIde's program as the askpass, and
/// where to reach this TIde. Empty if it can't be set up, so git fails as it would have.
pub fn env(app: &AppHandle) -> Vec<(&'static str, String)> {
    let Some(server) = SERVER.get_or_init(|| start(app.clone())) else { return Vec::new() };
    let Ok(exe) = std::env::current_exe() else { return Vec::new() };
    let exe = exe.to_string_lossy().into_owned();
    vec![
        ("GIT_ASKPASS", exe.clone()),
        // ssh asks its passphrase and host key questions through this too, with no terminal.
        ("SSH_ASKPASS", exe),
        ("SSH_ASKPASS_REQUIRE", "force".into()),
        (PORT_VAR, server.port.to_string()),
        (KEY_VAR, server.key.clone()),
    ]
}

/// When git or ssh runs TIde as its askpass: asks the running TIde, prints the answer, and returns the
/// exit code. None when TIde was started normally.
pub fn client() -> Option<i32> {
    let port: u16 = std::env::var(PORT_VAR).ok()?.parse().ok()?;
    let key = std::env::var(KEY_VAR).ok()?;
    let prompt = std::env::args().nth(1).unwrap_or_else(|| "Password:".into()).replace(['\r', '\n'], " ");
    let ask = || -> Option<String> {
        let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).ok()?;
        writeln!(stream, "{key}\n{prompt}").ok()?;
        let mut reply = String::new();
        BufReader::new(stream).read_line(&mut reply).ok()?;
        reply.ends_with('\n').then(|| reply.trim_end_matches(['\r', '\n']).to_string())
    };
    Some(match ask() {
        Some(reply) => {
            println!("{reply}");
            0
        }
        None => 1,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_differ() {
        let (a, b) = (random_key(), random_key());
        assert_eq!(a.len(), 32);
        assert_ne!(a, b);
    }
}
