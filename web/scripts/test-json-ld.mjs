import assert from 'node:assert/strict';
import { serializeJsonLd } from '../lib/jsonLd.mjs';

const cases = [
  {
    name: 'normal phone number',
    value: { telephone: '+91 98112 33771' }
  },
  {
    name: 'quotes and backslashes',
    value: { name: 'GYM "Box" \\ Reloaded' }
  },
  {
    name: 'script closing payload',
    value: { telephone: '</script><script>alert("xss")</script>' }
  },
  {
    name: 'HTML injection attempt',
    value: { description: '<img src=x onerror=alert(1)> & "quoted"' }
  },
  {
    name: 'Unicode and special separators',
    value: { name: 'GYMBOXX 🏋️‍♂️', description: 'line\u2028separator\u2029end' }
  }
];

for (const testCase of cases) {
  const serialized = serializeJsonLd(testCase.value);
  assert.deepEqual(JSON.parse(serialized), testCase.value, `${testCase.name}: JSON round trip`);
  assert.equal(serialized.includes('<'), false, `${testCase.name}: no literal less-than sign`);

  const scriptMarkup = `<script type="application/ld+json">${serialized}</script>`;
  assert.equal((scriptMarkup.match(/<script\b/gi) || []).length, 1, `${testCase.name}: one script element`);
  assert.equal((scriptMarkup.match(/<\/script/gi) || []).length, 1, `${testCase.name}: no injected closing tag`);

  console.log(`✓ ${testCase.name}`);
}

assert.throws(() => serializeJsonLd(undefined), TypeError);
console.log('✓ non-serializable top-level value is rejected');
