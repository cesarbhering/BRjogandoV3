<template>
  <!-- Asked once, right after the first save (a match bookmarked, a team followed): tell them when their matches start?
       "Sim" turns on "when it starts" (and asks the phone's permission where it must); "Agora não" doesn't, and both are
       final: the switches stay in Settings. Consent by an action, as the privacy policy says (push.js). -->
  <v-dialog :model-value="askNow" transition="dialog-bottom-transition" max-width="420" persistent>
    <section class="ask" role="alertdialog" aria-labelledby="ask-title" aria-describedby="ask-text">
      <v-icon size="30" aria-hidden="true">mdi-bell-ring-outline</v-icon>
      <h2 id="ask-title">{{ $t("push.askTitle") }}</h2>
      <p id="ask-text">{{ $t("push.askText") }}</p>
      <div class="buttons">
        <button type="button" class="no" @click="answerAsk(false)">{{ $t("push.askNo") }}</button>
        <button type="button" class="yes" @click="answerAsk(true)">{{ $t("push.askYes") }}</button>
      </div>
    </section>
  </v-dialog>
</template>

<script setup>
import { usePush } from "../push";

const { askNow, answerAsk } = usePush();
</script>

<style scoped>
.ask {
  display: grid;
  gap: 10px;
  justify-items: center;
  padding: 22px 20px 18px;
  border-radius: 18px;
  background: var(--brj-alt-blue);
  color: var(--brj-white);
  font-family: var(--brj-font);
  text-align: center;
}

h2 {
  margin: 0;
  font-size: 19px;
  line-height: 1.25;
}

p {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  opacity: 0.9;
}

.buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
  margin-top: 6px;
}

button {
  min-height: 46px;
  border: 0;
  border-radius: 999px;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
}

.no {
  background: rgb(255 255 255 / 12%);
  color: var(--brj-white);
}

.yes {
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
}
</style>
