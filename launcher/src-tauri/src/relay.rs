//! Playing together without opening ports. A player opens their world to the network
//! and the launcher passes it to friends through the forum (internal/app/relay.go):
//! the host's launcher waits for guests and connects each of them to the world; the
//! guest's launcher listens on a local port that its game joins. Every connection
//! travels as two pipes of plain HTTPS requests, so it gets through any router, and a
//! cut request resumes from the last byte the other side confirmed.
//!
//! A network may also change without a word: Wi-Fi gives way to a mobile one, a VPN goes on, a
//! router forgets its connections. They stay open and carry nothing any more. The forum speaks
//! every two seconds to whoever listens to it, so a side that hears nothing for some seconds
//! leaves all its connections and goes on by new ones: Minecraft puts a player out who has not
//! answered it for fifteen.
//!
//! A game writes some thirty times a second. What it writes goes by one long request with
//! frames in it, and the reading stream tells how far the bytes have got. A connection
//! begins with short requests, one for every piece, and stays with them wherever a proxy
//! or an antivirus keeps a long one to itself: that costs no waiting, only requests.

use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use futures_util::StreamExt;
use reqwest::{Client, RequestBuilder, Response, StatusCode};
use serde::Deserialize;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::tcp::{OwnedReadHalf, OwnedWriteHalf};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{mpsc, watch, Notify};
use tokio::task::JoinSet;
use tokio::time::Instant;

const DATA: u8 = 0;
const PING: u8 = 1;
const EOF: u8 = 2;
const GONE: u8 = 3;
/// How far the bytes have got: an offset, and to their writer the last long request heard.
const TAKEN: u8 = 4;
/// The forum takes at most this much in one request.
const CHUNK: usize = 256 * 1024;
/// A frame longer than this is not the forum's.
const FRAME_MAX: usize = 1 << 20;
/// A connection that hears nothing of the forum for this long ends: the game itself waits no longer.
const LOST: Duration = Duration::from_secs(45);
/// The same for a room, which the forum keeps for a minute and a quarter without its host.
const ROOM_LOST: Duration = Duration::from_secs(90);
/// Times in a row the forum may say the other side reads nothing before giving up.
const FULL_TRIES: u32 = 12;

/// A long request makes way for the next one after this time or this many bytes: the forum
/// has to be able to restart, and no gate on the way passes an endless request.
const LONG_FOR: Duration = Duration::from_secs(20);
const LONG_MOST: usize = 32 << 20;
/// A long request nobody has heard of for this long is not getting through.
const UNHEARD: Duration = Duration::from_secs(8);
/// The forum speaks every two seconds. A request it says nothing to for this long is on a dead way,
/// and bytes it says nothing of go again by short requests.
const SILENT: Duration = Duration::from_secs(6);
/// A forum of release 1.4.0 says nothing to a waiting host until a guest comes or this much time is up.
const HELD: Duration = Duration::from_secs(25);
/// The slowest network that a piece has the time to get through, in bytes a second.
const SLOWEST: usize = 8 << 10;
/// Bytes sent and not confirmed: with more of them the game waits. The forum holds four.
const KEEP: usize = 2 << 20;
/// What has been taken is confirmed after this many bytes or this late.
const CONFIRM_EVERY: u64 = 64 << 10;
const CONFIRM_AFTER: Duration = Duration::from_millis(250);
/// The first pause before a long request is tried again where it did not work.
const AGAIN: Duration = Duration::from_secs(30);

/// The forum's relay, or a test server.
#[derive(Clone)]
pub struct Relay {
    base: String,
    road: watch::Sender<Road>,
    /// Makes a client that has no connections yet.
    fresh: fn() -> Option<Client>,
    silent: Duration,
    held: Duration,
}

/// The connections all requests go by. When one of them has met silence, all of them are left at
/// once: a request that takes one of the others would wait for nothing as well.
#[derive(Clone)]
struct Road {
    http: Client,
    number: u32,
}

/// One side of a relayed connection: its id and this side's key.
#[derive(Clone, Debug, Deserialize)]
pub struct End {
    pub conn: String,
    pub key: String,
}

#[derive(Deserialize)]
struct Waited {
    #[serde(default)]
    guests: Vec<Guest>,
}

#[derive(Deserialize)]
struct Guest {
    conn: String,
    key: String,
    #[serde(default)]
    name: String,
    /// Which of the room's connections it is.
    #[serde(default)]
    number: u32,
}

/// Dropping the sender of a stop signal ends everything that holds its receiver.
pub type Stop = watch::Receiver<()>;

/// Asks the forum for a connection to the host's world for every game connection.
pub type Joiner =
    Arc<dyn Fn(Client) -> Pin<Box<dyn Future<Output = Result<End, String>> + Send>> + Send + Sync>;

/// Whether an answer means "not now": the forum is busy, or a guard before it holds the request back.
fn later(status: StatusCode) -> bool {
    status == StatusCode::TOO_MANY_REQUESTS || status == StatusCode::REQUEST_TIMEOUT || !status.is_client_error()
}

/// How long after the beginning of a request that has failed the next one begins.
fn backoff(tries: u32) -> Duration {
    Duration::from_millis((250u64 << tries.min(5)).min(2000))
}

/// The first whole frame of a stream: kind, data and its length on the wire.
fn frame(buf: &[u8]) -> Option<Result<(u8, &[u8], usize), ()>> {
    if buf.len() < 5 {
        return None;
    }
    let len = u32::from_be_bytes([buf[1], buf[2], buf[3], buf[4]]) as usize;
    if len > FRAME_MAX {
        return Some(Err(()));
    }
    if buf.len() < 5 + len {
        return None;
    }
    Some(Ok((buf[0], &buf[5..5 + len], 5 + len)))
}

impl Relay {
    /// `http` is the client to begin with, and `fresh` makes another one when its connections die.
    pub fn new(base: &str, http: Client, fresh: fn() -> Option<Client>) -> Self {
        Relay { base: base.into(), road: watch::Sender::new(Road { http, number: 0 }), fresh, silent: SILENT, held: HELD }
    }

    fn url(&self, path: &str) -> String {
        format!("{}{path}", self.base)
    }

    fn road(&self) -> Road {
        self.road.borrow().clone()
    }

    /// Leaves the road a request went silent on, unless another request has done so already.
    fn leave(&self, silent: &Road) {
        if self.road.borrow().number != silent.number {
            return;
        }
        let Some(http) = (self.fresh)() else { return };
        self.road.send_if_modified(|road| {
            let still = road.number == silent.number;
            if still {
                *road = Road { http, number: silent.number + 1 };
            }
            still
        });
    }

    /// The answer to a request, or nothing when the network breaks or says nothing for so long.
    async fn answer(&self, road: &Road, patience: Duration, request: RequestBuilder) -> Option<Response> {
        match tokio::time::timeout(patience, request.send()).await {
            Ok(answer) => answer.ok(),
            Err(_) => {
                self.leave(road);
                None
            }
        }
    }

    /// The next piece of an answer: nothing at its end, an error when it breaks or goes silent.
    async fn piece<S, B>(&self, road: &Road, body: &mut S) -> Result<Option<B>, Silence>
    where
        S: futures_util::Stream<Item = reqwest::Result<B>> + Unpin,
    {
        match tokio::time::timeout(self.silent, body.next()).await {
            Ok(Some(Ok(piece))) => Ok(Some(piece)),
            Ok(_) => Ok(None),
            Err(_) => {
                self.leave(road);
                Err(Silence)
            }
        }
    }

    /// A slow network gets more time with every try.
    fn patience(&self, tries: u32) -> Duration {
        self.silent + self.silent / 3 * tries.min(6)
    }

    async fn read(&self, road: &Road, end: &End, from: u64, tries: u32) -> Option<Response> {
        let request = road
            .http
            .get(self.url("/api/relay/pipe"))
            .query(&[("c", end.conn.as_str()), ("from", &from.to_string()), ("taken", "1")])
            .header("X-Relay-Key", &end.key);
        self.answer(road, self.patience(tries), request).await
    }

    async fn write(&self, end: &End, at: u64, data: &[u8], last: bool, tries: u32) -> Option<StatusCode> {
        let mut query = vec![("c", end.conn.clone()), ("at", at.to_string())];
        if last {
            query.push(("end", "1".into()));
        }
        let road = self.road();
        let request = road
            .http
            .post(self.url("/api/relay/pipe"))
            .query(&query)
            .header("X-Relay-Key", &end.key)
            .header("Content-Type", "application/octet-stream")
            .body(data.to_vec());
        let patience = self.patience(tries) + Duration::from_secs((data.len() / SLOWEST) as u64);
        Some(self.answer(&road, patience, request).await?.status())
    }

    /// Waits for guests who have come to the room after the one with this number. Silence means a
    /// dead way only at a forum that has `spoken` before: an older one is silent while nobody comes.
    async fn wait(&self, room: &str, key: &str, after: u32, tries: u32, spoken: &mut bool) -> Result<Vec<Guest>, Option<StatusCode>> {
        let road = self.road();
        let request = road
            .http
            .get(self.url("/api/relay/wait"))
            .query(&[("room", room), ("after", &after.to_string())])
            .header("X-Relay-Key", key);
        let held = if *spoken { Duration::ZERO } else { self.held };
        let answer = self.answer(&road, held + self.patience(tries), request).await.ok_or(None)?;
        if !answer.status().is_success() {
            return Err(Some(answer.status()));
        }
        // Spaces come until there is something to say.
        let (mut body, mut said) = (answer.bytes_stream(), Vec::new());
        while let Some(piece) = self.piece(&road, &mut body).await.map_err(|_| None)? {
            *spoken |= piece.starts_with(b" ");
            said.extend_from_slice(&piece);
        }
        serde_json::from_slice::<Waited>(&said).map(|w| w.guests).map_err(|_| None)
    }

    /// Asks for a connection to the host's world. A way that says nothing is left once: the game waits.
    async fn enter(&self, join: &Joiner) -> Result<End, String> {
        for tries in 0..2 {
            let road = self.road();
            match tokio::time::timeout(self.patience(1), join(road.http.clone())).await {
                Ok(end) => return end,
                Err(_) if tries == 0 => self.leave(&road),
                Err(_) => {}
            }
        }
        Err("Форум не отвечает. Проверьте интернет и зайдите ещё раз.".into())
    }
}

/// The forum has said nothing for too long.
struct Silence;

/// What the forum has said of this side's bytes.
#[derive(Clone, Copy, Default)]
struct Told {
    /// All before this offset have arrived.
    upto: u64,
    /// The last long request it has heard.
    heard: u32,
}

/// What the two halves of a connection tell each other.
struct Talk {
    told: watch::Sender<Told>,
    /// How many of the other side's bytes the local game has.
    taken: watch::Sender<u64>,
    /// How many times the reading half has found the way dead.
    dead: watch::Sender<u32>,
}

impl Talk {
    fn new() -> Self {
        Talk { told: watch::Sender::new(Told::default()), taken: watch::Sender::new(0), dead: watch::Sender::new(0) }
    }
}

/// A frame of a long request: what it is, where its bytes belong, and the bytes.
fn placed(kind: u8, at: u64, data: &[u8]) -> Vec<u8> {
    let mut wire = Vec::with_capacity(13 + data.len());
    wire.push(kind);
    wire.extend_from_slice(&(8 + data.len() as u32).to_be_bytes());
    wire.extend_from_slice(&at.to_be_bytes());
    wire.extend_from_slice(data);
    wire
}

/// A long request that is open. Dropping it ends its body, and the forum answers.
struct Long {
    number: u32,
    road: mpsc::UnboundedSender<Vec<u8>>,
    since: Instant,
    bytes: usize,
}

/// Up sends what the local game writes, in order. Whatever fails goes again from the last byte
/// that is known to have arrived: the forum keeps every byte once.
struct Up {
    relay: Relay,
    end: End,
    talk: Arc<Talk>,
    /// Where the next byte of the game belongs.
    at: u64,
    /// The bytes before it that nobody has confirmed yet.
    kept: Vec<u8>,
    long: Option<Long>,
    number: u32,
    /// The answers to long requests that are still to come. Dropping it cuts them off.
    answers: JoinSet<(u32, reqwest::Result<StatusCode>)>,
    /// The game's bytes go by the long request; before the forum has heard it, by short ones.
    flows: bool,
    /// When a long request may be tried next: never, where the forum does not know them.
    next: Option<Instant>,
    misses: u32,
    /// Since when the forum says nothing of the bytes it was sent.
    quiet: Instant,
    /// What was confirmed of the other side's bytes, and when the rest has to be.
    confirmed: u64,
    confirm: Option<Instant>,
    dead: watch::Receiver<u32>,
}

/// The connection is over: closed, or its bytes do not fit any more.
struct Over;

impl Up {
    fn new(relay: Relay, end: End, talk: Arc<Talk>) -> Self {
        let now = Instant::now();
        Up {
            dead: talk.dead.subscribe(),
            relay,
            end,
            talk,
            at: 0,
            kept: Vec::new(),
            long: None,
            number: 0,
            answers: JoinSet::new(),
            flows: false,
            next: Some(now),
            misses: 0,
            quiet: now,
            confirmed: 0,
            confirm: None,
        }
    }

    /// Sends one piece by a request of its own and waits until it has arrived.
    async fn short(&mut self, at: u64, data: &[u8], last: bool) -> Result<(), Over> {
        let (mut tries, mut full, mut since) = (0, 0, Instant::now());
        loop {
            let asked = Instant::now();
            let answer = tokio::select! {
                answer = self.relay.write(&self.end, at, data, last, tries) => answer,
                // The reading half has found the way dead: the piece goes by the new one at once.
                Ok(()) = self.dead.changed() => {
                    (self.misses, self.next) = (0, Some(asked));
                    continue;
                }
            };
            match answer {
                Some(s) if s.is_success() => return Ok(()),
                // The other side reads slowly: the forum held the request as long as it could.
                // An answer that came at once is from a guard before it, and wants a pause.
                Some(StatusCode::TOO_MANY_REQUESTS) if full < FULL_TRIES => {
                    full += 1;
                    since = Instant::now();
                    tokio::time::sleep_until(asked + backoff(full)).await;
                }
                Some(s) if s.is_client_error() => return Err(Over),
                _ if since.elapsed() < LOST => {
                    tries += 1;
                    tokio::time::sleep_until(asked + backoff(tries)).await;
                }
                _ => return Err(Over),
            }
        }
    }

    /// Opens the next long request. Its first frame carries nothing: the forum hears it.
    fn open(&mut self) {
        self.number += 1;
        let (road, frames) = mpsc::unbounded_channel::<Vec<u8>>();
        let _ = road.send(vec![PING, 0, 0, 0, 0]);
        let body = futures_util::stream::unfold(frames, |mut frames| async move {
            frames.recv().await.map(|frame| (Ok::<_, std::io::Error>(frame), frames))
        });
        let request = self
            .relay
            .road()
            .http
            .post(self.relay.url("/api/relay/pipe"))
            .query(&[("c", self.end.conn.clone()), ("long", self.number.to_string())])
            .header("X-Relay-Key", &self.end.key)
            .header("Content-Type", "application/octet-stream")
            .body(reqwest::Body::wrap_stream(body))
            .send();
        let number = self.number;
        self.answers.spawn(async move { (number, request.await.map(|r| r.status())) });
        self.long = Some(Long { number, road, since: Instant::now(), bytes: 0 });
        self.next = None;
    }

    /// Puts a frame into the long request.
    fn put(&mut self, frame: Vec<u8>) {
        if let Some(long) = self.long.as_mut() {
            long.bytes += frame.len();
            // A request that has broken tells so by its answer.
            let _ = long.road.send(frame);
        }
    }

    /// Goes back to short requests with everything that has not arrived for certain. A long one
    /// is tried again: at once after one that has served, later and later after the others.
    async fn back(&mut self, served: bool) -> Result<(), Over> {
        self.answers.abort_all();
        self.long = None;
        self.flows = false;
        self.misses = if served { 0 } else { self.misses + 1 };
        self.next = Some(Instant::now() + if served { Duration::ZERO } else { AGAIN * (1 << self.misses.min(5)) / 2 });
        let kept = std::mem::take(&mut self.kept);
        let from = self.at - kept.len() as u64;
        for (i, piece) in kept.chunks(CHUNK).enumerate() {
            self.short(from + (i * CHUNK) as u64, piece, false).await?;
        }
        Ok(())
    }

    /// Takes the forum's word of what has arrived.
    fn hear(&mut self, told: Told) {
        let from = self.at - self.kept.len() as u64;
        let news = told.upto.saturating_sub(from).min(self.kept.len() as u64) as usize;
        self.kept.drain(..news);
        self.quiet = Instant::now();
        if !self.flows && self.long.as_ref().is_some_and(|l| told.heard >= l.number) {
            self.flows = true;
        }
    }

    /// When there is something to do without a word from anybody.
    fn due(&self) -> Instant {
        let now = Instant::now();
        let mut due = now + LONG_FOR;
        if let Some(long) = &self.long {
            due = due.min(long.since + if self.flows { LONG_FOR } else { UNHEARD });
        } else if let Some(next) = self.next {
            due = due.min(next);
        }
        if self.flows && !self.kept.is_empty() {
            due = due.min(self.quiet + SILENT);
        }
        if let Some(confirm) = self.confirm {
            due = due.min(confirm);
        }
        due
    }

    /// Does what has come due.
    async fn turn(&mut self) -> Result<(), Over> {
        let now = Instant::now();
        if self.flows && !self.kept.is_empty() && now >= self.quiet + SILENT {
            self.back(false).await?;
        }
        match &self.long {
            Some(long) if self.flows => {
                if now >= long.since + LONG_FOR || long.bytes >= LONG_MOST {
                    self.open(); // the one before ends, and the forum puts both in order
                }
            }
            Some(long) if now >= long.since + UNHEARD => {
                self.back(false).await?;
            }
            None if self.next.is_some_and(|next| now >= next) => self.open(),
            _ => {}
        }
        let taken = *self.talk.taken.borrow();
        if !self.flows || taken == self.confirmed {
            self.confirm = None;
        } else if taken - self.confirmed >= CONFIRM_EVERY || self.confirm.is_some_and(|at| now >= at) {
            self.confirmed = taken;
            self.confirm = None;
            self.put(placed(TAKEN, taken, &[]));
        } else if self.confirm.is_none() {
            self.confirm = Some(now + CONFIRM_AFTER);
        }
        Ok(())
    }

    /// The game has finished: its end goes behind all its bytes.
    async fn finish(&mut self) -> Result<(), Over> {
        if self.flows {
            self.put(placed(EOF, self.at, &[]));
            let last = self.number;
            self.long = None;
            let answered = tokio::time::timeout(SILENT, async {
                while let Some(answer) = self.answers.join_next().await {
                    if let Ok((number, Ok(status))) = answer {
                        if number == last {
                            return status.is_success();
                        }
                    }
                }
                false
            });
            if answered.await == Ok(true) {
                return Ok(());
            }
            self.back(false).await?;
        }
        self.short(self.at, &[], true).await
    }

    async fn run(&mut self, mut from_game: OwnedReadHalf) -> Result<(), Over> {
        let (mut told, mut taken) = (self.talk.told.subscribe(), self.talk.taken.subscribe());
        told.mark_changed();
        let mut buf = vec![0u8; CHUNK];
        loop {
            self.turn().await?;
            let due = self.due();
            tokio::select! {
                read = from_game.read(&mut buf), if self.kept.len() < KEEP => {
                    let n = read.unwrap_or(0);
                    if n == 0 {
                        return self.finish().await;
                    }
                    if self.flows {
                        if self.kept.is_empty() {
                            self.quiet = Instant::now();
                        }
                        self.kept.extend_from_slice(&buf[..n]);
                        self.put(placed(DATA, self.at, &buf[..n]));
                    } else {
                        self.short(self.at, &buf[..n], false).await?;
                    }
                    self.at += n as u64;
                }
                Ok(()) = told.changed() => {
                    let told = *told.borrow_and_update();
                    self.hear(told);
                }
                Ok(()) = taken.changed() => {
                    taken.borrow_and_update();
                }
                // Whatever is on its way by the dead connections goes again.
                Ok(()) = self.dead.changed() => self.back(true).await?,
                Some(answer) = self.answers.join_next() => {
                    let Ok((number, answer)) = answer else { continue };
                    let current = self.long.as_ref().is_some_and(|l| l.number == number);
                    match answer {
                        // A request that made way has been read to its end.
                        Ok(status) if status.is_success() && !current => {}
                        Ok(StatusCode::GONE) => return Err(Over),
                        // A forum that does not know long requests refuses the first one.
                        Ok(status) if status.is_client_error() && !self.flows => {
                            self.long = None;
                            self.next = None;
                        }
                        // Cut off, or answered before its end: what it carried goes again.
                        _ if self.flows || current => {
                            let served = self.flows && self.long.as_ref().is_some_and(|l| l.since.elapsed() > UNHEARD || l.number != number);
                            self.back(served).await?;
                        }
                        _ => {}
                    }
                }
                _ = tokio::time::sleep_until(due) => {}
            }
        }
    }
}

/// up sends what the local game writes until it finishes; `failed` tells that it cannot.
async fn up(relay: Relay, end: End, from_game: OwnedReadHalf, talk: Arc<Talk>, failed: Arc<Notify>) {
    if Up::new(relay, end, talk).run(from_game).await.is_err() {
        failed.notify_one();
    }
}

/// carry joins one relayed connection to a local socket: the guest's game, or on the
/// host a new connection to the world, made when the guest's first bytes arrive.
async fn carry(relay: Relay, end: End, socket: Option<TcpStream>, world: u16, mut stop: Stop) {
    let (failed, talk) = (Arc::new(Notify::new()), Arc::new(Talk::new()));
    let mut to_game: Option<OwnedWriteHalf> = None;
    let mut sender = None;
    if let Some(socket) = socket {
        let (r, w) = socket.into_split();
        to_game = Some(w);
        sender = Some(tokio::spawn(up(relay.clone(), end.clone(), r, talk.clone(), failed.clone())));
    }
    let mut from = 0u64;
    let (mut tries, mut heard) = (0, Instant::now());
    let ended = 'pipe: loop {
        let (road, asked) = (relay.road(), Instant::now());
        let resp = tokio::select! {
            r = relay.read(&road, &end, from, tries) => r,
            _ = stop.changed() => break 'pipe false,
            _ = failed.notified() => break 'pipe false,
        };
        let resp = match resp {
            Some(r) if r.status().is_success() => {
                (tries, heard) = (0, Instant::now());
                r
            }
            Some(r) if !later(r.status()) => break 'pipe false,
            _ => {
                tries += 1;
                if heard.elapsed() > LOST {
                    break 'pipe false;
                }
                tokio::time::sleep_until(asked + backoff(tries)).await;
                continue;
            }
        };
        let mut body = resp.bytes_stream();
        let mut buf: Vec<u8> = Vec::new();
        loop {
            let chunk = tokio::select! {
                c = relay.piece(&road, &mut body) => c,
                _ = stop.changed() => break 'pipe false,
                _ = failed.notified() => break 'pipe false,
            };
            let chunk = match chunk {
                Ok(Some(chunk)) => chunk,
                // The request ended or broke: the next one asks from the last byte taken.
                Ok(None) => break,
                Err(Silence) => {
                    talk.dead.send_modify(|times| *times += 1);
                    break;
                }
            };
            heard = Instant::now();
            buf.extend_from_slice(&chunk);
            let mut used = 0;
            while let Some(next) = frame(&buf[used..]) {
                let Ok((kind, data, size)) = next else {
                    break 'pipe false;
                };
                match kind {
                    DATA if !data.is_empty() => {
                        if to_game.is_none() {
                            let Ok(socket) = TcpStream::connect(("127.0.0.1", world)).await else {
                                break 'pipe false;
                            };
                            let _ = socket.set_nodelay(true);
                            let (r, w) = socket.into_split();
                            to_game = Some(w);
                            sender = Some(tokio::spawn(up(relay.clone(), end.clone(), r, talk.clone(), failed.clone())));
                        }
                        let Some(w) = to_game.as_mut() else { break 'pipe false };
                        if w.write_all(data).await.is_err() {
                            break 'pipe false;
                        }
                        from += data.len() as u64;
                        talk.taken.send_replace(from);
                    }
                    TAKEN if data.len() >= 12 => {
                        let (upto, heard) = data.split_at(8);
                        talk.told.send_replace(Told {
                            upto: u64::from_be_bytes(upto.try_into().unwrap_or_default()),
                            heard: u32::from_be_bytes([heard[0], heard[1], heard[2], heard[3]]),
                        });
                    }
                    EOF => break 'pipe true,
                    GONE => break 'pipe false,
                    _ => {}
                }
                used += size;
            }
            buf.drain(..used);
        }
    };
    match (ended, to_game, sender) {
        // The other side finished: so does this one, and the local side ends on its own.
        (true, Some(mut w), Some(sender)) => {
            let _ = w.shutdown().await;
            let wait = tokio::time::timeout(Duration::from_secs(120), sender);
            tokio::select! {
                _ = wait => {}
                _ = stop.changed() => {}
            }
        }
        // A guest who left before saying anything: there is nothing to connect.
        (true, None, _) => {
            let _ = relay.write(&end, 0, &[], true, 0).await;
        }
        (_, _, Some(sender)) => sender.abort(),
        _ => {}
    }
}

/// The game may knock first and come in a moment later: only when it has had no connection
/// for this long has the player left.
const AWAY: Duration = Duration::from_millis(2500);

/// host keeps the room open and connects every guest who comes in to the world on
/// `world`. It ends when the room closes, the forum is out of reach or `stop` fires.
/// `on_left` tells that the last connection of a guest is closed.
pub async fn host(relay: Relay, room: String, key: String, world: u16, mut stop: Stop, on_guest: impl Fn(&str) + Send + 'static, on_left: impl Fn(&str) + Send + Sync + 'static) {
    let on_left = Arc::new(on_left);
    // The connections each guest has open, and all there have been.
    let inside: Arc<Mutex<HashMap<String, (usize, usize)>>> = Arc::default();
    let (mut tries, mut heard, mut last, mut spoken) = (0, Instant::now(), 0, false);
    loop {
        let asked = Instant::now();
        let guests = tokio::select! {
            g = relay.wait(&room, &key, last, tries, &mut spoken) => g,
            _ = stop.changed() => return,
        };
        match guests {
            Ok(guests) => {
                (tries, heard) = (0, Instant::now());
                for g in guests {
                    last = last.max(g.number);
                    on_guest(&g.name);
                    {
                        let mut all = inside.lock().unwrap_or_else(|e| e.into_inner());
                        let of = all.entry(g.name.clone()).or_default();
                        *of = (of.0 + 1, of.1 + 1);
                    }
                    let end = End { conn: g.conn, key: g.key };
                    let (relay, mut stop, inside, on_left) = (relay.clone(), stop.clone(), inside.clone(), on_left.clone());
                    tokio::spawn(async move {
                        carry(relay, end, None, world, stop.clone()).await;
                        let ever = {
                            let mut all = inside.lock().unwrap_or_else(|e| e.into_inner());
                            let of = all.entry(g.name.clone()).or_default();
                            of.0 = of.0.saturating_sub(1);
                            if of.0 > 0 {
                                return;
                            }
                            of.1
                        };
                        tokio::select! {
                            _ = tokio::time::sleep(AWAY) => {}
                            _ = stop.changed() => return,
                        }
                        let gone = {
                            let mut all = inside.lock().unwrap_or_else(|e| e.into_inner());
                            all.get(&g.name) == Some(&(0, ever)) && all.remove(&g.name).is_some()
                        };
                        if gone {
                            on_left(&g.name);
                        }
                    });
                }
            }
            Err(Some(status)) if !later(status) => return,
            Err(_) => {
                tries += 1;
                if heard.elapsed() > ROOM_LOST {
                    return;
                }
                tokio::select! {
                    _ = tokio::time::sleep_until(asked + backoff(tries)) => {}
                    _ = stop.changed() => return,
                }
            }
        }
    }
}

/// guest lets the local game in through `listener`: every connection the game opens
/// gets a connection of its own to the host's world. `on_left` tells that the last of them
/// is closed.
pub async fn guest(relay: Relay, listener: TcpListener, join: Joiner, mut stop: Stop, on_error: impl Fn(String) + Send + Sync + 'static, on_left: impl Fn() + Send + Sync + 'static) {
    let (on_error, on_left) = (Arc::new(on_error), Arc::new(on_left));
    // The connections that are open, and all there have been.
    let (open, ever) = (Arc::new(AtomicUsize::new(0)), Arc::new(AtomicUsize::new(0)));
    loop {
        let accepted = tokio::select! {
            a = listener.accept() => a,
            _ = stop.changed() => return,
        };
        let Ok((socket, _)) = accepted else {
            tokio::time::sleep(Duration::from_millis(200)).await;
            continue;
        };
        let _ = socket.set_nodelay(true);
        let (relay, join, mut stop, on_error, on_left) = (relay.clone(), join.clone(), stop.clone(), on_error.clone(), on_left.clone());
        let (open, ever) = (open.clone(), ever.clone());
        open.fetch_add(1, Ordering::SeqCst);
        ever.fetch_add(1, Ordering::SeqCst);
        tokio::spawn(async move {
            match relay.enter(&join).await {
                Ok(end) => carry(relay, end, Some(socket), 0, stop.clone()).await,
                // The game sees the connection close; the launcher says why.
                Err(e) => {
                    drop(socket);
                    on_error(e);
                }
            }
            if open.fetch_sub(1, Ordering::SeqCst) > 1 {
                return;
            }
            let all = ever.load(Ordering::SeqCst);
            tokio::select! {
                _ = tokio::time::sleep(AWAY) => {}
                _ = stop.changed() => return,
            }
            if ever.load(Ordering::SeqCst) == all {
                on_left();
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::AtomicBool;

    use super::*;

    #[test]
    fn frames_come_whole() {
        let mut wire = vec![DATA, 0, 0, 0, 3, b'a', b'b', b'c', 1, 0, 0, 0, 0, EOF];
        let (kind, data, size) = frame(&wire).unwrap().unwrap();
        assert_eq!((kind, data, size), (DATA, &b"abc"[..], 8));
        let (kind, data, size) = frame(&wire[8..]).unwrap().unwrap();
        assert_eq!((kind, data.len(), size), (1, 0, 5));
        // Half a header and half a body wait for more.
        assert!(frame(&wire[13..]).is_none());
        assert!(frame(&wire[..6]).is_none());
        wire = vec![DATA, 0xff, 0, 0, 0];
        assert!(frame(&wire).unwrap().is_err());
    }

    #[test]
    fn a_piece_says_where_its_bytes_belong() {
        assert_eq!(placed(DATA, 0x0102, b"ab"), [DATA, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 1, 2, b'a', b'b']);
        assert_eq!(placed(EOF, 7, &[]), [EOF, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 7]);
        // The forum's word comes in the same shape, with the number of the long request behind.
        let wire = placed(TAKEN, 9, &3u32.to_be_bytes());
        let (kind, data, size) = frame(&wire).unwrap().unwrap();
        assert_eq!((kind, data.len(), size), (TAKEN, 12, wire.len()));
    }

    #[tokio::test]
    async fn only_what_has_not_arrived_is_kept() {
        let relay = Relay::new("http://127.0.0.1:9", Client::new(), plain);
        let end = End { conn: "c".into(), key: "k".into() };
        let mut up = Up::new(relay, end, Arc::new(Talk::new()));
        (up.at, up.kept, up.flows) = (10, b"456789".to_vec(), true);
        up.hear(Told { upto: 6, heard: 1 });
        assert_eq!(up.kept, b"6789");
        // An older word and one that knows more than was sent change nothing they should not.
        up.hear(Told { upto: 5, heard: 1 });
        assert_eq!(up.kept, b"6789");
        up.hear(Told { upto: 99, heard: 1 });
        assert!(up.kept.is_empty());
        // Where a long request does not work, it is tried later and later, but not for ever later.
        let mut pauses = Vec::new();
        for _ in 0..8 {
            let _ = up.back(false).await;
            pauses.push(up.next.unwrap().duration_since(Instant::now()).as_secs_f32().round() as u64);
        }
        assert_eq!(pauses, [30, 60, 120, 240, 480, 480, 480, 480]);
    }

    fn plain() -> Option<Client> {
        Client::builder().build().ok()
    }

    /// A forum in small. It has one connection with a single pipe, so that a game reads what it has
    /// written, and one room. It does not know long requests.
    #[derive(Default)]
    struct Small {
        bytes: Mutex<Vec<u8>>,
        guests: Mutex<usize>,
        /// As a forum of release 1.4.0, it says nothing while nobody comes, and names a guest once.
        mute: AtomicBool,
    }

    impl Small {
        /// Opens it behind a way that can go silent.
        async fn open() -> (Arc<Small>, Way) {
            let (small, gate) = (Arc::new(Small::default()), TcpListener::bind(("127.0.0.1", 0)).await.unwrap());
            let way = Way::to(&format!("http://{}", gate.local_addr().unwrap())).await;
            let own = small.clone();
            tokio::spawn(async move {
                while let Ok((s, _)) = gate.accept().await {
                    let small = own.clone();
                    tokio::spawn(async move { small.serve(s).await });
                }
            });
            (small, way)
        }
        async fn serve(&self, mut s: TcpStream) -> std::io::Result<()> {
            let mut buf = Vec::new();
            loop {
                let end = loop {
                    match buf.windows(4).position(|w| w == b"\r\n\r\n") {
                        Some(end) => break end + 4,
                        None if s.read_buf(&mut buf).await? == 0 => return Ok(()),
                        None => {}
                    }
                };
                let head = String::from_utf8_lossy(&buf.drain(..end).collect::<Vec<_>>()).to_lowercase();
                let number = |key: &str| head.split(['?', '&', ' ', '\r', '\n']).find_map(|word| word.strip_prefix(key)?.parse::<usize>().ok());
                let length = head.lines().find_map(|line| line.strip_prefix("content-length: ")?.parse::<usize>().ok());
                if head.contains("/join") {
                    s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 22\r\n\r\n{\"conn\":\"c\",\"key\":\"k\"}").await?;
                    continue;
                }
                if head.starts_with("post") {
                    let Some(length) = length else {
                        s.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await?;
                        return Ok(());
                    };
                    while buf.len() < length {
                        if s.read_buf(&mut buf).await? == 0 {
                            return Ok(());
                        }
                    }
                    let piece: Vec<u8> = buf.drain(..length).collect();
                    {
                        let mut bytes = self.bytes.lock().unwrap();
                        let known = bytes.len() - number("at=").unwrap();
                        bytes.extend_from_slice(piece.get(known..).unwrap_or_default());
                    }
                    s.write_all(b"HTTP/1.1 204 No Content\r\n\r\n").await?;
                    continue;
                }
                if self.mute.load(Ordering::SeqCst) && head.contains("/wait") {
                    let until = Instant::now() + MUTE;
                    while *self.guests.lock().unwrap() == 0 && Instant::now() < until {
                        tokio::time::sleep(Duration::from_millis(20)).await;
                    }
                    let come = std::mem::take(&mut *self.guests.lock().unwrap());
                    let all: Vec<_> = (0..come).map(|_| serde_json::json!({"conn": "c", "key": "k", "name": "guest"})).collect();
                    let said = serde_json::json!({ "guests": all }).to_string();
                    s.write_all(format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n{said}", said.len()).as_bytes()).await?;
                    continue;
                }
                s.write_all(b"HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n").await?;
                if let Some(after) = number("after=") {
                    while *self.guests.lock().unwrap() <= after {
                        s.write_all(b" ").await?;
                        tokio::time::sleep(Duration::from_millis(50)).await;
                    }
                    let all: Vec<_> = (after + 1..=*self.guests.lock().unwrap()).map(|n| serde_json::json!({"conn": "c", "key": "k", "name": format!("guest {n}"), "number": n})).collect();
                    return s.write_all(serde_json::json!({ "guests": all }).to_string().as_bytes()).await;
                }
                let mut at = number("from=").unwrap();
                loop {
                    let more = self.bytes.lock().unwrap()[at..].to_vec();
                    at += more.len();
                    let mut frame = vec![if more.is_empty() { PING } else { DATA }];
                    frame.extend_from_slice(&(more.len() as u32).to_be_bytes());
                    frame.extend_from_slice(&more);
                    s.write_all(&frame).await?;
                    tokio::time::sleep(Duration::from_millis(10)).await;
                }
            }
        }
    }

    /// How long a small forum of release 1.4.0 keeps silent.
    const MUTE: Duration = Duration::from_millis(1500);

    /// A launcher that notices the silence of a small forum soon.
    fn quick(way: &Way) -> Relay {
        Relay { silent: Duration::from_millis(400), held: MUTE * 2, ..Relay::new(&way.base, plain().unwrap(), plain) }
    }

    /// The connections stay open and carry nothing any more: the game goes on by new ones, with
    /// every byte once.
    #[tokio::test]
    async fn a_player_stays_when_the_network_dies_without_a_word() {
        // A computer busy with other builds stretches every pause: one quiet run of three is enough,
        // but no byte may be lost in any.
        let mut longest = longest_silence().await;
        for _ in 0..2 {
            if longest < Duration::from_secs(4) {
                break;
            }
            longest = longest_silence().await;
        }
        assert!(longest < Duration::from_secs(4), "{longest:?}");
    }

    async fn longest_silence() -> Duration {
        let (_small, way) = Small::open().await;
        let gate = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let game = TcpStream::connect(gate.local_addr().unwrap()).await.unwrap();
        let (_plays, stop) = watch::channel(());
        tokio::spawn(carry(quick(&way), End { conn: "c".into(), key: "k".into() }, Some(gate.accept().await.unwrap().0), 0, stop));
        let (mut r, mut w) = game.into_split();
        let writes = async {
            for i in 0..300u64 {
                w.write_all(&i.to_be_bytes()).await.unwrap();
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        };
        let reads = async {
            let mut longest = Duration::ZERO;
            for i in 0..300u64 {
                let (mut packet, asked) = ([0u8; 8], Instant::now());
                tokio::time::timeout(Duration::from_secs(20), r.read_exact(&mut packet)).await.expect("the game hangs").unwrap();
                assert_eq!(u64::from_be_bytes(packet), i, "a packet was lost or came twice");
                longest = longest.max(asked.elapsed());
            }
            longest
        };
        let trouble = async {
            tokio::time::sleep(Duration::from_millis(700)).await;
            way.hush(Duration::from_millis(50)).await;
            tokio::time::sleep(Duration::from_millis(900)).await;
            way.hush(Duration::from_millis(300)).await;
        };
        let (_, longest, _) = tokio::join!(writes, reads, trouble);
        assert!(longest > Duration::from_millis(250), "there was no silence: {longest:?}");
        longest
    }

    /// The answer that names a guest goes into a dead connection: the next one names them again, and once.
    #[tokio::test]
    async fn a_guest_is_met_after_the_hosts_network_has_died() {
        let (small, way) = Small::open().await;
        let (_open, stop) = watch::channel(());
        let (came, mut names) = mpsc::unbounded_channel();
        tokio::spawn(host(quick(&way), "room".into(), "key".into(), 9, stop, move |name| came.send(name.to_owned()).unwrap(), |_| {}));
        let mut met = async || tokio::time::timeout(Duration::from_secs(10), names.recv()).await.expect("the host does not hear of the guest").unwrap();
        tokio::time::sleep(Duration::from_millis(200)).await;
        *small.guests.lock().unwrap() = 1;
        assert_eq!(met().await, "guest 1");
        tokio::time::sleep(Duration::from_millis(200)).await;
        way.silent.send_replace(true);
        *small.guests.lock().unwrap() = 2;
        tokio::time::sleep(Duration::from_millis(300)).await;
        way.silent.send_replace(false);
        assert_eq!(met().await, "guest 2");
        *small.guests.lock().unwrap() = 3;
        assert_eq!(met().await, "guest 3");
    }

    /// The launcher may be newer than the forum: the silence of one that does not know the spaces is
    /// no broken way, and a guest it names once is met.
    #[tokio::test]
    async fn a_host_waits_calmly_at_a_forum_that_says_nothing() {
        let (small, way) = Small::open().await;
        small.mute.store(true, Ordering::SeqCst);
        let relay = quick(&way);
        let (_open, stop) = watch::channel(());
        let (came, mut names) = mpsc::unbounded_channel();
        tokio::spawn(host(relay.clone(), "room".into(), "key".into(), 9, stop, move |name| came.send(name.to_owned()).unwrap(), |_| {}));
        tokio::time::sleep(MUTE * 2 + MUTE / 2).await;
        assert_eq!(relay.road().number, 0, "the silence was taken for a broken way");
        *small.guests.lock().unwrap() = 1;
        let met = tokio::time::timeout(Duration::from_secs(5), names.recv()).await.expect("the host does not hear of the guest");
        assert_eq!(met.as_deref(), Some("guest"));
    }

    /// A connection that has rested since the network changed is dead: a guest who comes in now does
    /// not wait for it.
    #[tokio::test]
    async fn a_guest_does_not_wait_for_a_dead_connection() {
        let (_small, way) = Small::open().await;
        let relay = quick(&way);
        let end = End { conn: "c".into(), key: "k".into() };
        assert_eq!(relay.write(&end, 0, b"x", false, 0).await, Some(StatusCode::NO_CONTENT));
        way.hush(Duration::from_millis(50)).await;
        let base = way.base.clone();
        let join: Joiner = Arc::new(move |http| {
            let address = format!("{base}/join");
            Box::pin(async move { http.post(address).send().await.map_err(|e| e.to_string())?.json().await.map_err(|e: reqwest::Error| e.to_string()) })
        });
        let entered = tokio::time::timeout(Duration::from_secs(10), relay.enter(&join)).await.expect("the game waits for a dead connection");
        assert_eq!(entered.unwrap().conn, "c");
        assert_eq!(relay.road().number, 1, "the dead connection was not taken");
    }

    /// The stand of the forum's relay (internal/app/relay_stand_test.go says how to start it),
    /// a world behind it and the way in for games. A run:
    ///   RELAY_TEST_BASE=http://127.0.0.1:18555 cargo test relay -- --ignored --test-threads=1
    struct Stand {
        base: String,
        http: Client,
        /// Where a game joins the friend's world.
        port: u16,
        guests: Arc<std::sync::Mutex<Vec<String>>>,
        gone: Arc<std::sync::Mutex<Vec<String>>>,
        left: Arc<AtomicUsize>,
        _stop: watch::Sender<()>,
    }

    /// The way of one launcher to the forum, which can go silent: the connections that are open stay
    /// so and carry nothing any more, as when a phone leaves its Wi-Fi or a router forgets them.
    struct Way {
        base: String,
        silent: watch::Sender<bool>,
    }

    impl Way {
        async fn to(base: &str) -> Way {
            let gate = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
            let way = Way { base: format!("http://{}", gate.local_addr().unwrap()), silent: watch::Sender::new(false) };
            let (forum, silent) = (base.trim_start_matches("http://").to_owned(), way.silent.clone());
            tokio::spawn(async move {
                while let Ok((mut near, _)) = gate.accept().await {
                    let (forum, mut hush) = (forum.clone(), silent.subscribe());
                    tokio::spawn(async move {
                        // One that begins in the silence is as dead as those that were open before it.
                        if !*hush.borrow_and_update() {
                            let Ok(mut far) = TcpStream::connect(&forum).await else { return };
                            tokio::select! {
                                _ = tokio::io::copy_bidirectional(&mut near, &mut far) => return,
                                _ = hush.changed() => tokio::time::sleep(Duration::from_secs(300)).await,
                            }
                        }
                        tokio::time::sleep(Duration::from_secs(300)).await;
                    });
                }
            });
            way
        }
        /// Silence for so long. What is open then never comes back, what is made after it works.
        async fn hush(&self, time: Duration) {
            self.silent.send_replace(true);
            tokio::time::sleep(time).await;
            self.silent.send_replace(false);
        }
    }

    impl Stand {
        /// `world` is what the world does with a guest's connection.
        async fn new<F: std::future::Future<Output = ()> + Send + 'static>(world: fn(TcpStream) -> F) -> Stand {
            let base = std::env::var("RELAY_TEST_BASE").expect("RELAY_TEST_BASE");
            Stand::by(world, base.clone(), base.clone(), base).await
        }
        /// The same with a way of its own to the forum for the launcher of the host and of the guest.
        async fn by<F: std::future::Future<Output = ()> + Send + 'static>(world: fn(TcpStream) -> F, base: String, hosts: String, guests_way: String) -> Stand {
            let http = plain().unwrap();
            let relay = Relay::new(&hosts, http.clone(), plain);
            let opened: serde_json::Value = http.post(format!("{base}/test/open")).send().await.unwrap().json().await.unwrap();
            let (room, key) = (opened["room"].as_str().unwrap().to_owned(), opened["key"].as_str().unwrap().to_owned());
            let lan = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
            let lan_port = lan.local_addr().unwrap().port();
            tokio::spawn(async move {
                while let Ok((s, _)) = lan.accept().await {
                    let _ = s.set_nodelay(true);
                    tokio::spawn(world(s));
                }
            });
            let (stop_tx, stop) = watch::channel(());
            let guests = Arc::new(std::sync::Mutex::new(Vec::new()));
            let gone = Arc::new(std::sync::Mutex::new(Vec::new()));
            let (seen, told) = (guests.clone(), gone.clone());
            tokio::spawn(host(
                relay.clone(),
                room.clone(),
                key,
                lan_port,
                stop.clone(),
                move |name| seen.lock().unwrap().push(name.to_owned()),
                move |name| told.lock().unwrap().push(name.to_owned()),
            ));
            let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let relay = Relay::new(&guests_way, http.clone(), plain);
            let join: Joiner = Arc::new(move |http| {
                let (base, room) = (guests_way.clone(), room.clone());
                Box::pin(async move {
                    let r = http.post(format!("{base}/test/join?room={room}")).send().await.map_err(|e| e.to_string())?;
                    r.json::<End>().await.map_err(|e| e.to_string())
                })
            });
            let left = Arc::new(AtomicUsize::new(0));
            let away = left.clone();
            tokio::spawn(guest(relay, listener, join, stop, |e| panic!("join: {e}"), move || {
                away.fetch_add(1, Ordering::SeqCst);
            }));
            Stand { base, http, port, guests, gone, left, _stop: stop_tx }
        }
        /// How many requests the stand has seen since the world was opened.
        async fn asked(&self) -> (u64, u64) {
            let v: serde_json::Value = self.http.get(format!("{}/test/asked", self.base)).send().await.unwrap().json().await.unwrap();
            (v["writes"].as_u64().unwrap_or(0), v["reads"].as_u64().unwrap_or(0))
        }
    }

    /// A world that answers every line with the line upper-cased, and with the number of
    /// bytes it got when the guest says "count".
    async fn lines(mut s: TcpStream) {
        let mut got = 0usize;
        let mut buf = vec![0u8; 65536];
        let mut line = Vec::new();
        loop {
            let n = s.read(&mut buf).await.unwrap_or(0);
            if n == 0 {
                let _ = s.shutdown().await;
                return;
            }
            got += n;
            for &b in &buf[..n] {
                if b == b'\n' {
                    let text = String::from_utf8_lossy(&line).to_string();
                    let answer = if text == "count" { format!("{got}\n") } else { format!("{}\n", text.to_uppercase()) };
                    s.write_all(answer.as_bytes()).await.unwrap();
                    line.clear();
                } else if line.len() < 64 {
                    line.push(b);
                }
            }
        }
    }

    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn worlds_travel_through_the_forum() {
        let stand = Stand::new(lines).await;
        let port = stand.port;
        // Two games at once, each with its own connection.
        let mut games = Vec::new();
        for i in 0..2 {
            games.push(tokio::spawn(async move {
                let mut s = TcpStream::connect(("127.0.0.1", port)).await.unwrap();
                s.write_all(format!("hello {i}\n").as_bytes()).await.unwrap();
                let mut answer = vec![0u8; 64];
                let n = tokio::time::timeout(Duration::from_secs(10), s.read(&mut answer)).await.unwrap().unwrap();
                assert_eq!(&answer[..n], format!("HELLO {i}\n").as_bytes());
                // Three megabytes go through a pipe that holds four, in pieces.
                let big = vec![b'x'; 3 << 20];
                s.write_all(&big).await.unwrap();
                s.write_all(b"\ncount\n").await.unwrap();
                let mut text = String::new();
                let mut buf = vec![0u8; 256];
                while !text.ends_with('\n') || text.lines().count() < 2 {
                    let n = tokio::time::timeout(Duration::from_secs(30), s.read(&mut buf)).await.unwrap().unwrap();
                    assert!(n > 0, "the world closed early: {text:?}");
                    text.push_str(&String::from_utf8_lossy(&buf[..n]));
                }
                let total = format!("hello {i}\n").len() + (3 << 20) + "\ncount\n".len();
                assert!(text.lines().any(|l| l == total.to_string()), "{text:?}");
                // Closing the game closes the world's side too.
                s.shutdown().await.unwrap();
                let n = tokio::time::timeout(Duration::from_secs(10), s.read(&mut buf)).await.unwrap().unwrap();
                assert_eq!(n, 0);
            }));
        }
        for g in games {
            g.await.unwrap();
        }
        assert_eq!(stand.guests.lock().unwrap().len(), 2);
        // Both have left: that is told once, a little later, on both sides.
        assert_eq!(stand.left.load(Ordering::SeqCst), 0);
        assert!(stand.gone.lock().unwrap().is_empty());
        tokio::time::sleep(AWAY * 2).await;
        assert_eq!(stand.left.load(Ordering::SeqCst), 1);
        assert_eq!(stand.gone.lock().unwrap().len(), 1);
    }

    async fn echo(mut s: TcpStream) {
        let (mut r, mut w) = s.split();
        let _ = tokio::io::copy(&mut r, &mut w).await;
        let _ = w.shutdown().await;
    }

    /// Plays like a game for RELAY_TEST_SECS seconds: twenty small packets a second from the
    /// guest, each of them answered. Tells the way there and back and the requests it took.
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn a_game_is_played_through_the_forum() {
        let secs = std::env::var("RELAY_TEST_SECS").ok().and_then(|s| s.parse().ok()).unwrap_or(30u64);
        let stand = Stand::new(echo).await;
        play(&stand, secs).await;
    }

    /// The game itself throws a player out after thirty seconds without a word. A network that has
    /// changed under it must be back well before that, whoever of the two it was, and lose nothing.
    #[tokio::test(flavor = "multi_thread")]
    #[ignore]
    async fn a_game_outlives_a_silent_network() {
        let base = std::env::var("RELAY_TEST_BASE").expect("RELAY_TEST_BASE");
        let (hosts, guests) = (Way::to(&base).await, Way::to(&base).await);
        let stand = Stand::by(echo, base, hosts.base.clone(), guests.base.clone()).await;
        let trouble = async {
            tokio::time::sleep(Duration::from_secs(4)).await;
            guests.hush(Duration::from_millis(200)).await;
            tokio::time::sleep(Duration::from_secs(14)).await;
            hosts.hush(Duration::from_millis(200)).await;
            tokio::time::sleep(Duration::from_secs(14)).await;
            guests.hush(Duration::from_secs(8)).await;
        };
        let (longest, _) = tokio::join!(play(&stand, 52), trouble);
        assert!(longest < 20_000.0, "the game would have thrown the player out: {longest:.0} ms");
        // Nobody was seen leaving, and the room of the host is still there.
        assert!(stand.gone.lock().unwrap().is_empty());
        assert_eq!(stand.left.load(Ordering::SeqCst), 0);
    }

    /// Plays for so many seconds and returns the longest way there and back in milliseconds.
    async fn play(stand: &Stand, secs: u64) -> f64 {
        let s = TcpStream::connect(("127.0.0.1", stand.port)).await.unwrap();
        s.set_nodelay(true).unwrap();
        let (mut r, mut w) = s.into_split();
        let sent = Arc::new(std::sync::Mutex::new(Vec::new()));
        let times = sent.clone();
        let writer = tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_millis(50));
            for i in 0..secs * 20 {
                tick.tick().await;
                times.lock().unwrap().push(Instant::now());
                let mut packet = [0u8; 40];
                packet[..8].copy_from_slice(&i.to_be_bytes());
                w.write_all(&packet).await.unwrap();
            }
            w
        });
        let mut ways = Vec::new();
        let mut packet = [0u8; 40];
        for i in 0..secs * 20 {
            tokio::time::timeout(Duration::from_secs(30), r.read_exact(&mut packet)).await.expect("the game hangs").unwrap();
            assert_eq!(packet[..8], i.to_be_bytes(), "a packet was lost or came twice");
            ways.push(sent.lock().unwrap()[i as usize].elapsed().as_secs_f64() * 1000.0);
        }
        let (writes, reads) = stand.asked().await;
        let mut calm = ways[ways.len() / 3..].to_vec();
        calm.sort_by(f64::total_cmp);
        let longest = ways.iter().copied().fold(0.0, f64::max);
        println!(
            "{secs} s: writes {writes}, reads {reads}; there and back: median {:.0} ms, 95 of 100 {:.0} ms, longest {:.0} ms, longest of all {longest:.0} ms",
            calm[calm.len() / 2],
            calm[calm.len() * 95 / 100],
            calm[calm.len() - 1],
        );
        drop(writer.await.unwrap());
        longest
    }
}
