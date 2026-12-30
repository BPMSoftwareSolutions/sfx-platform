// @ts-check
// The frame a page runs in, which only a browser can give it: an opaque origin, one private port to it, and a limit on each wait. It decides
// nothing. A frame belongs to one run (run-page.v1 preview-page, arrange-live). When that run is replaced, edited or closed, its port closes and
// its wait ends with no message.

/** @param {() => Element | null} host where the frame stands, outside what the page draws again */
export function pageFrame(host) {
  /** @type {{ key: any, frame?: HTMLIFrameElement, port?: MessagePort, end?: (message: any) => void } | null} */
  let mine = null;
  const close = () => {
    const was = mine;
    mine = null;
    was?.port?.close();
    was?.frame?.remove();
    was?.end?.(null);
  };
  return {
    close,
    /** @param {any} key the run it was claimed for */
    holds: (key) => !!mine && mine.key === key,
    /** @param {any} key */
    claim(key) { close(); mine = { key }; },
    /** Open a page in a fresh frame and hear it until its last message, or null when a wait runs out or the run is over.
     * @param {any} key @param {{ page: any, src: string, title: string, wait: number }} o
     * @param {(data: any, within: (ms: number) => void) => any} heard what is posted back, once ready; nothing for the page's last message */
    open(key, { page, src, title, wait }, heard) {
      const run = mine;
      if (run?.key !== key) return Promise.resolve(null);
      const { port1: port, port2 } = new MessageChannel(), frame = document.createElement('iframe');
      frame.className = 'sr-preview-frame';
      frame.title = title;
      // Its own scripts only, on this origin: no form, no popup, no navigation of the page.
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.addEventListener('load', () => { if (mine === run) frame.contentWindow?.postMessage(page, '*', [port2]); }, { once: true });
      frame.src = src;
      return new Promise((done) => {
        let timer = 0;
        const end = (/** @type {any} */ message) => { clearTimeout(timer); done(message); };
        const within = (/** @type {number} */ ms) => { clearTimeout(timer); timer = window.setTimeout(end, ms, null); };
        Object.assign(/** @type {any} */ (run), { frame, port, end });
        within(wait);
        port.onmessage = ({ data }) => {
          const reply = heard(data, within);
          if (!reply) return end(data);
          Promise.resolve(reply).then((message) => { if (mine === run && typeof message === 'object') { within(wait); port.postMessage(message); } }, () => end(null));
        };
        host()?.append(frame);
      });
    },
    /** Lay the page out at a desk's size where no one sees it, so what it shows can be told from what it hides. It takes no focus. */
    apart() {
      const frame = mine?.frame;
      if (!frame) return;
      frame.inert = true;
      Object.assign(frame.style, { left: '-10000px', top: '0px', width: '1280px', height: '800px' });
    },
    /** Stand over its pane, cut to what every scrolling window around it shows. With no pane it is out of sight and keeps running.
     * @param {HTMLElement | null} box */
    over(box) {
      const frame = mine?.frame;
      if (!frame) return;
      if (!box) { frame.hidden = true; return; }
      if (!frame.isConnected) host()?.append(frame);
      const r = box.getBoundingClientRect();
      let { top, bottom, left, right } = r;
      for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
        if (!['auto', 'scroll', 'hidden'].includes(getComputedStyle(p).overflowY)) continue;
        const c = p.getBoundingClientRect();
        top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); left = Math.max(left, c.left); right = Math.min(right, c.right);
      }
      Object.assign(frame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
        clipPath: `inset(${Math.max(0, top - r.top)}px ${Math.max(0, r.right - right)}px ${Math.max(0, r.bottom - bottom)}px ${Math.max(0, left - r.left)}px)` });
      frame.hidden = bottom <= top || right <= left || !!box.closest('[inert]');
    },
  };
}
