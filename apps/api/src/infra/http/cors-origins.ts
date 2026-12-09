/**
 * CORS origin policy for the Nest API.
 *
 * Production: FRONT_BASE_URL only, plus loopback twins (localhost / 127.0.0.1 /
 * [::1]) when the configured front is itself loopback — browsers treat those
 * as distinct origins, and Firefox often uses IPv6 localhost.
 *
 * Development: also allow other loopback / private-LAN origins so `next dev`
 * and physical devices on HOST=0.0.0.0 can call the API.
 */

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export type CorsOriginPolicy = {
  frontBaseUrl: string;
  isProduction: boolean;
};

/** WHATWG `url.hostname = '::1'` is ignored; build the origin string ourselves. */
function originWithHostname(url: URL, hostname: string): string {
  const port = url.port;
  const omitPort =
    port === '' ||
    (url.protocol === 'http:' && port === '80') ||
    (url.protocol === 'https:' && port === '443');
  const host = hostname.includes(':') ? `[${hostname}]` : hostname;
  return omitPort ? `${url.protocol}//${host}` : `${url.protocol}//${host}:${port}`;
}

export function loopbackTwinOrigins(frontBaseUrl: string): string[] {
  const origins = new Set<string>();
  try {
    const front = new URL(frontBaseUrl);
    origins.add(front.origin);
    if (LOOPBACK_HOSTS.has(front.hostname)) {
      for (const host of LOOPBACK_HOSTS) {
        origins.add(originWithHostname(front, host));
      }
    }
  } catch {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://[::1]:3000');
  }
  return [...origins];
}

function isLoopbackHostname(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname);
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  const oct = parts.map((p) => Number.parseInt(p, 10));
  if (oct.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = oct;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

/** Origins a local HMR / LAN session is likely to use. */
export function isLocalDevOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }
    const host = url.hostname;
    if (isLoopbackHostname(host)) return true;
    if (isPrivateIpv4(host)) return true;
    if (host.endsWith('.local')) return true;
    // Unqualified LAN hostnames (e.g. machine name `vincent-s`)
    if (!host.includes('.') && !/^\d/.test(host)) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Whether the request Origin may receive CORS credentials.
 * Missing Origin (curl, native apps) is allowed — the browser CORS check
 * does not apply.
 */
export function isAllowedCorsOrigin(origin: string | undefined, policy: CorsOriginPolicy): boolean {
  if (!origin) return true;
  if (loopbackTwinOrigins(policy.frontBaseUrl).includes(origin)) {
    return true;
  }
  if (!policy.isProduction && isLocalDevOrigin(origin)) {
    return true;
  }
  return false;
}
