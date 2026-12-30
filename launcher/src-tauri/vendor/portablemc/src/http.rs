//! This module provides various HTTP(S) request utilities, everything is based on
//! async reqwest with tokio.

use std::time::Duration;

use once_cell::sync::OnceCell;
use reqwest::{Client, ClientBuilder};


/// The user agent to be used on each HTTP request.
pub const USER_AGENT: &str = concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION"));

/// Forum Launcher: the user agent the application asked for, if any.
static AGENT: OnceCell<String> = OnceCell::new();

/// Forum Launcher: name the application in every request. Only the first call counts,
/// and it must come before the first download.
pub fn set_user_agent(agent: String) {
    let _ = AGENT.set(agent);
}

/// Forum Launcher: which proxy a request goes through, if any.
type ProxyOf = fn(&reqwest::Url) -> Option<reqwest::Url>;
static PROXY: OnceCell<ProxyOf> = OnceCell::new();

/// Forum Launcher: asked anew for every connection. Only the first call counts, and it must come
/// before the first download.
pub fn set_proxy(of: ProxyOf) {
    let _ = PROXY.set(of);
}

/// Get a new client builder for async HTTP(S) requests.
pub fn builder() -> ClientBuilder {
    // Reqwest requires a process-wide rustls crypto provider, we install ring unless
    // the application has already installed its own, so the error is ignored.
    #[allow(deprecated)]
    let _ = rustls::crypto::ring::default_provider().install_default();
    let builder = Client::builder();
    // Forum Launcher: the system checks certificates, and one that no longer gets updates may
    // lack the root of a site: those the browsers trust are added to its own.
    #[cfg(windows)]
    let builder = builder.tls_certs_merge(
        webpki_root_certs::TLS_SERVER_ROOT_CERTS.iter().filter_map(|der| reqwest::Certificate::from_der(der).ok()),
    );
    let builder = match PROXY.get() {
        Some(of) => builder.proxy(reqwest::Proxy::custom(of)),
        None => builder,
    };
    builder
        .user_agent(AGENT.get().map(String::as_str).unwrap_or(USER_AGENT))
        // Forum Launcher: a host that stops answering must fail the attempt, so the
        // download is retried or moved to a mirror instead of holding the install.
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(40))
        .tcp_keepalive(Duration::from_secs(30))
        .pool_idle_timeout(Duration::from_secs(60))
}

/// Return the singleton instance for the HTTP client to be used internally by PMC.
pub fn client() -> reqwest::Result<Client> {
    static INSTANCE: OnceCell<Client> = OnceCell::new();
    let inst = INSTANCE.get_or_try_init(|| {
        builder().build()
    })?;
    Ok(inst.clone())
}
