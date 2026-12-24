import "server-only";

import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { Agent, fetch } from "undici";
import { LogoInputError } from "./logo";

const blocked = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) blocked.addSubnet(address, prefix, "ipv4");

const globalIPv6 = new BlockList();
globalIPv6.addSubnet("2000::", 3, "ipv6");
for (const [address, prefix] of [
  ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
] as const) blocked.addSubnet(address, prefix, "ipv6");

function isPublic(address: string) {
  if (isIP(address) === 4) return !blocked.check(address, "ipv4");
  return isIP(address) === 6 && globalIPv6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

// Resolve once per hop. Keep the original host for TLS and HTTP but restrict
// the socket to these exact validated addresses, including on retries.
async function fetchHop(url: URL, signal: AbortSignal) {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new LogoInputError("Bu adrese erişilemiyor.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  signal.throwIfAborted();
  const addresses = await lookup(host, { all: true, verbatim: true }).catch(() => {
    throw new LogoInputError("Adres çözümlenemedi.");
  });
  if (!addresses.length || !addresses.every(({ address }) => isPublic(address))) {
    throw new LogoInputError("Bu adrese erişilemiyor.");
  }
  const dispatcher = new Agent({
    connect: {
      lookup(_name, options, callback) {
        const first = addresses[0];
        if (options.all) callback(null, addresses);
        else callback(null, first.address, first.family);
      },
    },
  });
  try {
    return await fetch(url, { signal, dispatcher, redirect: "manual" });
  } finally {
    // Graceful close waits for the caller to consume or cancel the body.
    void dispatcher.close().catch(() => {});
  }
}

export async function ssrfSafeFetch(initialUrl: URL, options: { signal: AbortSignal; maxRedirects?: number }) {
  let url = initialUrl;
  for (let hop = 0; ; hop++) {
    const res = await fetchHop(url, options.signal);
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return res;
    await res.body?.cancel();
    if (hop >= (options.maxRedirects ?? 5)) throw new LogoInputError("Link çok fazla yönlendirme yapıyor.");
    url = new URL(location, url);
  }
}
