//! Puts a film on the forum: its cover and its file first, then what is written about it. It goes
//! the way of the page where videos are added, so the forum looks at it as it does at any other.

use std::fs::File;
use std::future::Future;
use std::io::{self, Cursor, Read};
use std::path::PathBuf;
use std::pin::pin;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use base64::Engine;
use futures_util::stream::{self, Stream};
use reqwest::{Client, Response, Url};
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter};
use tauri_plugin_opener::OpenerExt;

use super::shelf::Shelf;
use crate::net::{self, error, Result};

/// The forum takes no larger file.
const MOST: u64 = 63 << 20;
const PIECE: usize = 128 << 10;
/// The line is dead when nothing has moved for so long. The forum itself needs a while for a large file.
const QUIET: Duration = Duration::from_secs(120);

const STOPPED: &str = "Отправка остановлена";

/// How far a film has come on its way.
enum Step {
    Sent(u64),
    /// All of it is there under this number and the forum is asked to show it: from here on nobody can take that back.
    Asked(i64),
}

/// The player does not want to send it any more.
static STOP: AtomicBool = AtomicBool::new(false);
/// The file that was sent last and its number on the forum: when only a word is to be mended, or the
/// answer was lost on its way, it does not go there again.
static SENT: Mutex<Option<(PathBuf, u64, u64, i64)>> = Mutex::new(None);

/// What the player says about a film.
#[derive(Deserialize)]
pub struct Post {
    title: String,
    text: String,
    /// The address of a server or its page on the forum, or nothing.
    #[serde(default)]
    server: String,
    /// «mtock», «video» or «both».
    place: String,
    /// A picture of the film, JPEG in base64.
    #[serde(default)]
    cover: String,
    /// The number of this very film on the forum when it was sent before, perhaps by a launcher that is closed since.
    #[serde(default)]
    file: i64,
}

/// The body of a request piece by piece, with a count of what has left.
fn pieces(from: impl Read + Send + 'static, sent: Arc<AtomicU64>) -> impl Stream<Item = io::Result<Vec<u8>>> {
    stream::unfold(Some(from), move |from| {
        let sent = sent.clone();
        async move {
            let mut from = from?;
            let (got, from) = tokio::task::spawn_blocking(move || {
                let mut piece = Vec::with_capacity(PIECE);
                (from.by_ref().take(PIECE as u64).read_to_end(&mut piece).map(|_| piece), from)
            })
            .await
            .ok()?;
            match got {
                Ok(piece) if piece.is_empty() => None,
                Ok(piece) => {
                    sent.fetch_add(piece.len() as u64, Relaxed);
                    Some((Ok(piece), Some(from)))
                }
                Err(e) => Some((Err(e), None)),
            }
        }
    })
}

/// Waits for an answer as long as something moves and nobody stops it.
async fn watched(ask: impl Future<Output = reqwest::Result<Response>>, sent: &AtomicU64, stop: &AtomicBool, tell: &impl Fn(u64), quiet: Duration) -> Result<Response> {
    let mut ask = pin!(ask);
    let (mut last, mut since) = (0, Instant::now());
    loop {
        tokio::select! {
            answer = &mut ask => return answer.map_err(|e| net::unanswered(&e).message),
            () = tokio::time::sleep(Duration::from_millis(250)) => {
                let now = sent.load(Relaxed);
                if stop.load(Relaxed) {
                    return Err(STOPPED.into());
                } else if now != last {
                    (last, since) = (now, Instant::now());
                    tell(now);
                } else if since.elapsed() > quiet {
                    return Err("Связь с форумом пропала. Проверьте интернет и отправьте ещё раз".into());
                }
            }
        }
    }
}

/// What the forum says, also when it refuses: it says why.
async fn said(answer: Response) -> Result<Value> {
    let status = answer.status();
    let value: Value = answer.json().await.unwrap_or_default();
    match value["error"].as_str() {
        _ if status.is_success() => Ok(value),
        Some(why) => Err(why.into()),
        None if status == 401 => Err("Вход в аккаунт форума истёк. Войдите ещё раз".into()),
        None => Err(format!("Форум сейчас не принимает ролики ({}). Повторите позже", status.as_u16())),
    }
}

/// Where and by whom a film is sent.
struct Way<'a> {
    http: &'a Client,
    forum: &'a Url,
    token: &'a str,
}

impl Way<'_> {
    fn to(&self, path: &str) -> Result<reqwest::RequestBuilder> {
        Ok(net::marked(self.http, self.forum.join(path).map_err(error)?).bearer_auth(self.token).header("Accept", "application/json"))
    }

    /// Sends a file and gives its number on the forum.
    async fn file(&self, name: &str, kind: &str, file: impl Read + Send + 'static, size: u64, tell: &impl Fn(u64)) -> Result<i64> {
        let mark = hex::encode(rand::random::<[u8; 16]>());
        let head = format!("--{mark}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{name}\"\r\nContent-Type: {kind}\r\n\r\n");
        let tail = format!("\r\n--{mark}--\r\n");
        let (long, sent) = (head.len() as u64 + size + tail.len() as u64, Arc::new(AtomicU64::new(0)));
        // A file that grows meanwhile must not make the request longer than it says.
        let body = pieces(Cursor::new(head).chain(file.take(size)).chain(Cursor::new(tail)), sent.clone());
        let ask = self.to("/api/launcher/upload")?.header("Content-Type", format!("multipart/form-data; boundary={mark}")).header("Content-Length", long).body(reqwest::Body::wrap_stream(body)).send();
        let answer = said(watched(ask, &sent, &STOP, tell, QUIET).await?).await?;
        answer["id"].as_i64().ok_or_else(|| "Форум не сказал, где ролик. Повторите позже".into())
    }

    /// Sends a film with its cover, and what the player says about it.
    async fn film(&self, path: PathBuf, post: &Post, tell: &impl Fn(Step)) -> Result<Value> {
        let meta = std::fs::metadata(&path).map_err(error)?;
        let (size, at) = (meta.len(), meta.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64));
        if size > MOST {
            return Err(format!("Ролик весит {} МБ, а форум принимает до {} МБ. Сохраните его для МТока: лаунчер подберёт размер сам", size.div_ceil(1 << 20), MOST >> 20));
        }
        let cover = match base64::engine::general_purpose::STANDARD.decode(&post.cover) {
            Ok(cover) if !cover.is_empty() => {
                let size = cover.len() as u64;
                self.file("cover.jpg", "image/jpeg", Cursor::new(cover), size, &|_| {}).await?
            }
            _ => 0,
        };
        let sent = || SENT.lock().unwrap_or_else(|e| e.into_inner());
        let known = sent().as_ref().filter(|s| (&s.0, s.1, s.2) == (&path, size, at)).map(|s| s.3).or(Some(post.file).filter(|id| *id > 0));
        let mut film = known;
        loop {
            let id = match film.take() {
                Some(id) => id,
                None => self.file("film.mp4", "video/mp4", File::open(&path).map_err(error)?, size, &|n| tell(Step::Sent(n))).await?,
            };
            *sent() = Some((path.clone(), size, at, id));
            tell(Step::Sent(size));
            if STOP.load(Relaxed) {
                return Err(STOPPED.into());
            }
            tell(Step::Asked(id));
            let (id_text, cover) = (id.to_string(), cover.to_string());
            let form = [("title", post.title.trim()), ("description", post.text.trim()), ("server", post.server.trim()), ("place", &post.place), ("video_file_id", &id_text), ("poster_id", &cover)];
            let (still, never) = (AtomicU64::new(0), AtomicBool::new(false));
            let answer = watched(self.to("/api/launcher/clip")?.form(&form).send(), &still, &never, &|_| {}, QUIET).await;
            // The film may be there already. Asked once more about the same file, the forum tells what became of it.
            let lost = |why: &str| Ok(json!({ "lost": true, "message": format!("{}. Форум мог уже принять ролик: нажмите «Выложить» ещё раз, второго такого же не появится", why.trim_end_matches('.')) }));
            let answer = match answer {
                Ok(answer) => said(answer).await,
                Err(why) => return lost(&why),
            };
            match answer {
                // The forum has cleared the file away since, or it belongs to another account.
                Err(why) if known == Some(id) && why.starts_with("Файл не найден") => {}
                Ok(value) if value["ok"] != true => return lost("Ответ форума оборвался"),
                answer => return answer,
            }
        }
    }
}

/// Publishes a film in the name of the player. The page hears how much of it has gone, and when it is too late to stop.
#[tauri::command]
pub async fn film_post(app: AppHandle, name: String, post: Post) -> Result<Value> {
    let Some(token) = crate::session(&app)? else { return Err("Войдите в аккаунт форума: ролик выходит под вашим именем".into()) };
    let path = Shelf::of(&app)?.find(&name)?;
    STOP.store(false, Relaxed);
    let size = std::fs::metadata(&path).map_or(0, |m| m.len());
    // The usual client gives up when no answer comes within a minute: on a slow line a film needs more to get there.
    let http = net::builder().redirect(reqwest::redirect::Policy::none()).connect_timeout(Duration::from_secs(12)).https_only(true).build().map_err(error)?;
    let way = Way { http: &http, forum: &net::site_url("/")?, token: &token };
    way.film(path, &post, &|step| {
        let told = match step {
            Step::Sent(sent) => json!({ "sent": sent.min(size), "size": size }),
            Step::Asked(id) => json!({ "sent": size, "size": size, "asked": id }),
        };
        drop(app.emit("film-post", told));
    })
    .await
}

#[tauri::command]
pub fn film_post_stop() {
    STOP.store(true, Relaxed);
}

/// Opens the page where another site takes films. The player signs in there and gives it the file
/// himself: the launcher sends nothing to accounts that are not of the forum.
#[tauri::command]
pub fn film_site(app: AppHandle, place: String) -> Result<()> {
    let page = match &*place {
        "youtube" => "https://www.youtube.com/upload",
        "tiktok" => "https://www.tiktok.com/tiktokstudio/upload",
        _ => return Err("Такой площадки лаунчер не знает".into()),
    };
    app.opener().open_url(page, None::<&str>).map_err(error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    /// A forum that takes requests one after another and gives these answers; instead of one of 0 the line breaks.
    async fn forum(answers: Vec<(u16, Value)>) -> (Url, tokio::task::JoinHandle<Vec<(String, Vec<u8>)>>) {
        let door = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let url = Url::parse(&format!("http://{}/", door.local_addr().unwrap())).unwrap();
        let task = tokio::spawn(async move {
            let mut heard = Vec::new();
            for (status, answer) in answers {
                let (mut line, _) = door.accept().await.unwrap();
                let mut all = Vec::new();
                let head = loop {
                    let mut piece = [0; 4096];
                    let n = line.read(&mut piece).await.unwrap();
                    all.extend_from_slice(&piece[..n]);
                    if let Some(at) = all.windows(4).position(|w| w == b"\r\n\r\n") {
                        break at;
                    }
                };
                let body = all.split_off(head + 4);
                let head = String::from_utf8(all).unwrap().to_lowercase();
                let long: usize = head.lines().find_map(|l| l.strip_prefix("content-length: ")).unwrap().parse().unwrap();
                let mut body = body;
                while body.len() < long {
                    let mut piece = [0; 65536];
                    let n = line.read(&mut piece).await.unwrap();
                    body.extend_from_slice(&piece[..n]);
                }
                assert_eq!(body.len(), long);
                assert_eq!(head.matches("\r\ncontent-type: ").count(), 1, "the forum believes the first of them: {head}");
                heard.push((head, body));
                if status == 0 {
                    continue;
                }
                let answer = answer.to_string();
                line.write_all(format!("HTTP/1.1 {status} X\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{answer}", answer.len()).as_bytes()).await.unwrap();
            }
            heard
        });
        (url, task)
    }

    fn post() -> Post {
        Post { title: " Победа & бой ".into(), text: "Кровати, SkyWars".into(), server: "".into(), place: "mtock".into(), cover: "/9j/".into(), file: 0 }
    }

    /// The word to stop and the file that went last are one for the whole program.
    static TURN: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

    #[tokio::test]
    async fn a_film_goes_there_once_even_when_a_word_is_to_be_mended() {
        let _turn = TURN.lock().await;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Ролик.mp4");
        let film: Vec<u8> = (0..700_000u32).map(|i| (i % 251) as u8).collect();
        std::fs::write(&path, &film).unwrap();
        let http = Client::builder().build().unwrap();
        let (url, heard) = forum(vec![
            (200, json!({ "id": 7 })),
            (200, json!({ "id": 8 })),
            (422, json!({ "error": "Ролик не прошёл проверку: в тексте есть слово" })),
            (200, json!({ "id": 9 })),
            (200, json!({ "ok": true, "redirect": "/mtock/pobeda.5/" })),
        ])
        .await;
        let way = Way { http: &http, forum: &url, token: "secret" };
        let most = AtomicU64::new(0);
        let tell = |step: Step| {
            if let Step::Sent(n) = step {
                most.fetch_max(n, Relaxed);
            }
        };
        assert_eq!(way.film(path.clone(), &post(), &tell).await.unwrap_err(), "Ролик не прошёл проверку: в тексте есть слово");
        assert_eq!(way.film(path.clone(), &post(), &tell).await.unwrap()["redirect"], "/mtock/pobeda.5/");
        assert!(most.load(Relaxed) >= film.len() as u64);
        let heard = heard.await.unwrap();
        for (head, _) in &heard {
            let mark = head.lines().find_map(|l| l.strip_prefix("x-csrf-token: ")).unwrap();
            assert!(head.contains(&format!("cookie: fm_csrf={mark}")) && head.contains("authorization: bearer secret") && head.contains("accept: application/json"), "{head}");
        }
        // The cover, the film as it is, the words; then the cover and the words alone.
        assert_eq!(paths(&heard), ["upload", "upload", "clip", "upload", "clip"]);
        assert!(heard[0].1.windows(3).any(|w| w == [0xff, 0xd8, 0xff]));
        assert!(heard[1].1.windows(film.len()).any(|w| w == film));
        let words: std::collections::HashMap<_, _> = url::form_urlencoded::parse(&heard[4].1).into_owned().collect();
        assert_eq!((&*words["title"], &*words["video_file_id"], &*words["poster_id"], &*words["place"]), ("Победа & бой", "8", "9", "mtock"));
    }

    /// What was asked for, in its order.
    fn paths(heard: &[(String, Vec<u8>)]) -> Vec<&str> {
        heard.iter().map(|(h, _)| h.lines().next().unwrap().split(' ').nth(1).unwrap().trim_start_matches("/api/launcher/")).collect()
    }

    #[tokio::test]
    async fn an_answer_that_is_lost_is_asked_for_again_and_not_the_film() {
        let _turn = TURN.lock().await;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Ролик.mp4");
        std::fs::write(&path, b"a film").unwrap();
        let http = Client::builder().build().unwrap();
        let there = json!({ "ok": true, "message": "Этот ролик уже на форуме", "redirect": "/mtock/pobeda.5/" });
        let (url, heard) = forum(vec![(200, json!({ "id": 8 })), (0, Value::Null), (200, there.clone()), (200, there.clone())]).await;
        let way = Way { http: &http, forum: &url, token: "x" };
        let bare = Post { cover: String::new(), ..post() };
        let asked = AtomicU64::new(0);
        let tell = |step: Step| {
            if let Step::Asked(8) = step {
                asked.fetch_add(1, Relaxed);
            }
        };
        let first = way.film(path.clone(), &bare, &tell).await.unwrap();
        let words = first["message"].as_str().unwrap();
        assert!(first["lost"] == true && words.contains("ещё раз") && !words.contains(".."), "{first}");
        // The second press, and one more after the film is there.
        for _ in 0..2 {
            assert_eq!(way.film(path.clone(), &bare, &tell).await.unwrap(), there);
        }
        assert_eq!(asked.load(Relaxed), 3);
        assert_eq!(paths(&heard.await.unwrap()), ["upload", "clip", "clip", "clip"]);
    }

    #[tokio::test]
    async fn a_film_of_yesterday_is_asked_about_by_its_number() {
        let _turn = TURN.lock().await;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Ролик.mp4");
        std::fs::write(&path, b"yesterday").unwrap();
        let http = Client::builder().build().unwrap();
        let gone = json!({ "error": "Файл не найден, уже опубликован или не принадлежит вам" });
        let (url, heard) = forum(vec![(200, json!({ "ok": true, "redirect": "/mtock/x.7/" })), (422, gone), (200, json!({ "id": 12 })), (200, json!({ "ok": true }))]).await;
        let way = Way { http: &http, forum: &url, token: "x" };
        let known = |file| Post { cover: String::new(), file, ..post() };
        assert_eq!(way.film(path.clone(), &known(7), &|_| {}).await.unwrap()["redirect"], "/mtock/x.7/");
        *SENT.lock().unwrap() = None;
        // The forum has cleared it away since: then the file goes there again.
        way.film(path, &known(11), &|_| {}).await.unwrap();
        let heard = heard.await.unwrap();
        assert_eq!(paths(&heard), ["clip", "clip", "upload", "clip"]);
        assert!(String::from_utf8_lossy(&heard[0].1).contains("video_file_id=7"));
    }

    #[tokio::test]
    async fn a_film_is_stopped_before_the_forum_is_asked_and_not_after() {
        let _turn = TURN.lock().await;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Ролик.mp4");
        std::fs::write(&path, b"another film").unwrap();
        let http = Client::builder().build().unwrap();
        let (url, heard) = forum(vec![(200, json!({ "id": 9 })), (200, json!({ "ok": true, "redirect": "/mtock/x.6/" }))]).await;
        let way = Way { http: &http, forum: &url, token: "x" };
        let bare = Post { cover: String::new(), ..post() };
        // Pressed when the file has just come to its end: the words do not go, and the file need not go again.
        let last = |step: Step| STOP.store(matches!(step, Step::Sent(12)), Relaxed);
        assert_eq!(way.film(path.clone(), &bare, &last).await.unwrap_err(), STOPPED);
        STOP.store(false, Relaxed);
        // Pressed when the forum has been asked already: what it says is still heard.
        let late = |step: Step| STOP.store(matches!(step, Step::Asked(_)), Relaxed);
        let answer = way.film(path, &bare, &late).await;
        STOP.store(false, Relaxed);
        assert_eq!(answer.unwrap()["redirect"], "/mtock/x.6/");
        assert_eq!(paths(&heard.await.unwrap()), ["upload", "clip"]);
    }

    #[tokio::test]
    async fn a_refusal_says_why_and_a_dead_line_is_noticed() {
        let _turn = TURN.lock().await;
        let http = Client::builder().build().unwrap();
        let (url, _) = forum(vec![(413, json!({ "error": "Максимальный размер файла — 63 МБ" })), (502, Value::Null)]).await;
        let way = Way { http: &http, forum: &url, token: "x" };
        assert_eq!(way.file("a.mp4", "video/mp4", Cursor::new(vec![1; 9]), 9, &|_| {}).await.unwrap_err(), "Максимальный размер файла — 63 МБ");
        assert!(way.file("a.mp4", "video/mp4", Cursor::new(vec![1; 9]), 9, &|_| {}).await.unwrap_err().contains("502"));
        let never = std::future::pending();
        let quiet = watched(never, &AtomicU64::new(0), &AtomicBool::new(false), &|_| {}, Duration::from_millis(300)).await;
        assert!(quiet.unwrap_err().starts_with("Связь с форумом пропала"));
    }

    #[tokio::test]
    async fn a_large_film_is_not_even_begun() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Большой.mp4");
        File::create(&path).unwrap().set_len(MOST + 1).unwrap();
        let (http, url) = (Client::builder().build().unwrap(), Url::parse("http://127.0.0.1:9/").unwrap());
        let way = Way { http: &http, forum: &url, token: "x" };
        assert!(way.film(path, &post(), &|_| {}).await.unwrap_err().contains("64 МБ"));
    }
}
