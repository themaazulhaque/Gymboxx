import dns from 'node:dns';
import https from 'node:https';
import { isIP } from 'node:net';

const PUSH_SERVICE_HOSTS = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com'
]);

const ipv4Range = (address, prefix) => ({
  network: ipv4ToBigInt(address),
  prefix
});

const RESTRICTED_IPV4_RANGES = [
  ipv4Range('0.0.0.0', 8),
  ipv4Range('10.0.0.0', 8),
  ipv4Range('100.64.0.0', 10),
  ipv4Range('127.0.0.0', 8),
  ipv4Range('169.254.0.0', 16),
  ipv4Range('172.16.0.0', 12),
  ipv4Range('192.0.0.0', 24),
  ipv4Range('192.0.2.0', 24),
  ipv4Range('192.88.99.0', 24),
  ipv4Range('192.168.0.0', 16),
  ipv4Range('198.18.0.0', 15),
  ipv4Range('198.51.100.0', 24),
  ipv4Range('203.0.113.0', 24),
  ipv4Range('224.0.0.0', 4),
  ipv4Range('240.0.0.0', 4)
];

const ipv6Range = (address, prefix) => ({
  network: ipv6ToBigInt(address),
  prefix
});

const RESTRICTED_IPV6_RANGES = [
  ipv6Range('2001::', 23),
  ipv6Range('2001:2::', 48),
  ipv6Range('2001:10::', 28),
  ipv6Range('2001:20::', 28),
  ipv6Range('2001:db8::', 32),
  ipv6Range('2002::', 16),
  ipv6Range('3fff::', 20)
];

const inRange = (value, { network, prefix }, bits) =>
  value >> BigInt(bits - prefix) === network >> BigInt(bits - prefix);

function ipv4ToBigInt(address) {
  const parts = address.split('.').map(Number);
  return parts.reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}

function expandIpv6Side(side) {
  if (!side) return [];
  const parts = side.split(':');
  const last = parts[parts.length - 1];

  if (last.includes('.')) {
    if (isIP(last) !== 4) return null;
    const ipv4 = ipv4ToBigInt(last);
    parts.splice(
      parts.length - 1,
      1,
      Number((ipv4 >> 16n) & 0xffffn).toString(16),
      Number(ipv4 & 0xffffn).toString(16)
    );
  }

  if (parts.some(part => !/^[0-9a-f]{1,4}$/i.test(part))) return null;
  return parts.map(part => Number.parseInt(part, 16));
}

function ipv6ToBigInt(address) {
  if (address.includes('%')) return null;
  const sides = address.split('::');
  if (sides.length > 2) return null;

  const left = expandIpv6Side(sides[0]);
  const right = expandIpv6Side(sides[1] || '');
  if (!left || !right) return null;

  let groups;
  if (sides.length === 2) {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill(0), ...right];
  } else {
    groups = left;
    if (groups.length !== 8) return null;
  }

  return groups.reduce((value, group) => (value << 16n) | BigInt(group), 0n);
}

function isPublicIpv4(address) {
  const value = ipv4ToBigInt(address);
  return !RESTRICTED_IPV4_RANGES.some(range => inRange(value, range, 32));
}

/** Returns false for private, local, reserved, mapped and non-global IPs. */
export function isPublicIpAddress(address) {
  const family = isIP(address);
  if (family === 4) return isPublicIpv4(address);
  if (family !== 6) return false;

  const value = ipv6ToBigInt(address);
  if (value === null) return false;

  const mappedPrefix = ipv6ToBigInt('::ffff:0:0');
  if (inRange(value, { network: mappedPrefix, prefix: 96 }, 128)) {
    const mapped = value & 0xffffffffn;
    const mappedIpv4 = [24n, 16n, 8n, 0n]
      .map(shift => Number((mapped >> shift) & 0xffn))
      .join('.');
    return isPublicIpv4(mappedIpv4);
  }

  const globalUnicast = ipv6ToBigInt('2000::');
  if (!inRange(value, { network: globalUnicast, prefix: 3 }, 128)) return false;
  return !RESTRICTED_IPV6_RANGES.some(range => inRange(value, range, 128));
}

/**
 * Parses and restricts endpoints to the providers used by Chrome, Firefox and
 * Safari. This runs both at subscription time and immediately before delivery.
 */
export function normalizePushEndpoint(value) {
  if (typeof value !== 'string') throw new TypeError('Invalid push endpoint.');

  let endpoint;
  try {
    endpoint = new URL(value);
  } catch {
    throw new TypeError('Invalid push endpoint.');
  }

  const hostname = endpoint.hostname.toLowerCase();
  const hostWithoutBrackets = hostname.replace(/^\[|\]$/g, '');

  if (
    endpoint.protocol !== 'https:' ||
    endpoint.username ||
    endpoint.password ||
    endpoint.port ||
    endpoint.search ||
    endpoint.hash ||
    hostname.endsWith('.') ||
    isIP(hostWithoutBrackets) ||
    !PUSH_SERVICE_HOSTS.has(hostname) ||
    endpoint.pathname.length < 2
  ) {
    throw new TypeError('Unsupported push endpoint.');
  }

  return endpoint.href;
}

export const isSupportedPushEndpoint = value => {
  try {
    normalizePushEndpoint(value);
    return true;
  } catch {
    return false;
  }
};

function unsafeAddressError() {
  return Object.assign(new Error('Push service resolved to a non-public address.'), {
    code: 'EUNSAFEIP'
  });
}

/**
 * Resolve only approved push hosts and pin the validated DNS result to the
 * HTTPS connection. Rechecking on each new connection prevents DNS rebinding
 * between subscription creation and notification delivery.
 */
export function createSafePushLookup(resolver = dns.lookup) {
  return (hostname, options, callback) => {
    const lookupOptions = typeof options === 'object' && options !== null ? options : {};
    const host = String(hostname).toLowerCase();

    if (!PUSH_SERVICE_HOSTS.has(host)) {
      return process.nextTick(() => callback(Object.assign(new Error('Unsupported push host.'), { code: 'ENOTFOUND' })));
    }

    try {
      resolver(host, { all: true, verbatim: true }, (error, records) => {
        if (error) return callback(error);
        if (!Array.isArray(records) || records.length === 0) return callback(unsafeAddressError());
        if (records.some(record => !isPublicIpAddress(record.address))) return callback(unsafeAddressError());

        const family = Number(typeof options === 'number' ? options : lookupOptions.family) || 0;
        const usable = family ? records.filter(record => record.family === family) : records;
        if (usable.length === 0) return callback(Object.assign(new Error('No matching push host address.'), { code: 'ENOTFOUND' }));

        if (lookupOptions.all === true) return callback(null, usable);
        return callback(null, usable[0].address, usable[0].family);
      });
    } catch (error) {
      callback(error);
    }
  };
}

export const pushHttpsAgent = new https.Agent({
  keepAlive: false,
  lookup: createSafePushLookup()
});
