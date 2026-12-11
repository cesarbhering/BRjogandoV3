// Marks the page as hydrated (composables/useHydrated.js). "app:mounted" is too early: the home page
// hydrates after it because of its async setup (same reason as plugins/bookmarks.client.js).
export default defineNuxtPlugin(() => {
  const hydrated = useHydrated();
  onNuxtReady(() => (hydrated.value = true));
});
