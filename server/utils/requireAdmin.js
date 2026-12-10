// Checks the admin password sent by app/pages/admin.vue in the x-admin-token header.
// The password is NUXT_ADMIN_TOKEN (runtimeConfig.adminToken). While it is unset, only a
// development server accepts the password "admin"; a production server refuses every request.
import { timingSafeEqual, createHash } from "node:crypto";

const digest = (value) => createHash("sha256").update(String(value)).digest();

export function requireAdmin(event) {
  const configured = useRuntimeConfig(event).adminToken;
  const expected = configured || (import.meta.dev ? "admin" : null);
  const given = getHeader(event, "x-admin-token");
  if (!expected || !given || !timingSafeEqual(digest(given), digest(expected))) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }
}
