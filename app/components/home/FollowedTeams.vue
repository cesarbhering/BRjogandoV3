<template>
  <!-- The followed teams, under the home page's filters while "Bookmarked" is on (their matches are
       in it): who they are, each with a button to stop following. The game is shown because an organisation has one team per game. -->
  <section>
    <p :id="id" class="followed-title">{{ $t("follows.listLabel") }}</p>
    <ul class="followed" :aria-labelledby="id">
      <li v-for="team in follows" :key="followKey(team)" class="followed-team">
        <span class="followed-logo">
          <img v-if="team.image || team.country" :src="teamLogoThumb(team.image, team.country)" alt="" />
          <TeamInitials v-else :name="team.name" />
        </span>
        <TeamLink :slug="team.type === 'player' ? null : team.slug" :name="team.name" :game="team.game?.slug" class="followed-name">{{ team.name }}</TeamLink>
        <span v-if="team.game?.name" class="followed-game">{{ team.game.name }}</span>
        <button
          type="button"
          class="followed-remove"
          :aria-label="$t('follows.remove', { name: team.name })"
          :title="$t('follows.remove', { name: team.name })"
          @click="toggleWithToast(team)"
        >
          <v-icon size="16" aria-hidden="true">mdi-close</v-icon>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup>
const { follows, toggleWithToast } = useFollows();
const id = useId();
const { teamLogoThumb } = useLogos();
</script>

<style lang="scss" scoped>
.followed-title {
  margin: 0 0 10px;
  color: var(--brj-smoke);
  font-family: var(--brj-font);
  font-size: var(--brj-text-small);
  text-align: center;
}

.followed {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.followed-team {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  max-width: 100%;
  height: 40px;
  padding-left: 10px;
  border-radius: 999px;
  background: var(--brj-white);
  color: var(--brj-alt-blue);
  font-family: var(--brj-font);
  font-size: var(--brj-text-small);
}

.followed-logo {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 24px;
  height: 24px;

  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}

.followed-name {
  min-width: 0;
  overflow: hidden;
  font-weight: var(--brj-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.followed-game {
  flex-shrink: 0;
  max-width: 45%;
  overflow: hidden;
  color: var(--brj-smoke);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.followed-remove {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-left: -8px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: inherit;
  opacity: 0.65;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    opacity: 1;
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: -4px;
  }
}

[data-theme="dark"] .followed-title {
  color: #b0b0b0;
}

[data-theme="dark"] .followed-team {
  background: #0b1022;
  color: #eef2ff;

  .followed-game {
    color: #9aa3bd;
  }
}
</style>
