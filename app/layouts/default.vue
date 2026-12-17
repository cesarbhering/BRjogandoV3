<template>
  <v-app>
    <AppHeader /> 
    <slot />
     <AppFooter /> 
    <ModalsMatchModalHost />
    <SurfEventModalHost />
    <UfcEventModalHost />
    <AppToast />
  </v-app>
</template>

<script setup>
</script>

<style lang="scss">
body,
html {
  overflow-x: hidden;
}

/* Phones and small tablets scroll by touch: no page scrollbar taking width from the layout
   (Vuetify forces one with overflow-y: scroll). */
@media (max-width: 960px) {
  html {
    overflow-y: auto;
    scrollbar-width: none;
  }

  html::-webkit-scrollbar {
    display: none;
  }
}</style>