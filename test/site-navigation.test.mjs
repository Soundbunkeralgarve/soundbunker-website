import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../site-navigation.js', import.meta.url), 'utf8');

// Model the visible header rather than exposing a particular CSS media query to
// the controller. Different existing pages use different header switch points.
function headerAt({ width, compactAt }) {
  const listeners = new Map();
  const resizeListeners = [];
  const mediaListeners = [];
  const document = { activeElement: null };
  const classes = () => {
    const values = new Set();
    return {
      toggle(name, enabled) { enabled ? values.add(name) : values.delete(name); },
      contains: name => values.has(name),
    };
  };
  const node = () => ({
    attributes: new Map(),
    classList: classes(),
    disabled: false,
    getClientRects: () => [{}],
    setAttribute(name, value) { this.attributes.set(name, value); },
    getAttribute(name) { return this.attributes.get(name) ?? null; },
    addEventListener(name, handler) { this[name] = handler; },
    focus() { document.activeElement = this; },
  });
  const toggle = node();
  toggle.setAttribute('aria-expanded', 'false');
  toggle.getClientRects = () => width <= compactAt ? [{}] : [];
  const firstLink = node();
  const lastLink = node();
  firstLink.href = 'https://www.soundbunker.pt/plugins';
  lastLink.href = 'https://www.soundbunker.pt/shop.html';
  const nav = node();
  nav.querySelectorAll = selector => {
    if (selector === '.navigation-group') return [];
    if (selector === 'a,button' || selector === 'a') return [firstLink, lastLink];
    return [];
  };
  const header = node();
  header.querySelector = selector => selector === '#site-nav' ? nav : selector === '.menu-toggle' ? toggle : null;
  header.querySelectorAll = () => [];
  document.querySelector = selector => selector === '.unified-header' ? header : null;
  document.addEventListener = (name, handler) => listeners.set(name, handler);
  document.documentElement = { lang: 'en', classList: classes() };
  vm.runInNewContext(source, {
    document,
    window: { addEventListener: (name, handler) => { if (name === 'resize') resizeListeners.push(handler); } },
    MutationObserver: class { observe() {} },
    location: { pathname: '/', href: 'https://www.soundbunker.pt/' },
    URL,
    matchMedia: query => {
      const limit = Number(/max-width:\s*(\d+)px/.exec(query)?.[1]);
      return {
        get matches() { return width <= limit; },
        addEventListener(name, handler) { if (name === 'change') mediaListeners.push({ limit, handler }); },
      };
    },
  });
  return {
    document, toggle, firstLink, lastLink,
    key(event) { listeners.get('keydown')(event); },
    resize(nextWidth) {
      const previous = width;
      width = nextWidth;
      mediaListeners.forEach(({ limit, handler }) => { if ((previous <= limit) !== (width <= limit)) handler(); });
      resizeListeners.forEach(handler => handler());
    },
  };
}

for (const scenario of [
  { name: 'premium header between 1100px and 1280px', width: 1200, compactAt: 1280, desktopWidth: 1300 },
  { name: 'base header at its own 1100px switch point', width: 1050, compactAt: 1100, desktopWidth: 1150 },
]) {
  test(`${scenario.name}: open menu traps keyboard focus and releases page scrolling on desktop`, () => {
    const view = headerAt(scenario);
    view.toggle.click();
    assert.equal(view.toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(view.document.documentElement.classList.contains('navigation-open'), true);

    let prevented = false;
    view.lastLink.focus();
    view.key({ key: 'Tab', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(view.document.activeElement, view.toggle);

    view.resize(scenario.desktopWidth);
    assert.equal(view.toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(view.document.documentElement.classList.contains('navigation-open'), false);
  });
}
