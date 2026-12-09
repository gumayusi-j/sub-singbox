// Build the body of a /sub/<token> response.
//
// The stored snapshot is the raw subscription body, so every client dialect is
// re-derived here on demand: sing-box is assembled into a full config, and the
// other targets go through whichever ProxyUtils producer the target table
// names. Nothing is cached on disk - a render is cheap, and the ETag already
// lets a client skip a body it has.

import crypto from "crypto";
import { ProxyUtils } from "@/core/proxy-utils";
import { fromNodes, parseNodes, parseSubscriptionDoc } from "../kit/convert";
import { applyHostsToProxies, extractPrivateDns } from "../kit/common-dns";
import { mergeParsed, dedupeNodeNames } from "../kit/merge";
import assemble from "../kit/assemble";
import assembleClash from "../kit/assemble-clash";
import assembleSurge from "../kit/assemble-surge";
import { assembleAcl } from "../kit/acl4ssr/build";
import { findScheme } from "../kit/schemes";
import { filterNodeNames, normalizeNodeFilter } from "../kit/nodes/filter";
import { executeNodePipeline, dedupeByAddress } from "../kit/nodes/pipeline";
import { CompatError } from "../kit/compat";
import { formatUserInfoHeader } from "./usage";

// The name a node is known by - what the user sees in a client, and what a
// name filter is written against.
function nodeName(node) {
    return node && typeof node.name === "string" ? node.name : "";
}

// 规范化台湾节点的小图标（国行 iOS 屏蔽 🇹🇼，替换为全平台通用的珍珠奶茶 🧋）
export function sanitizeTaiwanFlag(nodes) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
        if (!node) continue;
        if (typeof node.name === "string" && node.name.includes("🇹🇼")) {
            node.name = node.name.replaceAll("🇹🇼", "🧋");
        }
        if (typeof node.tag === "string" && node.tag.includes("🇹🇼")) {
            node.tag = node.tag.replaceAll("🇹🇼", "🧋");
        }
    }
}

function isNonNegative(value) {
    return Number.isFinite(value) && value >= 0;
}

// Sum the byte counters and take the earliest expiry, so a merged view shows
// the quota that will actually run out first. Only sources that reported
// something contribute; a source with no usage leaves the rest alone.
export function aggregateUsage(sources) {
    let upload = null;
    let download = null;
    let total = null;
    let expire = null;
    const notices = [];
    let webPageUrl = null;
    let updateIntervalHours = null;
    let planName = null;
    for (const source of sources) {
        const usage = source && source.usage;
        if (!usage) continue;
        if (isNonNegative(usage.upload)) upload = (upload || 0) + usage.upload;
        if (isNonNegative(usage.download)) download = (download || 0) + usage.download;
        if (isNonNegative(usage.total)) total = (total || 0) + usage.total;
        if (isNonNegative(usage.expire)) {
            expire = expire == null ? usage.expire : Math.min(expire, usage.expire);
        }
        if (Array.isArray(usage.notices)) notices.push(...usage.notices);
        if (!webPageUrl && usage.webPageUrl) webPageUrl = usage.webPageUrl;
        if (!updateIntervalHours && usage.updateIntervalHours) updateIntervalHours = usage.updateIntervalHours;
        if (!planName && usage.planName) planName = usage.planName;
    }
    if (upload == null && download == null && total == null && expire == null) {
        return null;
    }
    return { upload, download, total, expire, origin: "merged", notices, webPageUrl, updateIntervalHours, planName };
}

// Which sources the token addresses. A source token always means exactly that
// one source, whether or not it is enabled - the URL was handed out on purpose.
//
// A global token means every enabled source, narrowed by ?src= when given. The
// one exception is an explicit export (`idsExact`), which honours the ids
// verbatim - including disabled sources, because the user picked them by hand.
export function selectSources(store, resolved, options) {
    options = options || {};
    if (!resolved) return [];
    if (resolved.kind === "source") return [resolved.source];
    if (resolved.kind === "collection") {
        const col = resolved.collection;
        const all = store.list();
        const byId = new Map(all.map((source) => [source.id, source]));
        const ids = Array.isArray(col.sourceIds) ? col.sourceIds : [];
        const wanted = ids.map((id) => byId.get(id)).filter(Boolean);
        return wanted.filter((s) => s.enabled);
    }

    const all = store.list();
    const ids = Array.isArray(options.sourceIds) ? options.sourceIds : null;
    if (ids && options.idsExact) {
        const byId = new Map(all.map((source) => [source.id, source]));
        return ids.map((id) => byId.get(id)).filter(Boolean);
    }

    const enabled = all.filter((s) => s.enabled);
    if (!ids || ids.length === 0) return enabled;

    // When ?src= explicitly names sources, return them even if disabled.
    // This keeps per-source subscription links stable across enable/disable
    // toggles — the client keeps working as long as the source exists.
    const byId = new Map(all.map((source) => [source.id, source]));
    const wanted = ids.map((id) => byId.get(id)).filter(Boolean);
    return wanted.length > 0 ? wanted : enabled.filter((s) => ids.includes(s.id));
}

// No `mode` is forwarded: leaving it unset is what selects the "client"
// profile in kit/defaults.js, which is Tower's one and only run shape (TUN
// tun-in, DNS skeleton, CN-direct). The same goes for the knobs that only mean
// anything to the other profile (addMixed, inboundPort, tun).
function normalizeOptions(options, customSchemes) {
    options = options || {};
    // A scheme id may name a bundled preset or one the user imported. The
    // resolved object is what the builder wants; an id that names neither is
    // dropped so the run falls back to the default skeleton rather than
    // throwing on a stale saved value.
    const scheme = options.aclPreset ? findScheme(options.aclPreset, customSchemes) : null;
    return {
        out:
            options.out === "outbounds" || options.out === "nodes" || options.content === "nodes"
                ? "outbounds"
                : "config",
        aclPreset: scheme !== null ? options.aclPreset : undefined,
        aclScheme: scheme || undefined,
        // A list of nodes to keep, by name. Distinct from a source's
        // excludedNodes, which is a per-source deny list of exact names.
        nodeFilter: normalizeNodeFilter(options.nodeFilter),
        nodePipeline: options.nodePipeline && typeof options.nodePipeline === "object" ? options.nodePipeline : undefined,
        ipv6Enabled: options.ipv6Enabled === true ? true : options.ipv6Enabled === false ? false : undefined,
        remoteDns: options.remoteDns || undefined,
        // Domestic DNS servers (direct-connect). Corresponds to Tower 1.0.22's
        // "国内 DNS（直连）" setting. Accepts a comma-separated list or a single
        // address; default is the resolver each builder uses (223.5.5.5).
        localDns: options.localDns || undefined,
        // Everything below is only ever read by assemble()/assembleAcl().
        final: options.final || undefined,
        proxyGroupTag: options.proxyGroupTag || undefined,
        addAutoGroup: options.addAutoGroup,
        foldRules: options.foldRules === true,
        rules: Array.isArray(options.rules) ? options.rules : undefined,
        includeUnsupportedProxy:
            options.includeUnsupportedProxy === true ||
            options.includeUnsupportedProxy === "true",
    };
}

function sha256(text) {
    return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

export function etagFor(body) {
    return '"' + sha256(body).slice(0, 32) + '"';
}

function errorResponse(status, message, extra) {
    return {
        status,
        headers: { "Cache-Control": "no-store" },
        body: Object.assign({ ok: false, error: message }, extra || {}),
        content: "application/json",
        sources: [],
    };
}

// renderSubscription(store, resolved, options)
//   resolved ... { kind: "global" } | { kind: "source", source } (store.resolveToken)
//   options .... { target, out, aclPreset, mode, sourceIds, remoteDns, usageHeader }
//
// Returns { status, headers, body, content, sources, usage, warnings }.
// `body` is a string for the dialect targets and a plain object for errors.
export function renderSubscription(store, resolved, options) {
    options = options || {};
    if (resolved && resolved.kind === "collection" && resolved.collection && resolved.collection.options) {
        options = Object.assign({}, resolved.collection.options, options);
    }
    const target = options.target;
    if (!target) return errorResponse(400, "no client dialect resolved");

    const sources = selectSources(store, resolved, options);
    if (sources.length === 0) {
        return errorResponse(
            409,
            resolved && resolved.kind === "global"
                ? "no enabled subscription sources"
                : "subscription source not found",
        );
    }

    // A source that has never been refreshed has no snapshot yet. That is a
    // different failure from a wrong token, so it gets its own status.
    const withSnapshots = [];
    for (const source of sources) {
        const text = store.readSnapshot(source.id);
        if (typeof text === "string" && text.trim() !== "") {
            withSnapshots.push({ source, text });
        }
    }
    if (withSnapshots.length === 0) {
        return errorResponse(409, "no snapshot yet; refresh the subscription first");
    }

    const warnings = [];
    const normalized = normalizeOptions(options, (store.getSettings() || {}).customSchemes);
    const allPrivateDns = [];
    const aggregatedProxyPolicy = {};
    const aggregatedProxyFakeIpFilter = [];

    // Each body is parsed into nodes and metadata (dns / hosts).
    // Hosts rewriting applies to nodes directly so that IPs are used with original SNI preserved.
    let parsedNodes = withSnapshots.map((entry) => {
        const docInfo = parseSubscriptionDoc(entry.text);
        let nodes = docInfo.nodes;
sanitizeTaiwanFlag(nodes);

        // Extract genuine private DNS and node policies before hosts rewriting
        // so shouldRewriteByHosts inspects the original node domains.
        let shouldRewriteByHosts = true;
        if (docInfo.dns) {
            const extracted = extractPrivateDns(docInfo.dns, nodes, docInfo.hosts);
            shouldRewriteByHosts = extracted.shouldRewriteByHosts;
            if (extracted.privateDNS && extracted.privateDNS.length > 0) {
                allPrivateDns.push(...extracted.privateDNS);
            }
            if (extracted.proxyServerPolicy) {
                Object.assign(aggregatedProxyPolicy, extracted.proxyServerPolicy);
            }
            if (extracted.proxyFakeIpFilter) {
                aggregatedProxyFakeIpFilter.push(...extracted.proxyFakeIpFilter);
            }
        }

        // Apply hosts mapping to nodes only when needed (no valid proxy-server-nameserver
        // or local listen loop), preserving SNI and transport Host headers.
        if (docInfo.hosts && shouldRewriteByHosts) {
            nodes = applyHostsToProxies(nodes, docInfo.hosts);
        }

        // Filter out excluded nodes for this source
        const excluded = entry.source.excludedNodes;
        if (Array.isArray(excluded) && excluded.length > 0) {
            const excludedSet = new Set(excluded);
            nodes = nodes.filter((node) => !excludedSet.has(node && node.name));
        }
        // Keep only the nodes the name filter selects. An expression that
        // cannot be evaluated leaves the node list alone and says so: a saved
        // filter going bad should not silently empty someone's subscription.
        if (normalized.nodeFilter) {
            const filtered = filterNodeNames(
                nodes.map((node) => [nodeName(node)]),
                normalized.nodeFilter.pattern,
                normalized.nodeFilter,
            );
            if (filtered.error) {
                warnings.push({
                    message: "节点名称筛选未生效：" + filtered.error,
                    path: "nodeFilter",
                });
            } else {
                const keep = new Set(filtered.names.map((pair) => pair[0]));
                nodes = nodes.filter((node) => keep.has(nodeName(node)));
            }
        }
        // Apply custom node order if set
        const order = entry.source.nodeOrder;
        if (Array.isArray(order) && order.length > 0) {
            const orderIndex = new Map(order.map((name, i) => [name, i]));
            nodes.sort((a, b) => {
                const ai = orderIndex.has(a && a.name) ? orderIndex.get(a.name) : Infinity;
                const bi = orderIndex.has(b && b.name) ? orderIndex.get(b.name) : Infinity;
                return ai - bi;
            });
        }
        if (normalized.nodePipeline) {
            nodes = executeNodePipeline(nodes, normalized.nodePipeline, warnings);
        }
        sanitizeTaiwanFlag(nodes);
        return nodes;
    });

    if (normalized.nodePipeline && (normalized.nodePipeline.dedupeAddress === true || normalized.nodePipeline.dedupe === true)) {
        const globalSeen = new Set();
        parsedNodes = parsedNodes.map((nodes) => {
            return dedupeByAddress(nodes, warnings, globalSeen);
        });
    }

    normalized.extractedDns = {
        privateDNS: [...new Set(allPrivateDns)],
        proxyServerPolicy: aggregatedProxyPolicy,
        proxyFakeIpFilter: [...new Set(aggregatedProxyFakeIpFilter)],
    };

    const nodeCount = parsedNodes.reduce((sum, list) => sum + list.length, 0);
    if (nodeCount === 0) {
        return errorResponse(409, "stored snapshot contains no supported nodes");
    }

    let body;
    let contentType = target.contentType;
    const skippedNodes = [];

    try {
        if (target.mode === "singbox") {
            const isHiddify = target.id === "hiddify";
            const isNodesOnly = normalized.out === "outbounds";
            const fromResults = parsedNodes.map((nodes) => {
                const opts =
                    isHiddify && isNodesOnly
                        ? Object.assign({}, normalized, { hideHelpers: true })
                        : normalized;
                return fromNodes(nodes, opts);
            });
            // Collect skipped nodes from each source's fromNodes result.
            for (const result of fromResults) {
                if (result && Array.isArray(result.skippedNodes)) {
                    skippedNodes.push(...result.skippedNodes);
                }
            }
            const parsed = mergeParsed(fromResults, warnings);
            if (isNodesOnly) {
                if (isHiddify) {
                    const hasShadowTLS = parsedNodes.some((list) =>
                        list.some((node) => node?.plugin === "shadow-tls"),
                    );
                    if (!hasShadowTLS) {
                        // Ordinary list: plain URI list
                        const nodes = dedupeNodeNames(parsedNodes, warnings);
                        body = ProxyUtils.produce(nodes, "uri", "external");
                        contentType = "text/plain; charset=utf-8";
                    } else {
                        // With ShadowTLS: outbounds-only JSON with §hide§
                        body = JSON.stringify(
                            { outbounds: parsed.outbounds },
                            null,
                            2,
                        );
                        contentType = "application/json; charset=utf-8";
                    }
                } else {
                    body = JSON.stringify(
                        { outbounds: parsed.outbounds, endpoints: parsed.endpoints },
                        null,
                        2,
                    );
                }
            } else {
                const config = normalized.aclPreset
                    ? assembleAcl(parsed, normalized)
                    : assemble(parsed, normalized);
                body = JSON.stringify(config, null, 2);
            }
        } else {
            // Every other dialect keys entries by display name, so dedupe on
            // name rather than on the sing-box tag.
            const nodes = dedupeNodeNames(parsedNodes, warnings);
            const isNodesOnly = normalized.out === "outbounds";
            if (target.id === "shadowrocket" && isNodesOnly) {
                const hasShadowTLS = nodes.some(
                    (node) => node?.plugin === "shadow-tls",
                );
                if (hasShadowTLS) {
                    // Output proxies-only YAML
                    const produced = ProxyUtils.produce(
                        nodes,
                        "shadowrocket",
                        "external",
                    );
                    body =
                        typeof produced === "string"
                            ? produced
                            : JSON.stringify(produced, null, 2);
                    contentType = "text/yaml; charset=utf-8";
                } else {
                    // Output URI list
                    const produced = ProxyUtils.produce(nodes, "uri", "external");
                    body =
                        typeof produced === "string"
                            ? produced
                            : JSON.stringify(produced, null, 2);
                    contentType = "text/plain; charset=utf-8";
                }
            } else {
                const produced = ProxyUtils.produce(nodes, target.produce, "external", { skippedNodes });
                const raw = typeof produced === "string" ? produced : JSON.stringify(produced, null, 2);

                // Clash-family targets (clash, stash, shadowrocket, karing) receive
                // a complete config with dns, proxy-groups and rules — the same
                // structure Tower exports.
                const CLASH_IDS = new Set(["clash", "stash", "shadowrocket", "karing"]);
                // Surfboard and Surge (profile mode) receive a complete .conf with
                // [General], [Proxy], [Proxy Group], and [Rule] sections.
                // Surfboard requires [Proxy] to recognize nodes; without sections
                // Surfboard will parse 0 nodes.
                const SURGE_IDS = new Set(["surfboard", "surge"]);

                if (CLASH_IDS.has(target.id) && !isNodesOnly) {
                    body = assembleClash(raw, normalized.aclScheme, Object.assign({}, normalized, { targetId: target.id }));
                } else if (SURGE_IDS.has(target.id) && !isNodesOnly) {
                    body = assembleSurge(raw, normalized.aclScheme, Object.assign({}, normalized, { targetId: target.id }));
                } else if (target.id === "surfboard" && isNodesOnly) {
                    body = "[Proxy]\n" + raw.trim() + "\n";
                } else {
                    body = raw;
                }
            }
        }
    } catch (e) {
        if (e instanceof CompatError) return errorResponse(422, e.message);
        return errorResponse(500, e && e.message ? e.message : String(e));
    }

    // Last-Modified is the newest refresh among the sources that contributed.
    let lastModifiedMs = 0;
    for (const { source } of withSnapshots) {
        const stamp = Date.parse(source.lastUpdatedAt || source.lastCheckedAt || "");
        if (Number.isFinite(stamp) && stamp > lastModifiedMs) lastModifiedMs = stamp;
    }

    const headers = {
        "Content-Type": contentType,
        ETag: etagFor(body),
        "Cache-Control": "no-store",
    };
    if (lastModifiedMs > 0) {
        headers["Last-Modified"] = new Date(lastModifiedMs).toUTCString();
    }

    const usage = aggregateUsage(withSnapshots.map((entry) => entry.source));
    if (usage && options.usageHeader !== false) {
        const header = formatUserInfoHeader(usage);
        if (header) headers["Subscription-Userinfo"] = header;
    }

    return {
        status: 200,
        headers,
        body,
        content: contentType,
        sources: withSnapshots.map((entry) => entry.source),
        usage,
        warnings,
        skippedNodes,
        lastModifiedMs,
    };
}

// RFC 7232 precedence: If-None-Match wins outright when present, and
// If-Modified-Since is only consulted when it is absent.
export function isNotModified(rendered, headers) {
    headers = headers || {};
    const inm = headers["if-none-match"];
    if (typeof inm === "string" && inm.trim() !== "") {
        const candidates = inm.split(",").map((value) => value.trim());
        return candidates.includes("*") || candidates.includes(rendered.headers.ETag);
    }
    const ims = headers["if-modified-since"];
    if (typeof ims === "string" && rendered.lastModifiedMs > 0) {
        const since = Date.parse(ims);
        if (Number.isFinite(since)) {
            // HTTP dates have one-second resolution.
            return Math.floor(rendered.lastModifiedMs / 1000) <= Math.floor(since / 1000);
        }
    }
    return false;
}

export default {
    renderSubscription,
    selectSources,
    aggregateUsage,
    isNotModified,
    etagFor,
};
