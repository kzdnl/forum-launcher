//! What the program says, in the language of the player: a phrase is looked for whole, then by
//! the words between its values. The pages do the same in `launcher/ui/tongue.js`.

use super::{now, TONGUES};
use std::{collections::HashMap, sync::OnceLock};

struct Pattern {
    words: Vec<&'static str>,
    holes: Vec<usize>,
    letters: usize,
    said: &'static str,
}
struct Book {
    whole: HashMap<&'static str, &'static str>,
    parted: Vec<Pattern>,
}
fn russian(c: char) -> bool {
    matches!(c, 'А'..='я' | 'Ё' | 'ё')
}
/// Parts a phrase at its values: `{1}`, `{2}`.
fn part(key: &str) -> (Vec<&str>, Vec<usize>) {
    let (mut words, mut holes, mut from, mut at) = (Vec::new(), Vec::new(), 0, 0);
    while let Some(open) = key[at..].find('{').map(|i| at + i) {
        let close = key[open..].find('}').map(|i| open + i);
        match close.and_then(|c| Some((c, key[open + 1..c].parse().ok()?))) {
            Some((close, n)) => {
                words.push(&key[from..open]);
                holes.push(n);
                from = close + 1;
                at = from;
            }
            None => at = open + 1,
        }
    }
    words.push(&key[from..]);
    (words, holes)
}
fn book(code: &str) -> Option<&'static Book> {
    static BOOKS: OnceLock<HashMap<&'static str, Book>> = OnceLock::new();
    BOOKS
        .get_or_init(|| {
            TONGUES
                .iter()
                .map(|t| {
                    let list = t.book.find('[').zip(t.book.rfind(']')).map_or("[]", |(a, b)| &t.book[a..=b]);
                    let list: Vec<(String, String)> = serde_json::from_str(list).unwrap_or_default();
                    // It is read once and lives as long as the launcher.
                    let list: Vec<(&'static str, &'static str)> = list.into_iter().map(|(k, v)| (&*k.leak(), &*v.leak())).collect();
                    let mut parted: Vec<Pattern> = list
                        .iter()
                        .filter_map(|(key, said)| {
                            let (words, holes) = part(key);
                            let letters = words.iter().flat_map(|w| w.chars()).filter(|c| russian(*c)).count();
                            (!holes.is_empty() && letters > 3).then_some(Pattern { words, holes, letters, said })
                        })
                        .collect();
                    parted.sort_by_key(|p| std::cmp::Reverse(p.letters));
                    (t.code, Book { whole: list.into_iter().collect(), parted })
                })
                .collect()
        })
        .get(code)
}
impl Pattern {
    fn take<'a>(&self, text: &'a str) -> Option<Vec<&'a str>> {
        let last = self.words.len() - 1;
        let body = text.strip_prefix(self.words[0])?.strip_suffix(self.words[last])?;
        let (mut holes, mut rest) = (Vec::new(), body);
        for word in &self.words[1..last] {
            let at = rest.find(word)?;
            holes.push(&rest[..at]);
            rest = &rest[at + word.len()..];
        }
        holes.push(rest);
        Some(holes)
    }
}
impl Book {
    fn phrase(&self, text: &str) -> Option<String> {
        if let Some(said) = self.whole.get(text) {
            return Some((*said).to_owned());
        }
        self.parted.iter().find_map(|p| {
            let values = p.take(text)?;
            let mut out = p.said.to_owned();
            for (i, (n, value)) in p.holes.iter().zip(values).enumerate() {
                // A name in quotes is somebody's own.
                let value = if p.words[i].ends_with('«') { value.to_owned() } else { self.say(value) };
                out = out.replace(&format!("{{{n}}}"), &value);
            }
            Some(out)
        })
    }
    fn say(&self, text: &str) -> String {
        if !text.chars().any(russian) {
            return text.to_owned();
        }
        let core = text.trim();
        match self.phrase(core) {
            Some(said) => text.replacen(core, &said, 1),
            None => text.to_owned(),
        }
    }
}
/// A text of the program in the language of the player.
pub fn say(text: &str) -> String {
    match now().and_then(book) {
        Some(book) => book.say(text),
        None => text.to_owned(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_the_program_says_is_translated() {
        let book = book("en").unwrap();
        assert!(book.whole.len() > 500, "{}", book.whole.len());
        for (text, said) in [
            ("Архив повреждён", "The archive is damaged"),
            (" Архив повреждён\n", " The archive is damaged\n"),
            ("Загрузка Forum Launcher 2.0.0", "Downloading Forum Launcher 2.0.0"),
            ("Не удалось загрузить client.jar (нет связи)", "Could not download client.jar (no connection)"),
            ("ему нужен «Архив повреждён»", "it needs “Архив повреждён”"),
            ("a plain text", "a plain text"),
            ("Такого текста в лаунчере нет вовсе", "Такого текста в лаунчере нет вовсе"),
        ] {
            assert_eq!(book.say(text), said);
        }
    }
}
