import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSafePushLookup,
  isPublicIpAddress,
  isSupportedPushEndpoint,
  normalizePushEndpoint
} from '../src/lib/pushEndpoint.js';
import { publicKeySchema, subscriptionSchema } from '../src/validators/schemas.js';

const validEndpoints = [
  'https://fcm.googleapis.com/fcm/send/browser-token',
  'https://updates.push.services.mozilla.com/wpush/v2/browser-token',
  'https://push.services.mozilla.com/wpush/v1/browser-token',
  'https://web.push.apple.com/browser-token'
];

test('accepts supported browser push providers', () => {
  for (const endpoint of validEndpoints) {
    assert.equal(isSupportedPushEndpoint(endpoint), true, endpoint);
    assert.equal(normalizePushEndpoint(endpoint), endpoint);
  }
});

test('subscription and unsubscribe schemas enforce the provider policy', () => {
  const keys = { p256dh: 'A'.repeat(32), auth: 'B'.repeat(24) };
  assert.equal(
    subscriptionSchema.safeParse({
      body: { endpoint: validEndpoints[0], keys }
    }).success,
    true
  );
  assert.equal(
    subscriptionSchema.safeParse({
      body: { endpoint: 'https://attacker.example/push-token', keys }
    }).success,
    false
  );
  assert.equal(
    publicKeySchema.safeParse({ body: { endpoint: validEndpoints[1] } }).success,
    true
  );
  assert.equal(
    publicKeySchema.safeParse({ body: { endpoint: 'https://127.0.0.1/push-token' } }).success,
    false
  );
});

test('rejects arbitrary HTTPS hosts and host tricks', () => {
  for (const endpoint of [
    'https://attacker.example/push-token',
    'https://fcm.googleapis.com.attacker.example/fcm/send/token',
    'https://fcm.googleapis.com@attacker.example/fcm/send/token',
    'https://fcm.googleapis.com./fcm/send/token',
    'https://updates.push.services.mozilla.com.attacker.example/wpush/v2/token',
    'https://attacker.example/redirect?to=https://fcm.googleapis.com'
  ]) {
    assert.equal(isSupportedPushEndpoint(endpoint), false, endpoint);
  }
});

test('rejects non-HTTPS, malformed, credentialed, query, fragment and nonstandard-port URLs', () => {
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/token',
    'not a URL',
    'https://fcm.googleapis.com:8443/fcm/send/token',
    'https://user:pass@fcm.googleapis.com/fcm/send/token',
    'https://fcm.googleapis.com/fcm/send/token?redirect=1',
    'https://fcm.googleapis.com/fcm/send/token#fragment'
  ]) {
    assert.equal(isSupportedPushEndpoint(endpoint), false, endpoint);
  }
});

test('rejects localhost and all IP-literal endpoints', () => {
  for (const endpoint of [
    'https://localhost/push-token',
    'https://127.0.0.1/push-token',
    'https://10.0.0.1/push-token',
    'https://169.254.169.254/latest/meta-data',
    'https://[::1]/push-token',
    'https://[fc00::1]/push-token',
    'https://[fe80::1]/push-token',
    'https://[2001:4860:4860::8888]/push-token'
  ]) {
    assert.equal(isSupportedPushEndpoint(endpoint), false, endpoint);
  }
});

test('classifies reserved and non-public IPv4 and IPv6 addresses', () => {
  for (const address of [
    '0.0.0.0',
    '10.0.0.1',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.1.1',
    '172.16.0.1',
    '192.0.2.1',
    '192.168.1.1',
    '198.18.0.1',
    '203.0.113.1',
    '224.0.0.1',
    '240.0.0.1',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    'fe80::1',
    'ff02::1',
    '2001:db8::1',
    '2002::1',
    '3fff::1'
  ]) {
    assert.equal(isPublicIpAddress(address), false, address);
  }

  for (const address of ['8.8.8.8', '142.250.72.206', '2001:4860:4860::8888']) {
    assert.equal(isPublicIpAddress(address), true, address);
  }
});

test('safe DNS lookup pins public records and rejects private answers', async () => {
  const publicLookup = createSafePushLookup((_host, _options, callback) =>
    callback(null, [{ address: '8.8.8.8', family: 4 }])
  );
  const publicResult = await new Promise(resolve =>
    publicLookup('fcm.googleapis.com', { all: true }, (error, records) => resolve({ error, records }))
  );
  assert.equal(publicResult.error, null);
  assert.deepEqual(publicResult.records, [{ address: '8.8.8.8', family: 4 }]);

  const privateLookup = createSafePushLookup((_host, _options, callback) =>
    callback(null, [{ address: '10.0.0.1', family: 4 }])
  );
  const privateResult = await new Promise(resolve =>
    privateLookup('fcm.googleapis.com', {}, (error, address) => resolve({ error, address }))
  );
  assert.equal(privateResult.error?.code, 'EUNSAFEIP');
  assert.equal(privateResult.address, undefined);
});

test('safe DNS lookup rejects mixed answers and detects rebinding on each connection', async () => {
  const mixedLookup = createSafePushLookup((_host, _options, callback) =>
    callback(null, [
      { address: '8.8.8.8', family: 4 },
      { address: '127.0.0.1', family: 4 }
    ])
  );
  const mixedResult = await new Promise(resolve =>
    mixedLookup('fcm.googleapis.com', { all: true }, (error, records) => resolve({ error, records }))
  );
  assert.equal(mixedResult.error?.code, 'EUNSAFEIP');
  assert.equal(mixedResult.records, undefined);

  let resolution = 0;
  const rebindingLookup = createSafePushLookup((_host, _options, callback) => {
    resolution += 1;
    const address = resolution === 1 ? '8.8.8.8' : '127.0.0.1';
    callback(null, [{ address, family: 4 }]);
  });
  const resolveOnce = () =>
    new Promise(resolve =>
      rebindingLookup('fcm.googleapis.com', {}, (error, address) => resolve({ error, address }))
    );

  assert.equal((await resolveOnce()).address, '8.8.8.8');
  assert.equal((await resolveOnce()).error?.code, 'EUNSAFEIP');
  assert.equal(resolution, 2);
});

test('safe DNS lookup rejects an unapproved host before resolving it', async () => {
  let called = false;
  const lookup = createSafePushLookup((_host, _options, callback) => {
    called = true;
    callback(null, [{ address: '8.8.8.8', family: 4 }]);
  });
  const result = await new Promise(resolve =>
    lookup('attacker.example', {}, error => resolve(error))
  );
  assert.equal(result?.code, 'ENOTFOUND');
  assert.equal(called, false);
});
