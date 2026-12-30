//! Players in one network, such as a computer club, find each other at once. While the
//! player keeps «Игроки рядом» on, the launcher says on the local network every few
//! seconds who plays here and which world is open, and lists the launchers it hears.
//! Nothing leaves the local network; a player who turns it off or goes invisible stops
//! being heard within seconds.
//!
//! What keeps it working: the beacon goes to the broadcast address of every network the
//! computer is in, not only to the one Windows picks (a Hamachi or Radmin VPN adapter
//! would take it), and the list of networks is read again as Wi-Fi comes and goes. A
//! launcher that hears someone new answers them directly, so one broadcast that gets
//! through is enough for both to see each other. A broken or busy socket is opened again.
//!
//! Android also says and hears the same over Bluetooth (BluetoothNeighbours.kt), for
//! players who have no network in common. Bluetooth only finds them: they play over Wi-Fi
//! or through the world's room on the forum.

use std::collections::BTreeMap;
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::net::UdpSocket;
use tokio::sync::watch;

pub const PORT: u16 = 47320;
const EVERY: Duration = Duration::from_secs(3);
/// How often the list of networks is read again.
const NETWORKS: Duration = Duration::from_secs(20);
const VERSION: u8 = 1;

/// What one launcher says about itself.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Beacon {
    #[serde(rename = "fl")]
    pub version: u8,
    #[serde(default)]
    pub id: String,
    /// The forum name, which a friend request names.
    pub name: String,
    #[serde(default)]
    pub nick: String,
    #[serde(default)]
    pub status: String,
    /// Whether a game is open there.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub play: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub world: Option<World>,
}

/// A world the player opened to the network: friends here join it directly.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct World {
    pub port: u16,
    #[serde(default)]
    pub game: String,
    #[serde(default)]
    pub loader: String,
    #[serde(default)]
    pub title: String,
    /// The world's room on the forum, for a way in when the direct one is closed.
    #[serde(default)]
    pub room: String,
    /// The modpack of the world, which a guest installs first.
    #[serde(default)]
    pub resource: u64,
}

/// How a launcher is heard. One heard both ways is one row, and the network goes first:
/// its world can be joined directly.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "lowercase")]
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub enum Via {
    Net,
    Bluetooth,
}

impl Via {
    /// A launcher not heard for this long has left or stopped looking. Bluetooth listens
    /// only a part of the time and misses more.
    fn gone(self) -> Duration {
        Duration::from_secs(match self {
            Via::Net => 12,
            Via::Bluetooth => 40,
        })
    }
}

#[derive(Clone, Debug, Serialize)]
pub struct Neighbour {
    #[serde(flatten)]
    pub beacon: Beacon,
    /// Where the launcher is in the network; empty for one heard over Bluetooth.
    pub address: String,
    pub via: Via,
}

/// What the window shows: who is around, and what keeps a phone from hearing more.
#[derive(Clone, Debug, Default, Serialize)]
pub struct Around {
    list: Vec<Neighbour>,
    radio: String,
}

/// The launcher's side of the network: what it says, what it heard, and the switch.
pub struct Nearby {
    id: String,
    me: Mutex<Option<Beacon>>,
    heard: Mutex<BTreeMap<(String, Via), (Beacon, String, Instant)>>,
    on: Mutex<Option<watch::Sender<()>>>,
    radio: Mutex<String>,
    #[cfg(target_os = "android")]
    phone: std::sync::OnceLock<tauri::ipc::Channel>,
}

/// A beacon as Bluetooth carries it. One value there holds 512 bytes, so a longer beacon
/// goes without the world's title, and then without the world.
#[cfg(any(test, target_os = "android"))]
fn small(mut me: Beacon) -> String {
    let text = |b: &Beacon| serde_json::to_string(b).unwrap_or_default();
    if text(&me).len() > 512 {
        if let Some(w) = me.world.as_mut() {
            w.title.clear();
        }
    }
    if text(&me).len() > 512 {
        me.world = None;
    }
    text(&me)
}

fn clip(text: &str, max: usize) -> String {
    text.chars().filter(|c| !c.is_control()).take(max).collect()
}

impl Beacon {
    /// A beacon as it may be shown: known fields, short text.
    fn checked(mut self) -> Option<Beacon> {
        if self.version != VERSION || self.id.is_empty() || self.id.len() > 32 || self.name.trim().is_empty() {
            return None;
        }
        self.name = clip(self.name.trim(), 50);
        self.nick = clip(&self.nick, 16);
        if !matches!(self.status.as_str(), "online" | "dnd") {
            self.status = "online".into();
        }
        if let Some(w) = self.world.as_mut() {
            if w.port == 0 {
                self.world = None;
            } else {
                w.game = clip(&w.game, 20);
                w.loader = clip(&w.loader, 20);
                w.title = clip(&w.title, 80);
                w.room = clip(&w.room, 8);
            }
        }
        Some(self)
    }
}

impl Nearby {
    pub fn new() -> Arc<Nearby> {
        Arc::new(Nearby {
            id: hex::encode(rand::random::<[u8; 8]>()),
            me: Mutex::new(None),
            heard: Mutex::new(BTreeMap::new()),
            on: Mutex::new(None),
            radio: Mutex::new(String::new()),
            #[cfg(target_os = "android")]
            phone: Default::default(),
        })
    }

    /// What this launcher says from now on; None keeps it quiet but listening.
    pub fn announce(&self, me: Option<Beacon>) {
        *self.me.lock().unwrap_or_else(|e| e.into_inner()) = me.map(|mut b| {
            b.version = VERSION;
            b.id = self.id.clone();
            b
        });
    }

    fn list(&self) -> Vec<Neighbour> {
        let mut out: Vec<Neighbour> = self
            .heard
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .iter()
            .filter(|((_, via), (_, _, at))| at.elapsed() < via.gone())
            .map(|((_, via), (b, address, _))| Neighbour { beacon: b.clone(), address: address.clone(), via: *via })
            .collect();
        // The map keeps the two ways of one launcher together, the network first.
        out.dedup_by(|b, a| a.beacon.id == b.beacon.id);
        out.sort_by(|a, b| a.beacon.name.to_lowercase().cmp(&b.beacon.name.to_lowercase()));
        out
    }

    pub fn around(&self) -> Around {
        Around { list: self.list(), radio: self.radio.lock().unwrap_or_else(|e| e.into_inner()).clone() }
    }

    fn show(&self, app: &AppHandle) {
        let _ = app.emit("nearby", self.around());
    }

    /// Takes a beacon: whether the list changed, and whether this launcher is new here and
    /// should be answered.
    fn hear(&self, raw: &[u8], via: Via, address: String) -> Heard {
        let Some(b) = serde_json::from_slice::<Beacon>(raw).ok().and_then(Beacon::checked) else {
            return Heard::default();
        };
        if b.id == self.id {
            return Heard::default();
        }
        let mut heard = self.heard.lock().unwrap_or_else(|e| e.into_inner());
        let key = (b.id.clone(), via);
        if heard.len() >= 200 && !heard.contains_key(&key) {
            return Heard::default();
        }
        let old = heard.get(&key);
        let out = Heard { changed: old.is_none_or(|(old, at, _)| old != &b || *at != address), new: old.is_none() };
        heard.insert(key, (b, address, Instant::now()));
        out
    }

    /// Takes a word from the phone's Bluetooth: a beacon it read, or what keeps it from
    /// working. True when the window has something new to show.
    #[cfg(any(test, target_os = "android"))]
    fn told(&self, word: &str) -> bool {
        let Ok(word) = serde_json::from_str::<serde_json::Value>(word) else {
            return false;
        };
        if let Some(beacon) = word["beacon"].as_str() {
            return self.hear(beacon.as_bytes(), Via::Bluetooth, String::new()).changed;
        }
        let Some(state) = word["state"].as_str() else {
            return false;
        };
        let mut radio = self.radio.lock().unwrap_or_else(|e| e.into_inner());
        let new = *radio != state;
        *radio = state.to_owned();
        new
    }

    /// Forgets launchers gone quiet; true when the list changed.
    fn prune(&self) -> bool {
        let mut heard = self.heard.lock().unwrap_or_else(|e| e.into_inner());
        let before = heard.len();
        heard.retain(|(_, via), (_, _, at)| at.elapsed() < via.gone());
        heard.len() != before
    }

    /// The phone's part: the lock under which Wi-Fi hands over the broadcasts of others,
    /// and Bluetooth, which hears of the switch and of every change in what is said.
    #[cfg(target_os = "android")]
    fn phone(self: &Arc<Self>, app: &AppHandle, on: bool) {
        // Tauri keeps a channel for good, so there is one for the launcher's whole life.
        let heard = self.phone.get_or_init(|| {
            let (nearby, app) = (Arc::downgrade(self), app.clone());
            tauri::ipc::Channel::new(move |word| {
                let (Some(nearby), tauri::ipc::InvokeResponseBody::Json(word)) = (nearby.upgrade(), word) else {
                    return Ok(());
                };
                // A last word may come after the player stopped looking.
                let on = nearby.on.lock().unwrap_or_else(|e| e.into_inner()).is_some();
                if on && nearby.told(&word) {
                    nearby.show(&app);
                }
                Ok(())
            })
        });
        let me = self.me.lock().unwrap_or_else(|e| e.into_inner()).clone().map(small);
        if let Err(e) = crate::mobile(app, "nearby", serde_json::json!({ "on": on, "id": self.id, "beacon": me, "heard": heard })) {
            eprintln!("Игроки рядом: {e}");
        }
    }

    /// Starts or stops looking. Stopping also forgets who was heard.
    pub fn switch(self: &Arc<Self>, app: &AppHandle, on: bool) {
        {
            let mut slot = self.on.lock().unwrap_or_else(|e| e.into_inner());
            if !on {
                slot.take();
                self.heard.lock().unwrap_or_else(|e| e.into_inner()).clear();
                self.radio.lock().unwrap_or_else(|e| e.into_inner()).clear();
                self.show(app);
            } else if slot.is_none() {
                let (stop, stopped) = watch::channel(());
                *slot = Some(stop);
                tauri::async_runtime::spawn(run(app.clone(), self.clone(), stopped));
            }
        }
        #[cfg(target_os = "android")]
        self.phone(app, on);
    }
}

#[derive(Default, Debug, PartialEq)]
struct Heard {
    changed: bool,
    new: bool,
}

/// Where the beacon goes: the broadcast address of every network this computer is in,
/// then the general one for systems that list none.
fn broadcasts() -> Vec<Ipv4Addr> {
    let mut out: Vec<Ipv4Addr> = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter(|i| !i.is_loopback() && !matches!(i.oper_status, if_addrs::IfOperStatus::Down | if_addrs::IfOperStatus::NotPresent))
        .filter_map(|i| match i.addr {
            if_addrs::IfAddr::V4(v4) => broadcast_of(v4.ip, v4.netmask),
            _ => None,
        })
        .collect();
    out.push(Ipv4Addr::BROADCAST);
    out.sort();
    out.dedup();
    out
}

/// The broadcast address of a network, or None for one without neighbours: a single
/// address, a link between two points, or an address of nowhere.
fn broadcast_of(ip: Ipv4Addr, mask: Ipv4Addr) -> Option<Ipv4Addr> {
    if ip.is_unspecified() || ip.is_loopback() || ip.is_link_local() || u32::from(mask).count_ones() > 30 {
        return None;
    }
    Some(Ipv4Addr::from(u32::from(ip) | !u32::from(mask)))
}

/// Whether the world answers at that address: a firewall on the friend's computer turns
/// a direct join away, and the launcher goes through the forum instead.
pub async fn reachable(address: &str, port: u16) -> bool {
    let Ok(ip) = address.parse::<Ipv4Addr>() else {
        return false;
    };
    matches!(
        tokio::time::timeout(Duration::from_millis(1500), tokio::net::TcpStream::connect(SocketAddrV4::new(ip, port))).await,
        Ok(Ok(_))
    )
}

fn open() -> std::io::Result<UdpSocket> {
    use socket2::{Domain, Protocol, Socket, Type};
    let socket = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP))?;
    socket.set_reuse_address(true)?;
    socket.set_broadcast(true)?;
    socket.set_nonblocking(true)?;
    socket.bind(&SocketAddr::from((Ipv4Addr::UNSPECIFIED, PORT)).into())?;
    UdpSocket::from_std(socket.into())
}

async fn run(app: AppHandle, nearby: Arc<Nearby>, mut stop: watch::Receiver<()>) {
    let mut buf = vec![0u8; 2048];
    loop {
        // Bluetooth finds launchers without any network, so they are forgotten here too.
        if nearby.prune() {
            nearby.show(&app);
        }
        let socket = match open() {
            Ok(s) => s,
            // The port is taken or the network is down: try again in a while.
            Err(_) => {
                tokio::select! {
                    _ = tokio::time::sleep(Duration::from_secs(10)) => continue,
                    _ = stop.changed() => return,
                }
            }
        };
        let mut tick = tokio::time::interval(EVERY);
        let mut targets = broadcasts();
        let mut read_at = Instant::now();
        loop {
            tokio::select! {
                _ = stop.changed() => return,
                _ = tick.tick() => {
                    if read_at.elapsed() >= NETWORKS {
                        targets = broadcasts();
                        read_at = Instant::now();
                    }
                    let me = nearby.me.lock().unwrap_or_else(|e| e.into_inner()).clone();
                    if let Some(me) = me {
                        let raw = serde_json::to_vec(&me).unwrap_or_default();
                        let mut sent = 0;
                        for to in &targets {
                            if socket.send_to(&raw, (*to, PORT)).await.is_ok() {
                                sent += 1;
                            }
                        }
                        // No network takes it: they changed under the socket, open again.
                        if sent == 0 {
                            targets = broadcasts();
                            read_at = Instant::now();
                            break;
                        }
                    }
                    if nearby.prune() {
                        nearby.show(&app);
                    }
                }
                got = socket.recv_from(&mut buf) => match got {
                    Ok((n, from)) => {
                        let heard = nearby.hear(&buf[..n], Via::Net, from.ip().to_string());
                        if heard.new {
                            // Answer the newcomer directly: their broadcast got here, ours
                            // may go out through another network and never reach them.
                            let me = nearby.me.lock().unwrap_or_else(|e| e.into_inner()).clone();
                            if let Some(me) = me {
                                let _ = socket.send_to(&serde_json::to_vec(&me).unwrap_or_default(), (from.ip(), PORT)).await;
                            }
                        }
                        if heard.changed {
                            nearby.show(&app);
                        }
                    }
                    // Windows reports a refused earlier send here; it says nothing of this socket.
                    Err(e) if e.kind() == std::io::ErrorKind::ConnectionReset => {}
                    Err(_) => break,
                },
            }
        }
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(3)) => {}
            _ = stop.changed() => return,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn beacon(id: &str, name: &str) -> Vec<u8> {
        serde_json::to_vec(&Beacon { version: VERSION, id: id.into(), name: name.into(), nick: "Alex".into(), status: "online".into(), play: false, world: None }).unwrap()
    }

    #[test]
    fn hears_neighbours_not_itself() {
        let n = Nearby::new();
        let hear = |raw: &[u8]| n.hear(raw, Via::Net, "192.168.1.20".into());
        assert_eq!(hear(&beacon("aa", "Alex")), Heard { changed: true, new: true });
        // The same beacon again changes nothing; a new world changes the list, and only a
        // newcomer is answered.
        assert_eq!(hear(&beacon("aa", "Alex")), Heard::default());
        let mut with_world: Beacon = serde_json::from_slice(&beacon("aa", "Alex")).unwrap();
        with_world.world = Some(World { port: 51234, game: "1.21.1".into(), loader: "fabric".into(), title: "Остров".into(), room: String::new(), resource: 7 });
        assert_eq!(hear(&serde_json::to_vec(&with_world).unwrap()), Heard { changed: true, new: false });
        let list = n.list();
        assert_eq!(list.len(), 1);
        assert_eq!((list[0].address.as_str(), list[0].beacon.world.as_ref().unwrap().port), ("192.168.1.20", 51234));
        // Its own beacon, other programs and broken text are not neighbours.
        assert_eq!(hear(&beacon(&n.id, "Me")), Heard::default());
        assert_eq!(hear(b"[MOTD]Steve - World[/MOTD][AD]51234[/AD]"), Heard::default());
        assert_eq!(hear(&beacon("bb", "   ")), Heard::default());
        let mut odd: Beacon = serde_json::from_slice(&beacon("cc", "Очень\u{7}длинное имя игрока, которое никто не станет печатать целиком в одной строке")).unwrap();
        odd.status = "invisible".into();
        assert!(hear(&serde_json::to_vec(&odd).unwrap()).new);
        let shown = n.list().into_iter().find(|x| x.beacon.id == "cc").unwrap();
        assert!(shown.beacon.name.chars().count() <= 50 && !shown.beacon.name.contains('\u{7}'));
        assert_eq!(shown.beacon.status, "online");
        // Quiet launchers leave the list.
        quiet(&n, "aa", Via::Net, 12);
        assert!(n.prune());
        assert_eq!(n.list().len(), 1);
    }

    /// Makes a launcher last heard so many seconds ago.
    fn quiet(n: &Nearby, id: &str, via: Via, secs: u64) {
        n.heard.lock().unwrap().get_mut(&(id.to_owned(), via)).unwrap().2 -= Duration::from_secs(secs);
    }

    /// A word from the phone about a beacon it read.
    fn read(raw: &[u8]) -> String {
        serde_json::json!({ "beacon": String::from_utf8_lossy(raw) }).to_string()
    }

    #[test]
    fn one_launcher_heard_both_ways_is_one_row() {
        let n = Nearby::new();
        assert!(n.told(&read(&beacon("aa", "Alex"))));
        assert!(!n.told(&read(&beacon("aa", "Alex"))));
        let list = n.list();
        assert_eq!((list.len(), list[0].via, list[0].address.as_str()), (1, Via::Bluetooth, ""));
        // The network wins whichever came first; it is new there and is answered.
        assert_eq!(n.hear(&beacon("aa", "Alex"), Via::Net, "192.168.1.20".into()), Heard { changed: true, new: true });
        n.told(&read(&beacon("bb", "Боря")));
        let list = n.list();
        assert_eq!(list.iter().map(|x| (x.beacon.id.as_str(), x.via, x.address.as_str())).collect::<Vec<_>>(), [
            ("aa", Via::Net, "192.168.1.20"),
            ("bb", Via::Bluetooth, ""),
        ]);
        // Out of the network and still near: the row stays, now without an address.
        quiet(&n, "aa", Via::Net, 13);
        assert_eq!((n.list().len(), n.list()[0].via), (2, Via::Bluetooth));
        assert!(n.prune());
        // Bluetooth is given longer before a launcher is forgotten.
        quiet(&n, "aa", Via::Bluetooth, 39);
        assert!(!n.prune());
        quiet(&n, "aa", Via::Bluetooth, 1);
        assert!(n.prune());
        assert_eq!(n.list().len(), 1);
        assert_eq!(serde_json::to_value(n.around()).unwrap()["list"][0]["via"], "bluetooth");
    }

    #[test]
    fn the_phone_is_believed_only_so_far() {
        let n = Nearby::new();
        for word in ["", "нет", "[]", "{}", r#"{"beacon":7}"#, r#"{"beacon":""}"#, r#"{"beacon":"{\"fl\":1"}"#, r#"{"beacon":"{\"fl\":2,\"id\":\"aa\",\"name\":\"Alex\"}"}"#, r#"{"state":null}"#] {
            assert!(!n.told(word), "{word}");
        }
        assert!(!n.told(&read(&beacon(&n.id, "Me"))));
        assert!(n.list().is_empty());
        // What keeps Bluetooth from working is shown once for every change.
        assert!(n.told(r#"{"state":"off"}"#));
        assert!(!n.told(r#"{"state":"off"}"#));
        assert_eq!(n.around().radio, "off");
        assert!(n.told(r#"{"state":"on"}"#));
        // No crowd, real or made up, grows the list without end.
        for i in 0..300 {
            n.told(&read(&beacon(&format!("{i:016x}"), "Alex")));
        }
        assert_eq!(n.list().len(), 200);
        assert!(!n.told(&read(&beacon("new", "Alex"))));
        assert!(n.told(&read(&beacon("0000000000000000", "Alexander"))));
    }

    #[test]
    fn a_beacon_fits_into_bluetooth() {
        let world = World { port: 51234, game: "1.21.1".into(), loader: "fabric".into(), title: "Остров".into(), room: "ABCD2345".into(), resource: 7 };
        let me = Beacon { version: VERSION, id: "0123456789abcdef".into(), name: "Игрок".into(), nick: "Alex".into(), status: "online".into(), play: true, world: Some(world) };
        let back = |b: &Beacon| serde_json::from_str::<Beacon>(&small(b.clone())).unwrap();
        assert_eq!(back(&me), me);
        // A long title goes first: without the room nobody could join.
        let mut long = me.clone();
        long.world.as_mut().unwrap().title = "Щ".repeat(200);
        assert_eq!(back(&long).world.unwrap().room, "ABCD2345");
        assert!(small(long).len() <= 512);
        let mut odd = me;
        odd.world.as_mut().unwrap().game = "Щ".repeat(300);
        assert_eq!(back(&odd).world, None);
        assert!(small(odd).len() <= 512);
    }

    #[test]
    fn beacons_reach_every_network() {
        let ip = |s: &str| s.parse::<Ipv4Addr>().unwrap();
        assert_eq!(broadcast_of(ip("192.168.1.20"), ip("255.255.255.0")), Some(ip("192.168.1.255")));
        assert_eq!(broadcast_of(ip("10.8.3.4"), ip("255.255.0.0")), Some(ip("10.8.255.255")));
        // Hamachi gives a /8 network: still a network of neighbours.
        assert_eq!(broadcast_of(ip("25.1.2.3"), ip("255.0.0.0")), Some(ip("25.255.255.255")));
        // A link between two points, a single address and an address of nowhere are not.
        assert_eq!(broadcast_of(ip("10.0.0.1"), ip("255.255.255.252")), Some(ip("10.0.0.3")));
        assert_eq!(broadcast_of(ip("10.0.0.1"), ip("255.255.255.255")), None);
        assert_eq!(broadcast_of(ip("169.254.10.2"), ip("255.255.0.0")), None);
        let all = broadcasts();
        assert_eq!(all.last(), Some(&Ipv4Addr::BROADCAST));
    }

    #[tokio::test]
    async fn knows_when_a_world_answers() {
        let world = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = world.local_addr().unwrap().port();
        assert!(reachable("127.0.0.1", port).await);
        drop(world);
        assert!(!reachable("127.0.0.1", port).await);
        assert!(!reachable("not an address", port).await);
    }

    #[test]
    fn announces_with_its_own_id() {
        let n = Nearby::new();
        n.announce(Some(Beacon { name: "Alex".into(), ..Default::default() }));
        let me = n.me.lock().unwrap().clone().unwrap();
        assert_eq!((me.version, me.id.as_str()), (VERSION, n.id.as_str()));
        n.announce(None);
        assert!(n.me.lock().unwrap().is_none());
    }
}
