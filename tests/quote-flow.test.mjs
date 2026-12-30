import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../public/script.js', import.meta.url), 'utf8');
const home = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const thanks = readFileSync(new URL('../public/thank-you.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');

function fakeElement(value = '') {
  return {
    value, attributes: {}, events: new Map(),
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, callback) { this.events.set(type, callback); },
    fire(type) { this.events.get(type)?.({ currentTarget: this }); },
    classList: { contains: () => false }
  };
}

// Exercise the actual site script against a minimal DOM. The timezone regression
// uses a fixed late-evening Chicago date whose UTC calendar day is already tomorrow.
function loadSite({ initialLanguage, blockedStorage = false, restoredContactLanguage = 'English', viewportHeight = 844 } = {}) {
  const body = { dataset: { lang: 'en' } };
  const toggle = fakeElement();
  const language = fakeElement(restoredContactLanguage);
  const preferredDate = fakeElement();
  const landmark = { ...fakeElement(), dataset: { labelEn: 'Main navigation', labelEs: 'Navegación principal' } };
  const serviceOption = { ...fakeElement('Deep cleaning / Limpieza profunda'), dataset: { textEn: 'Deep cleaning', textEs: 'Limpieza profunda' } };
  const header = { offsetHeight: 126 };
  const styles = {};
  const doc = {
    body,
    documentElement: { lang: 'en', dataset: {}, style: { setProperty(name, value) { styles[name] = value; } } },
    querySelector(selector) { return selector === '[data-language-toggle]' ? toggle : selector === '.site-header' ? header : null; },
    querySelectorAll(selector) { return selector.startsWith('option') ? [serviceOption] : [landmark]; },
    getElementById(id) { return { language, 'preferred-date': preferredDate }[id] ?? null; },
  };
  const values = new Map();
  if (initialLanguage) values.set('sunshineNestLanguage', initialLanguage);
  const storage = {
    getItem(key) { if (blockedStorage) throw new Error('storage blocked'); return values.get(key) ?? null; },
    setItem(key, value) { if (blockedStorage) throw new Error('storage blocked'); values.set(key, value); }
  };
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-29T03:00:00Z']));
    }
    getFullYear() { return 2026; }
    getMonth() { return 11; }
    getDate() { return 28; }
  }
  let observerCallback;
  class FakeResizeObserver {
    constructor(callback) { observerCallback = callback; }
    observe() {}
  }
  const resizeCallbacks = new Map();
  const window = { innerHeight: viewportHeight, addEventListener(event, callback) { resizeCallbacks.set(event, callback); } };
  runInNewContext(source, {
    document: doc, window,
    localStorage: storage, Date: FixedDate, ResizeObserver: FakeResizeObserver,
  });
  return { body, doc, toggle, language, preferredDate, styles, values, header, landmark, serviceOption,
    resizeHeader(height) { header.offsetHeight = height; observerCallback?.(); },
    resizeViewport(height) { window.innerHeight = height; resizeCallbacks.get('resize')?.(); }
  };
}

test('all contact surfaces offer a real call link and a separate text link', () => {
  for (const snippet of [home.match(/<div class="announcement">[\s\S]*?<\/div>/)?.[0],
    home.match(/<div class="hero-actions">[\s\S]*?<\/div>/)?.[0],
    home.match(/<div class="contact-list">[\s\S]*?<\/div>/)?.[0],
    home.match(/<div class="footer-links">[\s\S]*?<\/div>/)?.[0],
    thanks.match(/<div class="thank-you-actions">[\s\S]*?<\/div>/)?.[0]]) {
    assert.ok(snippet);
    assert.match(snippet, /href="tel:\+18159811787"/);
    assert.match(snippet, /href="sms:\+18159811787"/);
  }
});
test('selecting Spanish updates the form default, button and page language', () => {
  const s = loadSite();
  s.toggle.fire('click');
  assert.equal(s.body.dataset.lang, 'es');
  assert.equal(s.doc.documentElement.lang, 'es');
  assert.equal(s.toggle.attributes['aria-pressed'], 'true');
  assert.equal(s.language.value, 'Español');
  assert.equal(s.values.get('sunshineNestLanguage'), 'es');
  s.toggle.fire('click');
  assert.equal(s.language.value, 'English');
});
test('restored Spanish automatically selects Spanish before any interaction', () => {
  const s = loadSite({ initialLanguage: 'es' });
  assert.equal(s.language.value, 'Español');
});
test('an explicitly selected preferred contact language is preserved', () => {
  const s = loadSite({ initialLanguage: 'es' });
  s.language.value = 'Either / Cualquiera';
  s.language.fire('change');
  s.toggle.fire('click');
  assert.equal(s.language.value, 'Either / Cualquiera');
});
test('language toggle and date work even when persistent storage is unavailable', () => {
  const s = loadSite({ blockedStorage: true });
  s.toggle.fire('click');
  assert.equal(s.doc.documentElement.lang, 'es');
  assert.equal(s.language.value, 'Español');
  assert.equal(s.preferredDate.min, '2026-12-28');
});
test('date minimum follows the visitor local calendar date, not UTC', () => {
  assert.equal(loadSite().preferredDate.min, '2026-12-28');
});
test('anchor navigation remains native and reserves actual sticky header height', () => {
  assert.doesNotMatch(source, /preventDefault\s*\(/);
  assert.match(css, /scroll-padding-top:\s*calc\(var\(--sticky-header-height/);
  for (const id of ['services', 'service-areas', 'faq', 'quote']) {
    assert.match(home, new RegExp('<section\\b[^>]*id="' + id + '"[^>]*tabindex="-1"'));
  }
  const s = loadSite();
  assert.equal(s.styles['--sticky-header-height'], '126px');
  s.resizeHeader(158);
  assert.equal(s.styles['--sticky-header-height'], '158px');
});
test('Netlify form endpoint, required fields and honeypot remain intact', () => {
  assert.match(home, /<form[^>]+name="quote"[^>]+method="POST"[^>]+action="\/thank-you\.html"[^>]+data-netlify="true"[^>]+netlify-honeypot="bot-field"/);
  assert.match(home, /name="form-name" value="quote"/);
  assert.match(home, /name="bot-field"/);
  assert.match(home, /name="name"[^>]+required/);
  assert.match(home, /name="phone"[^>]+required/);
  assert.match(home, /name="city"[^>]+required/);
  assert.match(home, /name="service"[^>]+required/);
});


test('static Spanish contact fallback remains usable before JavaScript is ready', () => {
  assert.match(home, /<a class="language-fallback-link" href="#spanish-fallback" lang="es">Español<\/a>/);
  const fallback = home.match(/<section id="spanish-fallback"[\s\S]*?<\/section>/)?.[0];
  assert.ok(fallback);
  assert.match(fallback, /tabindex="-1" lang="es"/);
  assert.match(fallback, /href="#quote"/);
  assert.match(fallback, /href="tel:\+18159811787"/);
  assert.match(fallback, /href="sms:\+18159811787"/);
  assert.match(css, /\.lang-toggle\s*\{\s*display:\s*none;/);
  assert.match(css, /html\[data-language-ready="true"\] \.language-fallback-link/);
  assert.equal(loadSite().doc.documentElement.dataset.languageReady, 'true');
  assert.equal(loadSite({ blockedStorage: true }).doc.documentElement.dataset.languageReady, 'true');
});


test('translated names and options follow language, while submitted option values stay fixed', () => {
  const s = loadSite();
  assert.equal(s.landmark.attributes['aria-label'], 'Main navigation');
  assert.equal(s.serviceOption.textContent, 'Deep cleaning');
  assert.match(s.toggle.attributes['aria-label'], /^Español:/);
  s.toggle.fire('click');
  assert.equal(s.landmark.attributes['aria-label'], 'Navegación principal');
  assert.equal(s.serviceOption.textContent, 'Limpieza profunda');
  assert.equal(s.serviceOption.value, 'Deep cleaning / Limpieza profunda');
  assert.match(s.toggle.attributes['aria-label'], /^English:/);
  assert.equal(loadSite({ initialLanguage: 'es' }).serviceOption.textContent, 'Limpieza profunda');
  s.toggle.fire('click');
  assert.equal(s.serviceOption.textContent, 'Deep cleaning');
});

test('required fields have visible bilingual markers and no-script options keep both languages', () => {
  assert.match(home, /Fields marked \* are required/);
  assert.match(home, /marcados con \* son obligatorios/);
  for (const id of ['name', 'phone', 'city', 'service']) {
    const label = home.match(new RegExp('<label for="' + id + '">[^\n]+?</label>'))?.[0];
    assert.match(label ?? '', /<span aria-hidden="true">\*<\/span>/);
  }
  assert.match(home, /<option value="Deep cleaning \/ Limpieza profunda" data-text-en="Deep cleaning" data-text-es="Limpieza profunda">Deep cleaning \/ Limpieza profunda<\/option>/);
});


test('initial display without a saved language does not overwrite restored form input or write storage', () => {
  const s = loadSite({ restoredContactLanguage: 'Español' });
  assert.equal(s.language.value, 'Español');
  assert.equal(s.values.has('sunshineNestLanguage'), false);
  assert.equal(s.landmark.attributes['aria-label'], 'Main navigation');
});


test('a tall header stops sticking on a short viewport and restores when there is room', () => {
  const s = loadSite({ viewportHeight: 480 });
  assert.equal(s.doc.documentElement.dataset.headerTall, 'false');
  s.resizeHeader(320);
  assert.equal(s.doc.documentElement.dataset.headerTall, 'true');
  s.resizeViewport(844);
  assert.equal(s.doc.documentElement.dataset.headerTall, 'false');
  assert.match(css, /html\[data-header-tall="true"\] \.site-header \{\s*position: relative;/);
  assert.match(css, /html:not\(\[data-language-ready="true"\]\) \.site-header \{\s*position: relative;/);
});

// Defense in depth: the deployed static pages need only their own resources,
// the existing Google Fonts stylesheet/font origins, and a same-site form.
test('restricts static page script, resource, framing and form destinations', () => {
  const config = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  const policy = config.match(/Content-Security-Policy = "([^"]+)"/)?.[1];
  assert.ok(policy);
  const directives = Object.fromEntries(policy.split(';').map(item => {
    const [name, ...values] = item.trim().split(/\s+/);
    return [name, values];
  }));
  for (const directive of ['default-src', 'base-uri', 'object-src', 'frame-ancestors', 'connect-src']) {
    assert.deepEqual(directives[directive], ["'none'"]);
  }
  for (const directive of ['script-src', 'img-src', 'form-action']) {
    assert.deepEqual(directives[directive], ["'self'"]);
  }
  assert.deepEqual(directives['style-src'], ["'self'", 'https://fonts.googleapis.com']);
  assert.deepEqual(directives['font-src'], ['https://fonts.gstatic.com']);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|\*/);
  for (const page of [home, thanks, readFileSync(new URL('../public/404.html', import.meta.url), 'utf8')]) {
    // Keep all executable scripts and stylesheet sources in the allowed set.
    const scripts = [...page.matchAll(/<script\b([^>]*)>/gi)];
    for (const [, attrs] of scripts) {
      assert.match(attrs, /(?:src="\/script\.js"|type="application\/ld\+json")/);
    }
    assert.doesNotMatch(page, /\son[a-z]+\s*=|\sstyle\s*=|<style\b|javascript:/i);
    for (const [tag] of page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)) {
      assert.match(tag, /href="(?:\/styles\.css|https:\/\/fonts\.googleapis\.com\/[^"]+)"/);
    }
  }
  assert.match(home, /<form[^>]*method="POST"[^>]*action="\/thank-you\.html"/);
});
