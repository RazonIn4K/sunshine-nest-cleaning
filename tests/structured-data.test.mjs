import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const blocks = [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json));
const names = [
  'Standard / recurring cleaning',
  'Deep cleaning',
  'Move-in / move-out cleaning',
  'Apartment & small office cleaning'
];

test('business data uses a recognized LocalBusiness type and its canonical identifier', () => {
  assert.equal(blocks.length, 2);
  const business = blocks[0];
  assert.equal(business['@context'], 'https://schema.org');
  assert.equal(business['@type'], 'LocalBusiness');
  const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
  assert.equal(business.url, canonical);
  assert.equal(business['@id'], canonical + '#business');
  assert.equal(business.telephone, '+18159811787');
  assert.equal(business.address.addressLocality, 'DeKalb');
  assert.deepEqual(business.knowsLanguage, ['en', 'es']);
  assert.deepEqual(business.areaServed.map(area => area.name), [
    'DeKalb, IL', 'Sycamore, IL', 'Cortland, IL', 'Malta, IL',
    'Kingston, IL', 'Kirkland, IL', 'Genoa, IL', 'DeKalb County, IL'
  ]);
  for (const property of ['streetAddress', 'postalCode']) {
    assert.equal(business.address[property], undefined);
  }
  for (const property of ['aggregateRating', 'review', 'priceRange', 'openingHoursSpecification']) {
    assert.equal(business[property], undefined);
  }
});

test('each existing cleaning service has a typed offer linked to the same business', () => {
  const business = blocks[0];
  const catalog = business.hasOfferCatalog;
  assert.equal(catalog['@type'], 'OfferCatalog');
  assert.equal(catalog.itemListElement.length, names.length);
  assert.deepEqual(catalog.itemListElement.map(item => {
    assert.equal(item['@type'], 'Offer');
    assert.equal(item.price, undefined);
    assert.equal(item.availability, undefined);
    assert.equal(item.itemOffered['@type'], 'Service');
    assert.deepEqual(item.itemOffered.provider, { '@id': business['@id'] });
    assert.equal(item.itemOffered.serviceType, item.itemOffered.name);
    return item.itemOffered.name;
  }), names);
});

test('existing FAQ markup remains parseable with its five published entries', () => {
  const faq = blocks[1];
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity.length, 5);
  for (const question of faq.mainEntity) {
    assert.equal(question['@type'], 'Question');
    assert.equal(question.acceptedAnswer['@type'], 'Answer');
    assert.ok(question.name && question.acceptedAnswer.text);
  }
});
