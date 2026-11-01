import { el } from './circuit-viewer.js';

export const FOOTER_NAVIGATION = [
  { href: '/circuit/home', label: 'Home' },
  { href: '/circuit/explorer', label: 'Live Circuit' },
  { href: '/healthz', label: 'Status' }
];

export function mountFooter(links = FOOTER_NAVIGATION) {
  const root = document.getElementById('region-footer');
  if (!root) return;
  const contents = el('div', { class: 'wrap' }, [
    el('img', { src: '/circuit/assets/sfx-logo-wordmark.png', alt: 'SFX' }),
    el('span', { class: 'credit', text: 'SideFX / a BPM Intelligence product' }),
    el('nav', { class: 'links', 'aria-label': 'Footer' }, links.map(({ href, label }) => el('a', { href, text: label }))),
    el('span', { class: 'release', id: 'release' })
  ]);
  root.replaceChildren(el('footer', { class: 'site-footer' }, [contents]));
}
