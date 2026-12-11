<template>
  <!-- Group standings: wins, losses and maps; the open match's teams and Brazilian teams marked. -->
  <table class="road-table">
    <thead>
      <tr>
        <th scope="col" class="num">#</th>
        <th scope="col">{{ $t("road.team") }}</th>
        <th scope="col" class="num">{{ $t("road.wins") }}</th>
        <th scope="col" class="num">{{ $t("road.losses") }}</th>
        <th v-if="hasMaps" scope="col" class="num">{{ $t("road.maps") }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.team.id" :class="{ mine: r.isInThisMatch(row.team.id), br: row.team.brazilian }">
        <td class="num rank">{{ row.rank }}</td>
        <td><ModalsRoadTeam :team="{ ...row.team, acronym: row.team.name }" :size="18" /></td>
        <td class="num">{{ row.wins ?? "–" }}</td>
        <td class="num">{{ row.losses ?? "–" }}</td>
        <td v-if="hasMaps" class="num muted-cell">{{ row.gameWins ?? 0 }}–{{ row.gameLosses ?? 0 }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup>
const props = defineProps({
  rows: { type: Array, required: true },
  r: { type: Object, required: true },
});
const hasMaps = computed(() => props.rows.some((row) => row.gameWins != null));
</script>

<style lang="scss" scoped>
.road-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;

  th {
    padding: 0 8px 6px;
    color: var(--a-muted);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
  }

  td {
    padding: 6px 8px;
    border-top: 1px solid var(--a-line);
  }

  .num {
    width: 1%;
    text-align: center;
    white-space: nowrap;
  }

  .rank {
    color: var(--a-muted);
    font-variant-numeric: tabular-nums;
  }

  .muted-cell {
    color: var(--a-muted);
  }

  tr.mine td {
    background: color-mix(in srgb, var(--a-blue) 10%, transparent);
    font-weight: 700;
  }

  tr.br td:first-child {
    box-shadow: inset 3px 0 0 var(--a-lead);
  }
}
</style>
