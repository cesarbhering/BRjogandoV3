<!-- A fighter in a line: flag and name, the Brazilian in bold, who lost stepped back. flip: the flag after the name. -->
<template>
  <span class="fighter" :class="{ br: side.country === 'BR', lost, flip }">
    <img v-if="side.country" class="flag" :src="flagUrl(side.country)" :alt="ufcCountry(side.country, locale)" :title="ufcCountry(side.country, locale)" width="22" height="15" />
    <span class="name">{{ side.name }}</span>
  </span>
</template>

<script setup>
import { flagUrl } from "#shared/utils/countries";
import { ufcCountry } from "#shared/utils/ufc";

defineProps({
  side: { type: Object, required: true },
  lost: { type: Boolean, default: false },
  flip: { type: Boolean, default: false },
});
const { locale } = useI18n();
</script>

<style lang="scss" scoped>
.fighter {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.flip {
  flex-direction: row-reverse;
  text-align: right;
}

.br {
  font-weight: var(--brj-weight-bold);
}

.lost {
  opacity: 0.55;
}

.name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.flag {
  flex-shrink: 0;
  width: 22px;
  height: 15px;
  border-radius: 2px;
  object-fit: cover;
}
</style>
