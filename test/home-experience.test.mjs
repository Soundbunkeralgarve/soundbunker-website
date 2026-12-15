import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../home-experience.js', import.meta.url), 'utf8');
function fixture(hash = '', { missing = false, partial = false, unavailableHistory = false } = {}) {
  const nodes = new Map(), historyCalls = [], windowEvents = {};
  let focused;
  class Node {
    constructor(id, classes = []) {
      this.id = id; this.attrs = {}; this.children = []; this.events = {};
      this.classes = new Set(classes); this.hidden = false; this.scrolled = 0;
      this.classList = { contains: c => this.classes.has(c), add: c => this.classes.add(c) };
      if (id) nodes.set(id, this);
    }
    contains(node) { return node === this || this.children.some(child => child.contains(node)); }
    getAttribute(name) { return name === 'id' ? this.id : this.attrs[name]; }
    setAttribute(name, value) { this.attrs[name] = value; }
    addEventListener(name, fn) { this.events[name] = fn; }
    focus() { focused = this; }
    scrollIntoView() { this.scrolled++; }
    fire(type, details = {}) {
      const event = { button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...details };
      this.events[type]?.(event);
      return event;
    }
  }
  const root = new Node('services'), nav = new Node('');
  const panels = ['music-services', 'remote-services', 'digital-services'].map(id => new Node(id, ['sp-group']));
  const tabs = panels.map(panel => {
    const tab = new Node(''); tab.attrs.href = '#' + panel.id; return tab;
  });
  const heading = new Node('digital-services-title'); panels[2].children.push(heading);
  const pricing = new Node('pricing'), contact = new Node('contact');
  root.children = [nav, pricing, ...panels]; nav.children = tabs;
  root.querySelector = selector => selector === '.sp-jumps' ? nav : null;
  nav.querySelectorAll = () => tabs;
  if (partial) nodes.delete('remote-services');
  const document = { querySelector: () => missing ? null : root, getElementById: id => nodes.get(id) || null };
  const window = {
    location: { hash },
    history: { state: { existing: true }, replaceState(state, title, nextHash) {
      if (unavailableHistory) throw Error('History unavailable');
      historyCalls.push({ state, nextHash }); window.location.hash = nextHash;
    } },
    addEventListener: (type, handler) => { windowEvents[type] = handler; },
  };
  runInNewContext(source, { window, document });
  return { root, nav, panels, tabs, heading, pricing, contact, historyCalls, focused: () => focused,
    hashchange(next) { window.location.hash = next; windowEvents.hashchange?.(); } };
}
function assertSelected(f, index) {
  assert.deepEqual(f.panels.map(panel => panel.hidden), f.panels.map((_, i) => i !== index));
  assert.deepEqual(f.tabs.map(tab => tab.attrs['aria-selected']), f.tabs.map((_, i) => String(i === index)));
  assert.deepEqual(f.tabs.map(tab => tab.tabIndex), f.tabs.map((_, i) => i === index ? 0 : -1));
}

test('enhances all three ordinary catalogue links into one accessible selected panel', () => {
  const f = fixture();
  assertSelected(f, 0);
  assert.equal(f.nav.attrs.role, 'tablist');
  assert.equal(f.root.classes.has('service-tabs-ready'), true);
  f.tabs.forEach((tab, i) => {
    assert.equal(tab.attrs.href, '#' + f.panels[i].id);
    assert.equal(tab.attrs.role, 'tab');
    assert.equal(tab.attrs['aria-controls'], f.panels[i].id);
    assert.equal(f.panels[i].attrs.role, 'tabpanel');
    assert.equal(f.panels[i].attrs['aria-labelledby'], tab.id);
    assert.equal(f.panels[i].tabIndex, 0);
  });
  assert.equal(f.historyCalls.length, 0);
});

test('deep links select the requested panel and unrelated fragments remain untouched', () => {
  const f = fixture('#digital-services-title');
  assertSelected(f, 2);
  assert.equal(f.historyCalls.length, 0);
  f.hashchange('#remote-services');
  assertSelected(f, 1);
  assert.equal(f.panels[1].scrolled, 1);
  f.hashchange('#contact');
  assertSelected(f, 1);
  assert.equal(f.contact.scrolled, 0);
  f.hashchange('#pricing');
  assertSelected(f, 0);
  assert.equal(f.pricing.scrolled, 1);
  f.hashchange('#bad%fragment');
  assertSelected(f, 0);
});

test('regular clicks select without jumping while modified clicks keep native link behavior', () => {
  const f = fixture();
  assert.equal(f.tabs[1].fire('click').defaultPrevented, true);
  assertSelected(f, 1);
  assert.equal(f.historyCalls[0].nextHash, '#remote-services');
  assert.equal(f.historyCalls[0].state.existing, true);
  assert.equal(f.panels[1].scrolled, 0);
  for (const modifier of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    assert.equal(f.tabs[2].fire('click', modifier).defaultPrevented, false);
    assertSelected(f, 1);
  }
  assert.equal(f.historyCalls.length, 1);
});

test('keyboard selection wraps, keeps a single tab stop and allows native Tab traversal', () => {
  const f = fixture();
  assert.equal(f.tabs[0].fire('keydown', { key: 'ArrowLeft' }).defaultPrevented, true);
  assertSelected(f, 2); assert.equal(f.focused(), f.tabs[2]);
  f.tabs[2].fire('keydown', { key: 'ArrowRight' }); assertSelected(f, 0);
  f.tabs[0].fire('keydown', { key: 'End' }); assertSelected(f, 2);
  f.tabs[2].fire('keydown', { key: 'Home' }); assertSelected(f, 0);
  f.tabs[1].fire('keydown', { key: ' ' }); assertSelected(f, 1);
  assert.equal(f.tabs[1].fire('keydown', { key: 'Tab' }).defaultPrevented, false);
  assert.equal(f.tabs[1].fire('keydown', { key: 'ArrowRight', ctrlKey: true }).defaultPrevented, false);
  assertSelected(f, 1);
});

test('missing or incomplete markup stays fully visible; blocked history does not break tabs', () => {
  assert.doesNotThrow(() => fixture('', { missing: true }));
  const partial = fixture('', { partial: true });
  assert.deepEqual(partial.panels.map(panel => panel.hidden), [false, false, false]);
  assert.equal(partial.root.classes.has('service-tabs-ready'), false);
  const f = fixture('', { unavailableHistory: true });
  assert.doesNotThrow(() => f.tabs[2].fire('click'));
  assertSelected(f, 2);
});
