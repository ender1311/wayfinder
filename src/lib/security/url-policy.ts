const HTTPS_PROTOCOL = "https:";
const DEFAULT_HTTPS_PORT = "443";

const BRANCH_FALLBACK_DOMAINS = [
  "bible.com",
  "youversion.com",
  "bibleappforkids.com",
];

const TEAMS_WEBHOOK_DOMAINS = ["webhook.office.com", "logic.azure.com"];

function parseStrictHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== HTTPS_PROTOCOL) return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== DEFAULT_HTTPS_PORT) return null;
    return url;
  } catch {
    return null;
  }
}

function hostMatchesDomain(host: string, domain: string): boolean {
  const normalizedHost = host.toLowerCase();
  const normalizedDomain = domain.toLowerCase();
  return (
    normalizedHost === normalizedDomain ||
    normalizedHost.endsWith(`.${normalizedDomain}`)
  );
}

function hostMatchesAnyDomain(host: string, domains: string[]): boolean {
  return domains.some((domain) => hostMatchesDomain(host, domain));
}

export function isAllowedBranchFallbackUrl(value: string): boolean {
  const url = parseStrictHttpsUrl(value);
  return Boolean(url && hostMatchesAnyDomain(url.hostname, BRANCH_FALLBACK_DOMAINS));
}

export function isAllowedTeamsWebhookUrl(value: string): boolean {
  const url = parseStrictHttpsUrl(value);
  return Boolean(url && hostMatchesAnyDomain(url.hostname, TEAMS_WEBHOOK_DOMAINS));
}

/**
 * Hosts that must never be the target of a user-supplied custom link. These
 * resolve to the deploy infra itself (loopback, private ranges, cloud metadata
 * endpoints), so a custom link pointing at them is only ever an SSRF/redirect
 * probe — no legitimate public destination lives here.
 */
function isInternalIpv4(host: string): boolean {
  const octets = host.split(".");
  if (octets.length !== 4 || !octets.every((o) => /^\d{1,3}$/.test(o))) {
    return false;
  }
  const [a, b] = octets.map(Number);
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local incl. 169.254.169.254 metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function isInternalIpv6(host: string): boolean {
  // Drop the optional zone id (fe80::1%eth0) before classifying.
  const v6 = host.split("%")[0];

  // IPv4-mapped IPv6 (::ffff:a.b.c.d). The WHATWG URL parser normalizes the
  // dotted-quad to hex (::ffff:169.254.169.254 -> ::ffff:a9fe:a9fe), so handle
  // BOTH the hex form and the literal dotted form, then run the IPv4 checks.
  const hexMapped = v6.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) {
    const high = parseInt(hexMapped[1], 16);
    const low = parseInt(hexMapped[2], 16);
    const v4 = `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
    if (isInternalIpv4(v4)) return true;
  }
  const dottedMapped = v6.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (dottedMapped && isInternalIpv4(dottedMapped[1])) return true;

  // Loopback in any notation: ::1, 0:0:0:0:0:0:0:1, 0000:...:0001 — i.e. every
  // group zero except a final group equal to 1. The :: compression yields
  // empty groups, which we ignore.
  const groups = v6.split(":").filter((g) => g !== "");
  if (
    groups.length > 0 &&
    groups.every((g, i) =>
      i === groups.length - 1 ? parseInt(g, 16) === 1 : parseInt(g, 16) === 0,
    )
  ) {
    return true;
  }

  // Link-local (fe80::/10) and unique-local (fc00::/7).
  return v6.startsWith("fe80:") || v6.startsWith("fc") || v6.startsWith("fd");
}

function isInternalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;

  // These prefixes/notations only carry their reserved meaning for IPv6
  // literals (which always contain a colon); guarding on the colon prevents
  // false-positives on public domains like "fcbarcelona.com".
  if (host.includes(":")) {
    return isInternalIpv6(host);
  }

  return isInternalIpv4(host);
}

export function isAllowedCustomLinkUrl(value: string): boolean {
  const url = parseStrictHttpsUrl(value);
  return Boolean(url && !isInternalHost(url.hostname));
}

export function redactWebhookUrl(value: string): string {
  const url = parseStrictHttpsUrl(value);
  if (!url) {
    return "[redacted]";
  }

  return `${url.protocol}//${url.host}/...`;
}
