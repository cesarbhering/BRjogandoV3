// Country of a chat user, looked up offline from their IP when they pick a nickname.
// Uses GeoLite2 data created by MaxMind (https://www.maxmind.com), via the geoip-country package.
import geoip from "geoip-country";
import { isCountryCode } from "#shared/utils/countries";

// clientIpHeader names the header the reverse proxy puts the visitor's IP in, for example
// "x-real-ip" (nginx) or "cf-connecting-ip" (Cloudflare). Leave it empty when Node faces the
// internet directly: any client can fake these headers, so only trust one your proxy sets.
export function clientIp(handshake, clientIpHeader) {
  if (clientIpHeader) {
    const value = handshake.headers[clientIpHeader.toLowerCase()];
    if (typeof value === "string" && value) {
      // X-Forwarded-For lists every hop: the last entry is the one our proxy added.
      return value.split(",").map((ip) => ip.trim()).filter(Boolean).pop();
    }
  }
  return handshake.address;
}

export function countryFromIp(ip) {
  const code = ip ? geoip.lookup(ip)?.country : null;
  return code && isCountryCode(code) ? code : null;
}

// In development every visitor is localhost, which has no country. Use this machine's
// public IP instead, so flags show up while testing. Never runs in production builds.
let devPublicIp = null;

function developmentPublicIp() {
  devPublicIp ??= fetch("https://api.ipify.org", { signal: AbortSignal.timeout(3000) })
    .then((response) => (response.ok ? response.text() : null))
    .then((text) => text?.trim() || null)
    .catch(() => null)
    .then((ip) => {
      if (!ip) devPublicIp = null; // try again on the next sign-up
      return ip;
    });
  return devPublicIp;
}

export async function lookupCountry(handshake, clientIpHeader) {
  const country = countryFromIp(clientIp(handshake, clientIpHeader));
  if (country || !import.meta.dev) return country;
  return countryFromIp(await developmentPublicIp());
}
