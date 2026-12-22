import { expect } from "chai";
import { Base64 } from "js-base64";
import { ProxyUtils } from "@/core/proxy-utils";
import assembleSurge from "@/kit/assemble-surge";
import { fromNodes } from "@/kit/convert";

const TEST_UUID = "11111111-2222-3333-4444-555555555555";

describe("upstream sync — protocol fixes, Surge 6, Surfboard VLESS & Mihomo Snell v6", function () {
    it("decodes AnyTLS URI password only once when it contains percent signs", function () {
        const rawPass = "p@ss%25word";
        const uri = `anytls://${encodeURIComponent(rawPass)}@1.2.3.4:443?sni=example.com#AnyTLS`;
        const [proxy] = ProxyUtils.parse(uri);
        expect(proxy.password).to.equal(rawPass);
    });

    it("preserves XHTTP extra on non-REALITY Shadowsocks URI round-trips", function () {
        const userInfo = Base64.encode("aes-128-gcm:example-password");
        const extra = JSON.stringify({
            xmux: { maxConcurrency: 8, cMaxReuseTimes: 32 },
            headers: { "X-Test": "a+b=c&d#e" },
        });
        const uri = `ss://${userInfo}@ss.example.com:443?type=xhttp&security=tls&path=%2Fxhttp&extra=${encodeURIComponent(extra)}#SS%20XHTTP`;
        const [proxy] = ProxyUtils.parse(uri);
        expect(proxy._extra).to.equal(extra);

        const exported = ProxyUtils.produce([proxy], "uri", "external");
        expect(new URL(exported).searchParams.get("extra")).to.equal(extra);
    });

    it("keeps all VMess h2 hosts when exporting and re-parsing URI", function () {
        const uri = ProxyUtils.produce(
            [
                {
                    name: "VMess-H2",
                    type: "vmess",
                    server: "1.2.3.4",
                    port: 443,
                    uuid: TEST_UUID,
                    alterId: 0,
                    cipher: "auto",
                    tls: true,
                    network: "h2",
                    "h2-opts": {
                        host: ["a.example.com", "b.example.com"],
                        path: "/h2",
                    },
                },
            ],
            "uri",
            "external",
        );
        const json = JSON.parse(Base64.decode(uri.replace(/^vmess:\/\//, "")));
        expect(json.host).to.equal("a.example.com,b.example.com");

        const [reparsed] = ProxyUtils.parse(uri);
        expect(reparsed["h2-opts"].host).to.deep.equal([
            "a.example.com",
            "b.example.com",
        ]);
    });

    it("supports Egern WireGuard pre-shared-key and sing-box Snell userkey", function () {
        const egernOut = ProxyUtils.produce(
            [
                {
                    name: "WG-Test",
                    type: "wireguard",
                    server: "1.2.3.4",
                    port: 51820,
                    ip: "10.0.0.2",
                    "private-key": "priv",
                    "public-key": "pub",
                    "pre-shared-key": "psk-123",
                },
            ],
            "egern",
            "internal",
        );
        expect(egernOut[0].wireguard.preshared_key).to.equal("psk-123");

        const sbOut = fromNodes([
            {
                name: "Snell-UserKey",
                type: "snell",
                server: "1.2.3.4",
                port: 8443,
                psk: "123456789012",
                version: 6,
                userkey: "uk-abc",
            },
        ]);
        expect(sbOut.outbounds[0].userkey).to.equal("uk-abc");
    });

    it("escapes //, # and ; in Surge/Surfboard node names so lines and groups are not truncated", function () {
        const proxies = [
            {
                name: "HK // Backup #1;test",
                type: "ss",
                server: "1.2.3.4",
                port: 8388,
                cipher: "aes-128-gcm",
                password: "pass",
            },
        ];
        const surgeLines = ProxyUtils.produce(proxies, "surge", "external");
        expect(surgeLines).to.include("HK ／／ Backup ＃1；test=ss,1.2.3.4,8388");
        const conf = assembleSurge(surgeLines);
        expect(conf).to.include("HK ／／ Backup ＃1；test");
    });

    it("optimizes RegexSortOperator while preserving priority and duplicate-name ordering", async function () {
        const proxies = [
            { name: "zulu", server: "b.example" },
            { name: "JP" },
            { name: "hk" },
            { name: "alpha" },
            { name: "HK" },
            { name: "JP" },
            { name: "zulu", server: "a.example" },
        ];
        const output = await ProxyUtils.process(proxies, [
            {
                type: "Regex Sort Operator",
                args: { order: "asc", expressions: ["(?i)^hk", "^(JP|HK)"] },
            },
        ]);
        expect(output.map((p) => p.name)).to.deep.equal([
            "hk",
            "HK",
            "JP",
            "JP",
            "alpha",
            "zulu",
            "zulu",
        ]);
    });

    it("normalizes YAML short-id scalars with anchors/aliases in Clash preprocessor", function () {
        const yaml = `
proxies:
  - name: R1
    type: vless
    server: 1.2.3.4
    port: 443
    uuid: ${TEST_UUID}
    tls: true
    reality-opts: &ropts
      public-key: pub123
      short-id: 0088
  - name: R2
    type: vless
    server: 1.2.3.5
    port: 443
    uuid: ${TEST_UUID}
    tls: true
    reality-opts: *ropts
`;
        const parsed = ProxyUtils.parse(yaml);
        expect(parsed).to.have.length(2);
        expect(parsed[0]["reality-opts"]["short-id"]).to.equal("0088");
        expect(parsed[1]["reality-opts"]["short-id"]).to.equal("0088");
    });

    it("exports VLESS, HTTPUpgrade, and TrustTunnel client-random-auth-key for Surge 6 and round-trips", function () {
        const vlessXhttp = {
            name: "Surge-VLESS-XHTTP",
            type: "vless",
            server: "vless.example.com",
            port: 443,
            uuid: TEST_UUID,
            network: "xhttp",
            tls: true,
            sni: "vless.example.com",
            "xhttp-opts": {
                path: "/xhttp",
                host: "cdn.example.com",
                mode: "packet-up",
            },
        };
        const vmessHu = {
            name: "Surge-VMess-HU",
            type: "vmess",
            server: "vmess.example.com",
            port: 443,
            uuid: TEST_UUID,
            alterId: 0,
            cipher: "auto",
            tls: true,
            network: "ws",
            "ws-opts": {
                path: "/hu",
                "v2ray-http-upgrade": true,
            },
        };
        const tt = {
            name: "Surge-TT",
            type: "trusttunnel",
            server: "tt.example.com",
            port: 443,
            username: "u",
            password: "p",
            "client-random-auth-key": "0011aabbcc",
        };
        const output = ProxyUtils.produce([vlessXhttp, vmessHu, tt], "surge", "external");
        expect(output).to.include("Surge-VLESS-XHTTP=vless,vless.example.com,443");
        expect(output).to.include("xhttp=true");
        expect(output).to.include("Surge-VMess-HU=vmess,vmess.example.com,443");
        expect(output).to.include("ws-http-upgrade=true");
        expect(output).to.include("client-random-auth-key=0011aabbcc");

        const reparsed = ProxyUtils.parse(output);
        expect(reparsed).to.have.length(3);
        expect(reparsed[0].type).to.equal("vless");
        expect(reparsed[0].network).to.equal("xhttp");
        expect(reparsed[1]["ws-opts"]["v2ray-http-upgrade"]).to.equal(true);
        expect(reparsed[2]["client-random-auth-key"]).to.equal("0011aabbcc");

        // Non-hex client-random-auth-key must be rejected
        const badTt = { ...tt, "client-random-auth-key": "not-hex!" };
        expect(ProxyUtils.produce([badTt], "surge", "external")).to.equal("");
    });

    it("exports VLESS for Surfboard while keeping VMess HTTPUpgrade and Snell ShadowTLS filtered", function () {
        const vlessNode = {
            name: "SB-VLESS",
            type: "vless",
            server: "1.2.3.4",
            port: 443,
            uuid: TEST_UUID,
            network: "ws",
            tls: true,
            "ws-opts": { path: "/ws", "v2ray-http-upgrade": true },
        };
        const vmessHu = {
            name: "SB-VMess-HU",
            type: "vmess",
            server: "1.2.3.4",
            port: 443,
            uuid: TEST_UUID,
            alterId: 0,
            network: "ws",
            "ws-opts": { path: "/hu", "v2ray-http-upgrade": true },
        };
        const snellSt = {
            name: "SB-Snell-ST",
            type: "snell",
            server: "1.2.3.4",
            port: 443,
            version: 4,
            psk: "123456789012",
            plugin: "shadow-tls",
            "plugin-opts": { host: "sni.example", password: "st", version: 3 },
        };
        const out = ProxyUtils.produce([vlessNode, vmessHu, snellSt], "surfboard", "external");
        expect(out).to.include("SB-VLESS=vless,1.2.3.4,443");
        expect(out).to.include("ws-http-upgrade=true");
        expect(out).to.not.include("SB-VMess-HU");
        expect(out).to.not.include("SB-Snell-ST");
    });

    it("supports valid Snell v6 in mihomo and filters invalid PSK/obfs/mode", function () {
        const validV6 = {
            name: "Snell6-OK",
            type: "snell",
            server: "1.2.3.4",
            port: 443,
            version: 6,
            psk: "123456789012",
            mode: "unshaped",
        };
        const badPsk = { ...validV6, name: "Snell6-ShortPSK", psk: "short" };
        const badObfs = {
            ...validV6,
            name: "Snell6-Obfs",
            "obfs-opts": { mode: "http", host: "a.com" },
        };
        const badMode = { ...validV6, name: "Snell6-BadMode", mode: "weird" };

        const res = ProxyUtils.produce([validV6, badPsk, badObfs, badMode], "mihomo", "internal");
        expect(res).to.have.length(1);
        expect(res[0].name).to.equal("Snell6-OK");
        expect(res[0].version).to.equal(6);
        expect(res[0].mode).to.equal("unshaped");
    });

    it("infers REALITY support-x25519mlkem768 for Loon tls-profile and keeps it only for mihomo", function () {
        const line = `Loon-R=vless,up.example.com,443,"${TEST_UUID}",public-key=up-key,tls-profile=chrome147`;
        const [parsed] = ProxyUtils.parse(line);
        expect(parsed["reality-opts"]["support-x25519mlkem768"]).to.equal(true);

        const xhttpWithDownload = {
            name: "Split",
            type: "vless",
            server: "up.example.com",
            port: 443,
            uuid: TEST_UUID,
            network: "xhttp",
            tls: true,
            "reality-opts": { "public-key": "up-key" },
            "xhttp-opts": {
                path: "/xhttp",
                "download-settings": {
                    server: "down.example.com",
                    port: 443,
                    tls: true,
                    "reality-opts": {
                        "public-key": "down-key",
                        "support-x25519mlkem768": true,
                    },
                },
            },
        };

        const [mihomo] = ProxyUtils.produce([JSON.parse(JSON.stringify(xhttpWithDownload))], "mihomo", "internal");
        expect(
            mihomo["xhttp-opts"]["download-settings"]["reality-opts"]["support-x25519mlkem768"],
        ).to.equal(true);

        const [karing] = ProxyUtils.produce([JSON.parse(JSON.stringify(xhttpWithDownload))], "karing", "internal");
        expect(
            karing["xhttp-opts"]["download-settings"]["reality-opts"]["support-x25519mlkem768"],
        ).to.equal(undefined);

        const [rocket] = ProxyUtils.produce([JSON.parse(JSON.stringify(xhttpWithDownload))], "shadowrocket", "internal");
        expect(
            rocket["xhttp-opts"]["download-settings"]["reality-opts"]["support-x25519mlkem768"],
        ).to.equal(undefined);
    });

    it("keeps Punycode server and SNI hosts in ASCII from share links", function () {
        const unicodeUri = `vless://${TEST_UUID}@downloadcfpro.高速下载.com:443?sni=sni.高速下载.com#PunycodeTest`;
        const [parsed] = ProxyUtils.parse(unicodeUri);
        expect(parsed.server).to.equal("downloadcfpro.xn--ghq880n3na965a.com");
        expect(parsed.sni).to.equal("sni.xn--ghq880n3na965a.com");

        const asciiUri = `vless://${TEST_UUID}@downloadcfpro.xn--ghq880n3na965a.com:443#PunycodeAscii`;
        const [parsedAscii] = ProxyUtils.parse(asciiUri);
        expect(parsedAscii.server).to.equal("downloadcfpro.xn--ghq880n3na965a.com");
    });

    it("writes Surge client-fingerprint, filters QUIC ALPN, and exports WireGuard peer-passthrough-ports", function () {
        const vlessChrome = {
            name: "Surge-VLESS",
            type: "vless",
            server: "1.2.3.4",
            port: 443,
            uuid: TEST_UUID,
            tls: true,
            "client-fingerprint": "chrome",
        };
        const trojanSafari = {
            name: "Surge-Trojan",
            type: "trojan",
            server: "1.2.3.4",
            port: 443,
            password: "pass",
            "client-fingerprint": "safari",
        };
        const hy2 = {
            name: "Surge-Hy2",
            type: "hysteria2",
            server: "1.2.3.4",
            port: 443,
            password: "pass",
            alpn: ["h3", "h2", "http/1.1"],
            "client-fingerprint": "chrome",
        };
        const wg = {
            name: "Surge-WG",
            type: "wireguard",
            server: "1.2.3.4",
            port: 51820,
            "private-key": "priv",
            "public-key": "pub",
            ip: "10.0.0.2",
            "peer-passthrough-ports": [80, 443],
        };
        const out = ProxyUtils.produce([vlessChrome, trojanSafari, hy2, wg], "surge", "external", {
            "include-unsupported-proxy": true,
        });
        expect(out).to.include("Surge-VLESS=vless,1.2.3.4,443");
        expect(out).to.include("client-fingerprint=chromium-155");
        expect(out).to.include("client-fingerprint=apple-26");
        const hy2Line = out.split("\n").find((l) => l.startsWith("Surge-Hy2="));
        expect(hy2Line).to.not.include("alpn=");
        expect(hy2Line).to.not.include("client-fingerprint=");
        expect(out).to.include("peer-passthrough-ports = 80, 443");
    });

    it("supports Snell v6 in Surfboard and rejects invalid PSK/obfs", function () {
        const snellV6 = {
            name: "SB-Snell6",
            type: "snell",
            server: "1.2.3.4",
            port: 443,
            version: 6,
            psk: "123456789012",
            mode: "unshaped",
        };
        const out = ProxyUtils.produce([snellV6], "surfboard", "external");
        expect(out).to.include("SB-Snell6=snell,1.2.3.4,443,version=6,psk=\"123456789012\",mode=unshaped");

        const badPsk = { ...snellV6, name: "SB-BadPSK", psk: "short" };
        expect(ProxyUtils.produce([badPsk], "surfboard", "external")).to.equal("");
    });

    it("supports Loon interface, allow-other-interface, and writes sni for TLS nodes", function () {
        const line = `Loon-Trojan=trojan,1.2.3.4,443,"pass",sni=example.com,interface=en0,allow-other-interface=true`;
        const [parsed] = ProxyUtils.parse(line);
        expect(parsed["interface-name"]).to.equal("en0");
        expect(parsed["allow-other-interface"]).to.equal(true);
        expect(parsed.sni).to.equal("example.com");

        const out = ProxyUtils.produce([parsed], "Loon", "external");
        expect(out).to.include("sni=example.com");
        expect(out).to.not.include("tls-name=");
        expect(out).to.include("interface=en0");
        expect(out).to.include("allow-other-interface=true");
    });

    it("exports Egern 2.22+ Snell v6 & VLESS encryption and preserves Stash ECN", function () {
        const snell6 = {
            name: "Egern-Snell6",
            type: "snell",
            server: "1.2.3.4",
            port: 443,
            version: 6,
            psk: "123456789012",
            mode: "unshaped",
        };
        const [egernNode] = ProxyUtils.produce([snell6], "egern", "internal");
        expect(egernNode.snell.version).to.equal(6);
        expect(egernNode.snell.mode).to.equal("unshaped");

        const hy2 = {
            name: "Stash-Hy2",
            type: "hysteria2",
            server: "1.2.3.4",
            port: 443,
            password: "pass",
            ecn: "on",
        };
        const [stashNode] = ProxyUtils.produce([hy2], "stash", "internal");
        expect(stashNode.ecn).to.equal(true);
    });

    it("parses NaiveProxy URI and exports to Mihomo, Stash, and sing-box with UoT", function () {
        const uri = "naive+https://user:pass@naive.example.com:443?extra-headers=Host%3A%20cdn.example.com#NaiveNode";
        const [parsed] = ProxyUtils.parse(uri);
        expect(parsed.type).to.equal("naive");
        expect(parsed.protocol).to.equal("https");
        expect(parsed.username).to.equal("user");
        expect(parsed.password).to.equal("pass");
        expect(parsed["extra-headers"]).to.equal("Host: cdn.example.com");

        const withUot = { ...parsed, udp: true, uot: true, "udp-over-tcp-version": 2 };
        const [mihomo] = ProxyUtils.produce([withUot], "mihomo", "internal");
        expect(mihomo.type).to.equal("naive");
        expect(mihomo.protocol).to.equal("https");
        expect(mihomo.udp).to.equal(true);
        expect(mihomo["udp-over-tcp"]).to.equal(true);
        expect(mihomo["udp-over-tcp-version"]).to.equal(2);

        const [stash] = ProxyUtils.produce([withUot], "stash", "internal");
        expect(stash.type).to.equal("naive");
        expect(stash.quic).to.equal(false);
        expect(stash["udp-over-tcp"]).to.equal(true);
        expect(stash["extra-headers"]).to.deep.equal({ Host: "cdn.example.com" });

        const [sb] = ProxyUtils.produce([withUot], "sing-box", "internal");
        expect(sb.type).to.equal("naive");
        expect(sb.udp_over_tcp).to.deep.equal({ enabled: true, version: 2 });
    });
});
