// Lets app/pages/admin.vue check a password before showing the panel.
export default defineEventHandler((event) => {
  requireAdmin(event);
  return { ok: true };
});
