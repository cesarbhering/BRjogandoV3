<template>
  <!-- The site's toast (useToast). Keyed by id, so a toast replacing another starts its own timeout. -->
  <v-snackbar :key="toast.id" v-model="toast.open" :timeout="3500" location="bottom" color="#040c2d">
    <v-icon v-if="toast.icon" size="18" class="mr-2" aria-hidden="true">{{ toast.icon }}</v-icon>{{ toast.text }}
    <template v-if="toast.action" #actions>
      <v-btn variant="text" color="#ffdf00" @click="runAction">{{ toast.action.label }}</v-btn>
    </template>
  </v-snackbar>
</template>

<script setup>
const { toast } = useToast();

function runAction() {
  const run = toast.value.action?.run;
  toast.value.open = false;
  run?.();
}
</script>
