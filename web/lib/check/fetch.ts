/**
 * Fetches a public URL on behalf of a visitor, safely.
 *
 * The site checker fetches URLs that strangers type in, so it must never be a
 * way into private networks (SSRF). Every connection is checked at the socket:
 * the DNS lookup used to connect refuses loopback, private, link-local, CGNAT,
 * multicast and other non-public addresses, so a hostname that resolves (or
 * re-resolves, "DNS rebinding") to an internal address fails. Redirects are
 * followed by hand and each hop is checked again. Only http/https on ports 80
 * and 443. Bodies are capped and every request has a deadline.
 */
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';

export class FetchError extends Error {}

const MAX_BODY = 1_500_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 5;
const UA = 'BricoWerxSiteCheck/1.0 (+https://bricowerx.com/check)';

function v4ToInt(ip: string) {
  return ip.split('.').reduce((n, o) => (n << 8) + Number(o), 0) >>> 0;
}

const V4_BLOCKED: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];

/** True when an address is one the checker may connect to. */
export function isPublicAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const n = v4ToInt(ip);
    return !V4_BLOCKED.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (v4ToInt(base) & mask);
    });
  }
  if (net.isIPv6(ip)) {
    const a = ip.toLowerCase();
    if (a === '::' || a === '::1') return false;
    // IPv4-mapped / translated forms carry an IPv4 address: judge that.
    const mapped = a.match(/^(?:::ffff:|::ffff:0:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicAddress(mapped[1]);
    if (/^::ffff:/.test(a)) return false;
    const first = parseInt(a.split(':')[0] || '0', 16);
    if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10 link local
    if ((first & 0xff00) === 0xff00) return false; // ff00::/8 multicast
    if (a.startsWith('2001:db8') || a.startsWith('100::')) return false; // documentation, discard
    return true;
  }
  return false;
}

/** dns.lookup that only ever hands the socket a public address. */
const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...(options as dns.LookupOptions), all: true }, (err, addrs) => {
    if (err) return (callback as any)(err);
    const list = (addrs as dns.LookupAddress[]) ?? [];
    const ok = list.filter((a) => isPublicAddress(a.address));
    if (ok.length === 0 || ok.length !== list.length) {
      const e = new FetchError(`${hostname} points to a private or reserved address, which the checker won't fetch.`) as NodeJS.ErrnoException;
      e.code = 'EBLOCKED';
      return (callback as any)(e);
    }
    if ((options as dns.LookupOptions)?.all) return (callback as any)(null, ok);
    (callback as any)(null, ok[0].address, ok[0].family);
  });
};

/** Normalises what a visitor typed into an http(s) URL, or throws. */
export function parseTarget(input: string): URL {
  const raw = input.trim();
  if (!raw || raw.length > 500) throw new FetchError('Enter a website address.');
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new FetchError('That doesn’t look like a website address.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new FetchError('Only http and https addresses can be checked.');
  if (u.username || u.password) throw new FetchError('Addresses with a username or password can’t be checked.');
  if (u.port && u.port !== '80' && u.port !== '443') throw new FetchError('Only the standard web ports (80 and 443) can be checked.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublicAddress(host)) throw new FetchError('Private and reserved addresses can’t be checked.');
  if (!net.isIP(host) && (!host.includes('.') || /\.(local|internal|localhost|lan|home|corp)$/i.test(host) || host === 'localhost')) {
    throw new FetchError('Enter a public website address, like example.com.');
  }
  u.hash = '';
  return u;
}

export type Fetched = {
  url: string;
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  ms: number;
  redirects: string[];
  truncated: boolean;
};

function once(url: URL, method: 'GET' | 'HEAD', deadline: number): Promise<Omit<Fetched, 'redirects' | 'url'>> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const mod = url.protocol === 'https:' ? https : http;
    const req = mod.request(
      url,
      {
        method,
        lookup: safeLookup,
        headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5', 'accept-encoding': 'identity' },
        timeout: Math.max(1, deadline - Date.now()),
        agent: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        res.on('data', (c: Buffer) => {
          if (truncated) return;
          size += c.length;
          if (size > MAX_BODY) {
            truncated = true;
            chunks.push(c.subarray(0, c.length - (size - MAX_BODY)));
            res.destroy();
            finish();
            return;
          }
          chunks.push(c);
        });
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf-8'),
            ms: Date.now() - started,
            truncated,
          });
        };
        res.on('end', finish);
        res.on('close', finish);
        res.on('error', (e) => (done ? undefined : reject(e)));
      },
    );
    req.on('timeout', () => req.destroy(new FetchError(`${url.host} didn’t answer within ${TIMEOUT_MS / 1000} seconds.`)));
    req.on('error', (e: NodeJS.ErrnoException) => {
      if (e instanceof FetchError) return reject(e);
      if (e.code === 'EBLOCKED') return reject(new FetchError(e.message));
      if (e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN') return reject(new FetchError(`${url.hostname} doesn’t exist or has no DNS record.`));
      if (e.code === 'ECONNREFUSED') return reject(new FetchError(`${url.host} refused the connection.`));
      if (/CERT|SSL|TLS/i.test(e.code ?? '') || /certificate/i.test(e.message)) return reject(new FetchError(`${url.host} has a TLS certificate problem: ${e.message}`));
      reject(new FetchError(`Couldn’t reach ${url.host}: ${e.message}`));
    });
    req.end();
  });
}

/** GET (or HEAD) a public URL, following up to 5 redirects, each one re-checked. */
export async function safeFetch(target: URL, method: 'GET' | 'HEAD' = 'GET'): Promise<Fetched> {
  const deadline = Date.now() + TIMEOUT_MS;
  const redirects: string[] = [];
  let url = target;
  for (let hop = 0; ; hop++) {
    const r = await once(url, method, deadline);
    const loc = r.headers.location;
    if (r.status >= 300 && r.status < 400 && typeof loc === 'string') {
      if (hop >= MAX_REDIRECTS) throw new FetchError(`${target.host} redirects more than ${MAX_REDIRECTS} times.`);
      const next = parseTarget(new URL(loc, url).toString());
      redirects.push(next.toString());
      url = next;
      continue;
    }
    return { ...r, url: url.toString(), redirects };
  }
}

/** Days until the TLS certificate of host:443 expires, or null if it can't be read. */
export function certInfo(host: string): Promise<{ daysLeft: number; issuer?: string; validTo: string } | null> {
  return new Promise((resolve) => {
    const sock = tls.connect({ host, port: 443, servername: net.isIP(host) ? undefined : host, lookup: safeLookup, timeout: 6000 }, () => {
      const c = sock.getPeerCertificate();
      sock.end();
      if (!c?.valid_to) return resolve(null);
      const validTo = new Date(c.valid_to);
      const issuer = Array.isArray(c.issuer?.O) ? c.issuer.O[0] : (c.issuer?.O as string | undefined);
      resolve({ daysLeft: Math.floor((validTo.getTime() - Date.now()) / 86_400_000), issuer, validTo: validTo.toISOString() });
    });
    sock.on('error', () => resolve(null));
    sock.on('timeout', () => {
      sock.destroy();
      resolve(null);
    });
  });
}
