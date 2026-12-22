// Common Public DNS filtering and private DNS extraction utilities.
// Reference: AIsouler/MyClash (Script/mihomoScript.js)
//
// Extracts airport-specific private DNS servers and node-domain policies while filtering
// out common public DNS servers that airports generically inject into subscriptions.
// Also provides safe hosts-to-proxies rewriting and domain policy simplification.

export const COMMON_DNS_LIST = [
    // ==================== Domestic ====================
    // Ali AliDNS
    "223.5.5.5",
    "223.6.6.6",
    "2400:3200::1",
    "2400:3200:baba::1",
    "alidns",

    // Tencent DNSPod
    "119.29.29.29",
    "119.28.28.28",
    "182.254.116.116",
    "182.254.118.118",
    "1.12.12.12",
    "120.53.53.53",
    "2402:4e00::",
    "2402:4e00:1::",
    "doh.pub",
    "dot.pub",
    "dns.pub",
    "dnspod",

    // 114DNS
    "114.114.114.114",
    "114.114.115.115",
    "114.114.114.119",
    "114.114.115.119",
    "114.114.114.110",
    "114.114.115.110",

    // Baidu BaiduDNS
    "180.76.76.76",
    "2400:da00::6666",
    "dns.baidu",

    // CNNIC SDNS
    "1.2.4.8",
    "210.2.4.8",
    "2001:dc7:1000::1",
    "cnnic",

    // 360 Safe DNS
    "101.226.4.6",
    "218.30.118.6",
    "123.125.81.6",
    "140.207.198.6",
    "2400:8800:1::6",
    "2400:8800:2::6",
    "doh.360",
    "dot.360",
    "dns.360",

    // ByteDance Volcano Engine
    "180.184.1.1",
    "180.184.2.2",

    // OneDNS (ThreatBook)
    "117.50.11.11",
    "117.50.22.22",
    "52.80.66.66",
    "117.50.10.10",
    "52.80.52.52",
    "117.50.60.30",
    "52.80.60.30",
    "2400:7fc0:849e:200::4",
    "2404:c2c0:85d8:901::4",
    "2400:7fc0:849e:200::8",
    "2404:c2c0:85d8:901::8",
    "onedns.net",

    // Tsinghua TUNA
    "101.6.6.6",
    "2001:da8::666",

    // BII IPv6 Public DNS
    "240c::6666",
    "240c::6644",

    // USTC
    "202.141.162.123",
    "202.141.178.13",

    // Quad101 (TWNIC)
    "101.101.101.101",
    "101.102.103.104",
    "2001:de4::101",
    "2001:de4::102",
    "quad101",
    "twnic",

    // ==================== International ====================
    // Cloudflare
    "1.1.1.1",
    "1.0.0.1",
    "1.1.1.2",
    "1.0.0.2",
    "1.1.1.3",
    "1.0.0.3",
    "2606:4700:4700::1111",
    "2606:4700:4700::1001",
    "2606:4700:4700::1112",
    "2606:4700:4700::1002",
    "2606:4700:4700::1113",
    "2606:4700:4700::1003",
    "dns.cloudflare",
    "cloudflare-dns",
    "one.one.one.one",

    // Google Public DNS (incl. DNS64)
    "8.8.8.8",
    "8.8.4.4",
    "2001:4860:4860::8888",
    "2001:4860:4860::8844",
    "2001:4860:4860::6464",
    "2001:4860:4860::64",
    "dns.google",

    // Quad9 (Secure / Secured / Unsecured / ECS)
    "9.9.9.9",
    "9.9.9.10",
    "9.9.9.11",
    "149.112.112.9",
    "149.112.112.10",
    "149.112.112.11",
    "149.112.112.112",
    "2620:fe::fe",
    "2620:fe::9",
    "2620:fe::10",
    "2620:fe::11",
    "quad9",

    // Cisco OpenDNS (incl. FamilyShield / DoH)
    "208.67.222.222",
    "208.67.220.220",
    "208.67.222.123",
    "208.67.220.123",
    "146.112.41.2",
    "146.112.41.3",
    "146.112.41.4",
    "146.112.41.5",
    "2620:119:35::35",
    "2620:119:53::53",
    "2620:119:35::123",
    "2620:119:53::123",
    "2620:119:fc::2",
    "2620:119:fc::3",
    "2620:119:fc::4",
    "2620:119:fc::5",
    "2620:0:ccc::2",
    "2620:0:ccd::2",
    "opendns",

    // AdGuard DNS (incl. Family / Non-filtering)
    "94.140.14.14",
    "94.140.15.15",
    "94.140.14.15",
    "94.140.15.16",
    "94.140.14.140",
    "94.140.14.141",
    "2a10:50c0::ad1:ff",
    "2a10:50c0::ad2:ff",
    "2a10:50c0::bad1:ff",
    "2a10:50c0::bad2:ff",
    "2a10:50c0::1:ff",
    "2a10:50c0::2:ff",
    "adguard",

    // Control D (Free 0-5 tiers + DoH/DoT bootstrap endpoints)
    "76.76.2.0",
    "76.76.2.1",
    "76.76.2.2",
    "76.76.2.3",
    "76.76.2.4",
    "76.76.2.5",
    "76.76.2.11",
    "76.76.10.0",
    "76.76.10.1",
    "76.76.10.2",
    "76.76.10.3",
    "76.76.10.4",
    "76.76.10.5",
    "76.76.10.11",
    "76.76.19.19",
    "76.223.122.150",
    "2606:1a40::",
    "2606:1a40::1",
    "2606:1a40::2",
    "2606:1a40::3",
    "2606:1a40::4",
    "2606:1a40::5",
    "2606:1a40::11",
    "2606:1a40:1::",
    "2606:1a40:1::1",
    "2606:1a40:1::2",
    "2606:1a40:1::3",
    "2606:1a40:1::4",
    "2606:1a40:1::5",
    "2606:1a40:1::11",
    "controld",

    // CleanBrowsing (Security / Family / Adult)
    "185.228.168.9",
    "185.228.169.9",
    "185.228.168.10",
    "185.228.169.11",
    "185.228.168.168",
    "185.228.169.168",
    "2a0d:2a00:1::",
    "2a0d:2a00:1::1",
    "2a0d:2a00:1::2",
    "2a0d:2a00:2::",
    "2a0d:2a00:2::1",
    "2a0d:2a00:2::2",
    "cleanbrowsing",

    // Yandex DNS (Basic / Safe / Family)
    "77.88.8.8",
    "77.88.8.1",
    "77.88.8.88",
    "77.88.8.2",
    "77.88.8.7",
    "77.88.8.3",
    "2a02:6b8::feed:0ff",
    "2a02:6b8:0:1::feed:0ff",
    "2a02:6b8::feed:bad",
    "2a02:6b8:0:1::feed:bad",
    "2a02:6b8::feed:a11",
    "2a02:6b8:0:1::feed:a11",
    "yandex",

    // Neustar UltraDNS
    "156.154.70.1",
    "156.154.71.1",
    "156.154.70.2",
    "156.154.71.2",
    "2610:a1:1018::1",
    "2610:a1:1019::1",

    // Mullvad DNS (legacy entries retained)
    "194.242.2.2",
    "194.242.2.3",
    "194.242.2.4",
    "194.242.2.5",
    "194.242.2.6",
    "194.242.2.9",
    "2a07:e340::2",
    "2a07:e340::3",
    "2a07:e340::4",
    "2a07:e340::5",
    "2a07:e340::6",
    "2a07:e340::9",
    "mullvad",

    // Hurricane Electric
    "74.82.42.42",
    "2001:470:20::2",
    "ordns.he.net",

    // DNS.SB
    "185.222.222.222",
    "45.11.45.11",
    "2a09::",
    "2a11::",
    "dns.sb",
    "doh.sb",

    // Level3 / Lumen
    "4.2.2.1",
    "4.2.2.2",
    "4.2.2.3",
    "4.2.2.4",
    "4.2.2.5",
    "4.2.2.6",

    // Comodo Secure DNS
    "8.26.56.26",
    "8.20.247.20",
    "comodo",

    // Neustar UltraDNS (formerly Verisign Public DNS)
    "64.6.64.6",
    "64.6.65.6",

    // Oracle OCI Recursive DNS (formerly Dyn)
    "216.146.35.35",
    "216.146.36.36",

    // NextDNS
    "nextdns",

    // Apple
    "dns.apple",
];

/**
 * Normalizes an IPv6 address (expands compressed form, lowercases, re-compresses
 * per RFC 5952) for canonical comparison; returns non-IPv6 or invalid strings as-is.
 */
export function canonicalIp(ip) {
    if (typeof ip !== "string" || !ip.includes(":")) return ip;

    const halves = ip.trim().toLowerCase().split("::");
    if (halves.length > 2) return ip;

    const head = halves[0] ? halves[0].split(":") : [];
    const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    const fill = 8 - head.length - tail.length;
    if (halves.length === 2 ? fill < 1 : fill !== 0) return ip;

    const groups = [...head, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...tail];
    if (!groups.every((group) => /^[0-9a-f]{1,4}$/.test(group))) return ip;

    const parts = groups.map((group) => parseInt(group, 16).toString(16));
    let bestStart = -1;
    let bestLength = 1;
    for (let i = 0; i < 8;) {
        if (parts[i] !== "0") {
            i++;
            continue;
        }
        let end = i;
        while (end < 8 && parts[end] === "0") end++;
        if (end - i > bestLength) {
            bestStart = i;
            bestLength = end - i;
        }
        i = end;
    }

    if (bestStart < 0) return parts.join(":");
    return `${parts.slice(0, bestStart).join(":")}::${parts.slice(bestStart + bestLength).join(":")}`;
}

/**
 * Checks whether a server address is IPv4 or IPv6.
 */
export function isIpAddress(server) {
    if (typeof server !== "string") return false;
    const value = server.trim();
    if (value.length === 0) return false;

    const isIpv4 = (str) => {
        const octets = str.split(".");
        return (
            octets.length === 4 &&
            octets.every((octet) => /^(?:0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255)
        );
    };

    if (isIpv4(value)) return true;

    let candidate = value;
    if (candidate.startsWith("[") && candidate.endsWith("]")) {
        candidate = candidate.slice(1, -1);
    }
    const zoneIndex = candidate.indexOf("%");
    if (zoneIndex !== -1) {
        const zone = candidate.slice(zoneIndex + 1);
        if (zone.length === 0 || /[\s%]/.test(zone)) return false;
        candidate = candidate.slice(0, zoneIndex);
    }
    if (!candidate.includes(":")) return false;

    const sections = candidate.split("::");
    if (sections.length > 2) return false;

    const countGroups = (section, allowIpv4Tail) => {
        if (section.length === 0) return 0;

        const tokens = section.split(":");
        let groups = 0;

        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i];
            if (i === tokens.length - 1 && allowIpv4Tail && token.includes(".")) {
                if (!isIpv4(token)) return null;
                groups += 2;
            } else if (/^[0-9a-fA-F]{1,4}$/.test(token)) {
                groups += 1;
            } else {
                return null;
            }
        }

        return groups;
    };

    if (sections.length === 2) {
        const headGroups = countGroups(sections[0], false);
        const tailGroups = countGroups(sections[1], true);
        return headGroups !== null && tailGroups !== null && headGroups + tailGroups <= 7;
    }

    return countGroups(candidate, true) === 8;
}

const COMMON_DNS_IPS = new Set(
    COMMON_DNS_LIST.filter((dns) => isIpAddress(dns)).map((dns) => canonicalIp(dns)),
);
const COMMON_DNS_KEYWORDS = COMMON_DNS_LIST.filter((dns) => !isIpAddress(dns));

export function toDnsList(raw) {
    return (Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw]).filter(
        (dns) => String(dns ?? "").trim() !== "",
    );
}

/**
 * Parses a DNS address into { host, port }, supporting scheme / userinfo /
 * bracketed IPv6 / port / path / query and ignoring #proxy-group suffixes.
 * Defaults port to "53" when omitted.
 */
export function parseDnsAddress(dns) {
    const value = String(dns ?? "")
        .trim()
        .toLowerCase()
        .split("#", 1)[0]
        .trim();
    if (value.length === 0) return { host: "", port: "" };

    const schemeMatch = value.match(/^([a-z][a-z0-9+.-]*):\/\//);

    let rest = (schemeMatch ? value.slice(schemeMatch[0].length) : value).split(/[/?]/, 1)[0];
    rest = rest.slice(rest.lastIndexOf("@") + 1);
    if (rest.length === 0) return { host: "", port: "" };

    const bracketed = rest.match(/^\[([^\]]*)\](?::(\d+))?$/);
    if (bracketed) return { host: canonicalIp(bracketed[1]), port: bracketed[2] || "53" };

    if (rest.indexOf(":") === rest.lastIndexOf(":")) {
        const [host, port] = rest.split(":");
        return { host: canonicalIp(host), port: port || "53" };
    }

    return { host: canonicalIp(rest), port: "53" };
}

/**
 * Parses a dns.listen value (e.g. "127.0.0.1:7874", "[::1]:7874") into { host, port }.
 */
export function parseListenValue(listenValue) {
    if (typeof listenValue !== "string") return { host: "", port: "" };

    const value = listenValue.trim().toLowerCase();
    if (value.length === 0) return { host: "", port: "" };

    const match = value.match(/^(?:\[([^\]]*)\]|([^:\]]*))(?::(\d+))?$/);
    if (!match) return { host: "", port: "" };

    return { host: canonicalIp((match[1] ?? match[2] ?? "").trim()), port: match[3] ?? "" };
}

/**
 * Checks whether host is a loopback address (127.0.0.0/8, ::1, ::ffff:127.0.0.1, localhost).
 */
export function isLoopbackHost(host) {
    return (
        host === "localhost" ||
        host === "::1" ||
        host === "::ffff:127.0.0.1" ||
        /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)
    );
}

/**
 * Checks whether a parsed DNS target points to a local dns.listen socket.
 */
export function isLocalListenTarget(target, listen) {
    if (!listen || !listen.port || listen.port.length === 0) return false;
    if (!target || !target.host || target.host.length === 0 || target.port !== listen.port) return false;
    if (target.host === listen.host) return true;

    const listenHost = listen.host;
    return (
        isLoopbackHost(target.host) &&
        (listenHost.length === 0 || listenHost === "0.0.0.0" || listenHost === "::" || isLoopbackHost(listenHost))
    );
}

/**
 * Checks whether a single DNS string points to the local dns.listen socket.
 */
export function isLocalListenDns(dns, listen) {
    if (dns == null) return false;
    return isLocalListenTarget(parseDnsAddress(dns), listen);
}

function isSingleLocalListenDns(dnsValue, listen) {
    const dnsList = toDnsList(dnsValue);
    return dnsList.length === 1 && isLocalListenDns(dnsList[0], listen);
}

/**
 * Checks whether a DNS server address belongs to known public DNS, system DNS,
 * or (when listen is provided) the local dns.listen socket.
 */
export function isCommonDns(dns, listen) {
    if (!dns) return true;
    const raw = String(dns).trim().toLowerCase();
    if (raw === "system" || raw === "system://" || raw === "dhcp" || raw === "") return true;

    const target = parseDnsAddress(raw);
    const parsedListen = typeof listen === "string" ? parseListenValue(listen) : listen;
    if (parsedListen && isLocalListenTarget(target, parsedListen)) return true;

    return (
        target.host.length > 0 &&
        (COMMON_DNS_IPS.has(target.host) || COMMON_DNS_KEYWORDS.some((keyword) => target.host.includes(keyword)))
    );
}

/**
 * Strips '#' proxy group suffix from DNS address, converting '#direct' or '#直连' to '#DIRECT'.
 */
export function stripDnsSuffix(dns) {
    const str = String(dns || "").trim();
    const hashIndex = str.indexOf("#");
    if (hashIndex === -1) return str;

    const prefix = str.slice(0, hashIndex).trim();
    if (prefix.length === 0) return "";

    const suffix = str.slice(hashIndex + 1).toLowerCase().trim();

    if (suffix.includes("direct") || suffix.includes("直连")) {
        return prefix + "#DIRECT";
    }

    return prefix;
}

/**
 * Hosts pattern specificity priority: exact (3) > +. (2) > . (1) > * (0).
 */
export function hostSpecificity(pattern) {
    if (typeof pattern !== "string") return 0;
    if (pattern.startsWith("+.")) return 2;
    if (pattern.startsWith(".")) return 1;
    if (pattern.includes("*")) return 0;
    return 3;
}

/**
 * Matches a domain against an exact or wildcard pattern (supports +., ., *).
 */
export function matchDomainPattern(pattern, domains) {
    if (!pattern || !domains) return false;
    const pat = String(pattern).toLowerCase();
    const domainList = typeof domains === "string"
        ? [domains.toLowerCase()]
        : [...domains].map((d) => String(d).toLowerCase());

    // Exact match
    if (!pat.includes("*") && !pat.startsWith("+.") && !pat.startsWith(".")) {
        return domainList.some((d) => d === pat);
    }

    // +.example.com -> matches example.com and *.example.com
    if (pat.startsWith("+.")) {
        const suffix = pat.slice(2);
        return domainList.some((d) => d === suffix || d.endsWith("." + suffix));
    }

    // .example.com -> matches only subdomains
    if (pat.startsWith(".")) {
        const suffix = pat.slice(1);
        return domainList.some((d) => d !== suffix && d.endsWith("." + suffix));
    }

    // *.example.com
    const patParts = pat.split(".");
    return domainList.some((d) => {
        const parts = d.split(".");
        return (
            patParts.length === parts.length &&
            patParts.every((part, i) => part === "*" || part === parts[i])
        );
    });
}

/**
 * Precompiles a set of node domains into an O(1)/indexed matcher for exact,
 * `+.`, `.`, and wildcard (`*`) domain patterns.
 */
export function createDomainMatcher(domains) {
    const exact = new Set();
    const suffixes = new Set();
    const properSuffixes = new Set();
    const splitDomains = [];

    for (const raw of domains || []) {
        if (typeof raw !== "string" || !raw) continue;
        const domain = raw.toLowerCase();
        if (exact.has(domain)) continue;
        exact.add(domain);
        const parts = domain.split(".");
        splitDomains.push(parts);
        suffixes.add(domain);
        for (let i = 1; i < parts.length; i++) {
            const suffix = parts.slice(i).join(".");
            suffixes.add(suffix);
            properSuffixes.add(suffix);
        }
    }

    let wildcardIndex = null;
    const candidatesOf = (key) => {
        if (!wildcardIndex) {
            wildcardIndex = new Map();
            for (const parts of splitDomains) {
                for (let i = 0; i <= parts.length; i++) {
                    const indexKey = `${parts.length}:${parts.slice(i).join(".")}`;
                    const list = wildcardIndex.get(indexKey);
                    if (list) list.push(parts);
                    else wildcardIndex.set(indexKey, [parts]);
                }
            }
        }
        return wildcardIndex.get(key) || [];
    };

    return (rawPattern) => {
        if (!rawPattern) return false;
        const pattern = String(rawPattern).toLowerCase();
        if (pattern.startsWith("+.")) return suffixes.has(pattern.slice(2));
        if (pattern.startsWith(".")) return properSuffixes.has(pattern.slice(1));
        if (!pattern.includes("*")) return exact.has(pattern);

        const patternParts = pattern.split(".");
        const key = `${patternParts.length}:${patternParts.slice(patternParts.lastIndexOf("*") + 1).join(".")}`;
        return candidatesOf(key).some((parts) =>
            patternParts.every((part, index) => part === "*" || part === parts[index]),
        );
    };
}

/**
 * Precompiles sorted hosts entries into indexed lookup maps (exact > +. > . > *).
 */
export function createHostFinder(hostEntries) {
    const exact = new Map();
    const plus = new Map();
    const dot = new Map();
    const wildcards = [];

    hostEntries.forEach((entry, index) => {
        const pattern = entry[0].toLowerCase();
        const level = hostSpecificity(pattern);
        if (level === 0) {
            wildcards.push(entry);
            return;
        }
        const [map, key] =
            level === 3 ? [exact, pattern] : level === 2 ? [plus, pattern.slice(2)] : [dot, pattern.slice(1)];
        if (!map.has(key)) map.set(key, { entry, index });
    });

    const firstOf = (map, keys) => {
        let found = null;
        for (const key of keys) {
            const item = map.get(key);
            if (item && (!found || item.index < found.index)) found = item;
        }
        return found?.entry;
    };

    return (domain) => {
        const exactEntry = exact.get(domain)?.entry;
        if (exactEntry) return exactEntry;

        const parts = domain.split(".");
        const suffixes = parts.map((_, i) => parts.slice(i).join("."));
        return (
            firstOf(plus, suffixes) ??
            firstOf(dot, suffixes.slice(1)) ??
            wildcards.find(([pattern]) => matchDomainPattern(pattern, domain))
        );
    };
}

/**
 * Rewrites proxy.server to target IP if hosts mappings match the node server domain.
 * Automatically preserves the original domain in servername/sni to avoid TLS failures.
 */
export function applyHostsToProxies(proxies, hosts) {
    if (!Array.isArray(proxies) || proxies.length === 0) return proxies;
    if (!hosts || typeof hosts !== "object") return proxies;

    const hostEntries = Object.entries(hosts)
        .filter(
            ([, val]) =>
                (typeof val === "string" && val.length > 0) ||
                (Array.isArray(val) && val.length > 0),
        )
        .sort((a, b) => hostSpecificity(b[0]) - hostSpecificity(a[0]));

    if (hostEntries.length === 0) return proxies;

    const targetOf = (val) => {
        if (Array.isArray(val)) val = val.find((v) => typeof v === "string" && v.length > 0);
        return typeof val === "string" && val.length > 0 ? val : null;
    };

    const findHost = createHostFinder(hostEntries);
    const resolveCache = new Map();
    const resolve = (server) => {
        const cached = resolveCache.get(server);
        if (cached !== undefined) return cached;

        const seen = new Set();
        let current = server.toLowerCase();
        let result = server;
        while (!seen.has(current)) {
            seen.add(current);
            const entry = findHost(current);
            const target = entry && targetOf(entry[1]);
            if (!target) break;
            result = target;
            current = target.toLowerCase();
        }
        resolveCache.set(server, result);
        return result;
    };

    return proxies.map((proxy) => {
        if (!proxy || typeof proxy.server !== "string") return proxy;
        const originalServer = proxy.server;
        const resolvedServer = resolve(originalServer);
        if (resolvedServer === originalServer) return proxy;

        const updated = { ...proxy, server: resolvedServer };
        // Whenever domain is rewritten via hosts (to IP or another entry domain),
        // preserve original domain as default SNI and transport Host so TLS/HTTP
        // handshakes still match what mihomo sends.
        if (!isIpAddress(originalServer)) {
            if (!updated.servername && !updated.sni) {
                updated.servername = originalServer;
            }
            const net = typeof updated.network === "string" ? updated.network.toLowerCase() : "";
            if (net === "ws" || updated["ws-opts"]) {
                const wsOpts = updated["ws-opts"] || {};
                const wsHeaders = wsOpts.headers || {};
                if (!wsHeaders.Host && !wsHeaders.host) {
                    updated["ws-opts"] = {
                        ...wsOpts,
                        headers: { ...wsHeaders, Host: originalServer },
                    };
                }
            }
            if (net === "http" || updated["http-opts"]) {
                const httpOpts = updated["http-opts"] || {};
                const httpHeaders = httpOpts.headers || {};
                if (!httpHeaders.Host && !httpHeaders.host) {
                    updated["http-opts"] = {
                        ...httpOpts,
                        headers: { ...httpHeaders, Host: [originalServer] },
                    };
                }
            }
            if (net === "h2" || updated["h2-opts"]) {
                const h2Opts = updated["h2-opts"] || {};
                if (!h2Opts.host || (Array.isArray(h2Opts.host) && h2Opts.host.length === 0)) {
                    updated["h2-opts"] = {
                        ...h2Opts,
                        host: [originalServer],
                    };
                }
            }
            if (net === "xhttp" || updated["xhttp-opts"]) {
                const xhttpOpts = updated["xhttp-opts"] || {};
                const xhttpHeaders = xhttpOpts.headers || {};
                if (!xhttpOpts.host && !xhttpHeaders.Host && !xhttpHeaders.host) {
                    updated["xhttp-opts"] = {
                        ...xhttpOpts,
                        host: originalServer,
                    };
                }
            }
        }
        return updated;
    });
}

/**
 * Simplifies domain policy map by merging $\ge 3$ segment subdomains sharing the same DNS
 * into wildcard `+.suffix` rules.
 */
export function simplifyDomainPolicy(policy) {
    if (!policy || typeof policy !== "object") return {};
    const groups = new Map();

    for (const [domain, dns] of Object.entries(policy)) {
        const dnsKey = JSON.stringify(Array.isArray(dns) ? [...dns].sort() : dns);

        if (domain.startsWith("+.") || domain.startsWith(".") || domain.includes("*")) {
            groups.set(`keep:${domain}`, [{ domain, dns, dnsKey }]);
            continue;
        }

        const parts = domain.split(".");
        if (parts.length < 3) {
            groups.set(`keep:${domain}`, [{ domain, dns, dnsKey }]);
            continue;
        }

        const suffix = parts.slice(-2).join(".");
        if (!groups.has(suffix)) {
            groups.set(suffix, []);
        }
        groups.get(suffix).push({ domain, dns, dnsKey });
    }

    const result = {};
    for (const [suffix, domains] of groups) {
        const firstDnsKey = domains[0].dnsKey;
        const sameDns = domains.every(({ dnsKey }) => dnsKey === firstDnsKey);

        if (domains.length >= 2 && sameDns) {
            result[`+.${suffix}`] = domains[0].dns;
        } else {
            for (const { domain, dns } of domains) {
                result[domain] = dns;
            }
        }
    }
    return result;
}

/**
 * Extracts genuinely private DNS servers, policies, and fake-ip-filters for node domains,
 * filtering out generic public DNS and local listen loops.
 *
 * Hosts rewriting condition (any one triggers rewriting):
 * 1. proxy-server-nameserver is absent or empty
 * 2. proxy-server-nameserver has a single DNS pointing to local dns.listen
 * 3. A node domain's policy has a single DNS pointing to local dns.listen
 */
export function extractPrivateDns(originalDns, proxies, hosts) {
    if (!originalDns || typeof originalDns !== "object") {
        return {
            privateDNS: [],
            proxyServerPolicy: {},
            proxyFakeIpFilter: [],
            shouldRewriteByHosts: true,
        };
    }

    const listen = parseListenValue(originalDns.listen);
    const proxyServerNameservers = toDnsList(originalDns["proxy-server-nameserver"]);

    const policyEntries = Object.entries({
        ...(originalDns["nameserver-policy"] || {}),
        ...(originalDns["proxy-server-nameserver-policy"] || {}),
    });

    const originalProxyDomains = new Set(
        (proxies || [])
            .filter((p) => p && typeof p.server === "string")
            .map((p) => p.server.toLowerCase())
            .filter((server) => !isIpAddress(server)),
    );
    const isOriginalProxyDomain = createDomainMatcher(originalProxyDomains);

    const shouldRewriteByPsn =
        proxyServerNameservers.length === 1 && isLocalListenDns(proxyServerNameservers[0], listen);
    const shouldRewriteByPolicy = policyEntries.some(
        ([domain, dns]) => isOriginalProxyDomain(domain) && isSingleLocalListenDns(dns, listen),
    );
    const shouldRewriteByHosts =
        proxyServerNameservers.length === 0 || shouldRewriteByPsn || shouldRewriteByPolicy;

    const effectiveProxies = shouldRewriteByHosts && hosts
        ? applyHostsToProxies(proxies, hosts)
        : proxies;

    const proxyDomains = new Set(
        (effectiveProxies || [])
            .filter((p) => p && typeof p.server === "string")
            .map((p) => p.server.toLowerCase())
            .filter((server) => !isIpAddress(server)),
    );
    const matchProxyDomain = createDomainMatcher(proxyDomains);

    const nameservers = toDnsList(originalDns.nameserver);
    const privateDNS = [
        ...new Set(
            [...nameservers, ...proxyServerNameservers]
                .map(stripDnsSuffix)
                .filter((dns) => dns.length > 0 && !isCommonDns(dns, listen)),
        ),
    ];

    const matchedProxyPolicy = {};
    for (const [domain, dns] of policyEntries) {
        if (!matchProxyDomain(domain) || dns == null) continue;
        const dnsList = toDnsList(dns)
            .map(stripDnsSuffix)
            .filter((d) => d.length > 0);
        if (dnsList.length === 0 || dnsList.some((item) => isLocalListenDns(item, listen))) continue;
        matchedProxyPolicy[domain] = Array.isArray(dns) ? dnsList : dnsList[0];
    }

    if (privateDNS.length > 0) {
        const coveredPatterns = Object.keys(matchedProxyPolicy);
        for (const domain of proxyDomains) {
            if (!coveredPatterns.some((pattern) => matchDomainPattern(pattern, domain))) {
                matchedProxyPolicy[domain] = privateDNS;
            }
        }
    }

    const matchedPolicyDomains = Object.keys(matchedProxyPolicy);
    const proxyServerPolicy =
        proxyDomains.size > 0 &&
        proxyDomains.size === matchedPolicyDomains.length &&
        matchedPolicyDomains.every((domain) => proxyDomains.has(domain.toLowerCase()))
            ? simplifyDomainPolicy(matchedProxyPolicy)
            : matchedProxyPolicy;

    const originalFakeIpFilter = toDnsList(originalDns["fake-ip-filter"]);
    const proxyFakeIpFilter = originalFakeIpFilter.filter((pattern) => matchProxyDomain(pattern));

    return {
        privateDNS,
        proxyServerPolicy,
        proxyFakeIpFilter,
        shouldRewriteByHosts,
    };
}

export default {
    COMMON_DNS_LIST,
    canonicalIp,
    isCommonDns,
    stripDnsSuffix,
    isIpAddress,
    hostSpecificity,
    matchDomainPattern,
    createDomainMatcher,
    createHostFinder,
    parseDnsAddress,
    parseListenValue,
    isLoopbackHost,
    isLocalListenTarget,
    isLocalListenDns,
    applyHostsToProxies,
    simplifyDomainPolicy,
    extractPrivateDns,
};
