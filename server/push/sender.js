// How notifications leave: Firebase with NUXT_FIREBASE_SERVICE_ACCOUNT; without it, in development, the log instead
// (nothing is sent); in production, nothing. Shared by the job (server/plugins/push.js) and the admin's test
// (server/api/admin/push-test.post.js), so both use the same access token.
import { createFcm, parseServiceAccount } from "./fcm.js";

const logInstead = async (address, message) => {
  console.info(`[push] (not sent) to ${address.slice(0, 8)}…: ${message.title} | ${message.body}`);
  return "sent";
};

let cached; // undefined until asked: then the sender, or null

/** send(address, message) -> "sent" | "gone" | an error's name; null when notifications can't be sent here. */
export function getSender(config) {
  if (cached !== undefined) return cached;
  let account = null;
  try {
    account = parseServiceAccount(config.firebaseServiceAccount);
  } catch {
    // Never the error itself: JSON.parse's quotes the text, which holds the key.
    console.error("[push] NUXT_FIREBASE_SERVICE_ACCOUNT can't be read; notifications are off");
  }
  cached = account ? createFcm(account) : import.meta.dev ? logInstead : null;
  return cached;
}

/** Whether real notifications go out (a Firebase key), not just the development log. */
export const sendsForReal = (config) => {
  try {
    return !!parseServiceAccount(config.firebaseServiceAccount);
  } catch {
    return false;
  }
};
