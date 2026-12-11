<template>
  <v-app>
    <AppHeader /> 
    <slot />
     <AppFooter /> 
    <ModalsMatchModalHost />
  </v-app>
</template>

<script setup>
</script>

<style lang="scss">
body,
html {
  overflow-x: hidden;
}</style>