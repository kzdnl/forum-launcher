// Made of ../stickers.js by "go run ./cmd/words launcher": change that file, not this one.
'use strict';
// A list of stickers that grows while it is scrolled: the dialog of reactions and the panel of a
// chat fill theirs with it. The launcher has the same file, launcher/ui/stickers.js.
//   grid, scroller, more, message   the parts of the list; «more» stands after the grid
//   ask(offset, signal)             asks the forum for the next part
//   choice(item)                    makes the button of a sticker
window.FMStickers = ({grid, scroller, more, message, ask, choice}) => {
  let offset = 0, hasMore = false, loading = false, controller;
  const watcher = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) load(); }, {root: scroller, rootMargin: '0px 0px 240px'})
    : null;
  const count = n => Number(n).toLocaleString('en-GB').replace(/\s/g, '\u00a0');
  function watch() {
    watcher?.disconnect();
    if (hasMore && more.isConnected) watcher?.observe(more);
  }
  async function load(again = false) {
    if (!again && (loading || !hasMore)) return;
    controller?.abort();
    controller = new AbortController();
    const {signal} = controller;
    if (again) {
      offset = 0;
      hasMore = false;
      grid.replaceChildren();
      scroller.scrollTop = 0;
    }
    loading = true;
    message.textContent = 'Loading stickers…';
    try {
      const data = await ask(offset, signal);
      if (signal.aborted) return;
      grid.append(...data.items.map(choice));
      offset = data.next;
      hasMore = Boolean(data.more);
      message.textContent = !data.total ? 'No stickers found'
        : hasMore ? `${count(grid.children.length)} of ${count(data.total)} shown` : `All stickers: ${count(data.total)}`;
    } catch (error) {
      if (!signal.aborted) message.textContent = error?.message || String(error);
    } finally {
      if (!signal.aborted) {
        loading = false;
        watch();
      }
    }
  }
  return {
    load,
    watch,
    // The list is out of sight: nothing more is asked for.
    stop() {
      watcher?.disconnect();
      controller?.abort();
      loading = false;
    },
  };
};
