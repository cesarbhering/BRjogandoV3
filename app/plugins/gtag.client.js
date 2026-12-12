export default defineNuxtPlugin((nuxtApp) => {
  if (isApp) return; // no Google Analytics in the phone app
  const { gtagId } = useRuntimeConfig().public;
  
  function gtag() {
    window.dataLayer.push(arguments);
  }
  
  window.dataLayer = window.dataLayer || [];
  
  gtag("js", new Date());
  gtag("config", gtagId);
  
  useHead({
    script: [
      {
        src: `https://www.googletagmanager.com/gtag/js?id=${gtagId}`,
        async: true,
      },
    ],
  });
});