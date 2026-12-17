<!-- FAQ: /institutional/questions. Every answer is in the HTML and open (search engines and AI assistants read only
     that), and stands on its own when quoted alone. The same text is the FAQPage JSON-LD, so the two can't differ.
     The text lives here, not in i18n, like the terms'. Say only what the site does today: when a feature changes,
     change its answer. The phone app isn't mentioned until it's public. -->
<template>
  <v-container class="faq py-10">
    <h1>{{ faq.heading }}</h1>
    <p class="lede">{{ faq.lede }}</p>

    <section v-for="item in faq.items" :id="item.id" :key="item.id">
      <h2>{{ item.q }}</h2>
      <p v-for="(paragraph, index) in item.a" :key="index">{{ paragraph }}</p>
      <p v-if="item.to" class="more">
        <NuxtLinkLocale :to="item.to">{{ item.link }}</NuxtLinkLocale>
      </p>
    </section>
  </v-container>
</template>

<script setup>
const FAQ = {
  "pt-BR": {
    title: "Perguntas frequentes: onde assistir e quando jogam os brasileiros",
    description: "Onde assistir aos times brasileiros de CS2, LoL, Valorant e outros esports, como saber quando a FURIA joga, onde ver a WSL de surfe e como funciona o BRjogando.",
    heading: "Perguntas frequentes",
    lede: "Onde assistir, quando os brasileiros jogam e como funciona o BRjogando.",
    items: [
      {
        id: "o-que-e",
        q: "O que é o BRjogando?",
        a: ["O BRjogando é um site gratuito e independente que acompanha times e jogadores brasileiros nos esports: partidas ao vivo, agenda, resultados, links para transmissões e notícias. Também acompanha os brasileiros no UFC e no Championship Tour de surfe da WSL. Não precisa de cadastro."],
      },
      {
        id: "onde-assistir",
        q: "Onde assistir aos times brasileiros de esports ao vivo?",
        a: ["A página de cada partida no BRjogando traz os links das transmissões conhecidas, em plataformas como Twitch, YouTube e Kick. Quando existe transmissão em português, ela aparece em destaque para quem usa o site em português."],
        to: "/",
        link: "Ver as partidas ao vivo",
      },
      {
        id: "quando-joga",
        q: "Quando joga a FURIA, a LOUD, o MIBR ou outro time brasileiro?",
        a: ["Na seção Times do BRjogando, procure o time e abra a página dele no jogo que você acompanha: ela mostra as próximas partidas marcadas, o elenco e os últimos resultados. Uma organização tem uma página para cada jogo, porque os times são diferentes."],
        to: "/times",
        link: "Procurar um time",
      },
      {
        id: "hoje",
        q: "Como saber quais brasileiros jogam hoje?",
        a: ["A página inicial do BRjogando mostra o que está ao vivo e as partidas das próximas 72 horas, com um filtro para ver só as de brasileiros. Para ver mais adiante, abra a página do jogo ou do time."],
        to: "/",
        link: "Ver a agenda",
      },
      {
        id: "fuso-horario",
        q: "Em qual fuso horário estão os horários das partidas?",
        a: ["O BRjogando mostra os horários no fuso do seu aparelho. Enquanto a página carrega, e para buscadores, vale o horário de Brasília. Os horários podem mudar: em um campeonato, uma partida costuma começar depois que a anterior termina."],
      },
      {
        id: "quais-jogos",
        q: "Quais jogos o BRjogando acompanha?",
        a: ["O BRjogando tem páginas para League of Legends, Counter-Strike 2, Valorant, Rocket League, Dota 2, Rainbow Six, Overwatch 2, Street Fighter 6 e Tekken 8, e também mostra partidas de outros esports. Nos jogos de luta, entram os campeonatos maiores."],
        to: "/jogos",
        link: "Ver todos os jogos",
      },
      {
        id: "time-brasileiro",
        q: "O que o BRjogando considera um time brasileiro?",
        a: ["Um time com pelo menos um jogador brasileiro ou com sede no Brasil. Por isso, times internacionais com um brasileiro também aparecem. No Counter-Strike, vale o elenco publicado pela Valve quando o time está na lista dela."],
      },
      {
        id: "surfe",
        q: "Onde assistir à WSL de surfe no Brasil?",
        a: [
          "No Brasil, o Championship Tour da WSL passa no sportv e no Globoplay, com assinatura. Algumas etapas também passam de graça na ge tv, no YouTube.",
          "A própria WSL transmite de graça no YouTube, geralmente com opção em português, mas em 2026 as fases finais de algumas etapas foram bloqueadas no Brasil. A página de cada etapa no BRjogando mostra onde assistir.",
        ],
      },
      {
        id: "ufc",
        q: "Onde assistir ao UFC no Brasil? Tem pay-per-view?",
        a: ["No Brasil, o UFC passa no Paramount+ desde janeiro de 2026, com assinatura e sem pay-per-view. O BRjogando lista os próximos eventos com brasileiros, com o card, o horário e o local de cada um."],
        to: "/ufc",
        link: "Ver os eventos do UFC",
      },
      {
        id: "salvar",
        q: "Como seguir um time ou salvar uma partida?",
        a: ["Use o botão de seguir do time ou o marcador da partida. Seguir um time salva todas as partidas dele, e o filtro Salvos mostra só o que você salvou. No site, isso fica apenas no seu navegador, então não aparece em outro aparelho."],
      },
      {
        id: "palpites",
        q: "Os palpites valem dinheiro ou prêmios?",
        a: ["Não. Os palpites do BRjogando são gratuitos e só por diversão, sem dinheiro, prêmios ou apostas. Você escolhe quem vence até o horário marcado para o início da partida e depois vê se acertou."],
        to: "/palpites",
        link: "Dar um palpite",
      },
      {
        id: "fontes",
        q: "De onde vêm os dados das partidas?",
        a: [
          "Partidas, placares, times e campeonatos de esports: Source: PandaScore. Jogos de luta: start.gg. Elencos e ranking de Counter-Strike: Valve. Detalhes jogo a jogo: OpenDota e Valve no Dota 2, Leaguepedia e LoL Esports no League of Legends. Surfe: World Surf League. UFC: Wikipédia (CC BY-SA 4.0) e UFCalendar.",
          "Como os dados vêm de terceiros, podem atrasar ou conter erros. O BRjogando não tem vínculo com times, ligas ou desenvolvedoras.",
        ],
        to: "/institutional/terms",
        link: "Ler os termos de uso",
      },
    ],
  },
  en: {
    title: "FAQ: where to watch and when Brazilians play",
    description: "Where to watch Brazilian teams in CS2, LoL, Valorant and other esports, how to know when FURIA plays, where to watch WSL surfing and how BRjogando works.",
    heading: "Frequently asked questions",
    lede: "Where to watch, when Brazilians play and how BRjogando works.",
    items: [
      {
        id: "o-que-e",
        q: "What is BRjogando?",
        a: ["BRjogando is a free, independent site that follows Brazilian teams and players in esports: live matches, schedules, results, links to streams and news. It also follows the Brazilians in the UFC and in surfing's WSL Championship Tour. No account is needed."],
      },
      {
        id: "onde-assistir",
        q: "Where can I watch Brazilian esports teams live?",
        a: ["Each match's page on BRjogando links to its known streams, on platforms such as Twitch, YouTube and Kick. For English-speaking visitors, the official stream is highlighted when there is one."],
        to: "/",
        link: "See the live matches",
      },
      {
        id: "quando-joga",
        q: "When does FURIA, LOUD, MIBR or another Brazilian team play?",
        a: ["In BRjogando's Teams section, find the team and open its page for the game you follow: it shows the scheduled matches, the squad and the latest results. An organisation has one page per game, because the teams are different."],
        to: "/times",
        link: "Find a team",
      },
      {
        id: "hoje",
        q: "How do I know which Brazilians play today?",
        a: ["BRjogando's home page shows what is live and the matches of the next 72 hours, with a filter for Brazilians only. To look further ahead, open the game's or the team's page."],
        to: "/",
        link: "See the schedule",
      },
      {
        id: "fuso-horario",
        q: "Which time zone are match times in?",
        a: ["BRjogando shows times in your device's time zone. While a page loads, and for search engines, they are in Brasília time (UTC-3). Times can change: in a tournament, a match often starts once the one before it ends."],
      },
      {
        id: "quais-jogos",
        q: "Which games does BRjogando follow?",
        a: ["BRjogando has pages for League of Legends, Counter-Strike 2, Valorant, Rocket League, Dota 2, Rainbow Six, Overwatch 2, Street Fighter 6 and Tekken 8, and shows matches of other esports too. In fighting games, it covers the bigger tournaments."],
        to: "/jogos",
        link: "See every game",
      },
      {
        id: "time-brasileiro",
        q: "What does BRjogando count as a Brazilian team?",
        a: ["A team with at least one Brazilian player, or based in Brazil. So international teams with one Brazilian are included. In Counter-Strike, the squad Valve publishes is used when the team is on its list."],
      },
      {
        id: "surfe",
        q: "Where can I watch WSL surfing in Brazil?",
        a: [
          "In Brazil, the WSL Championship Tour is on sportv and Globoplay, with a subscription. Some events are also free on ge tv, on YouTube, in Portuguese.",
          "The WSL itself streams free on YouTube, but in 2026 the last rounds of some events were blocked in Brazil. Each event's page on BRjogando shows where to watch.",
        ],
      },
      {
        id: "ufc",
        q: "Where can I watch the UFC in Brazil? Is it pay-per-view?",
        a: ["In Brazil, the UFC has been on Paramount+ since January 2026, with a subscription and no pay-per-view. BRjogando lists the next events with Brazilians, each with its card, time and venue."],
        to: "/ufc",
        link: "See the UFC events",
      },
      {
        id: "salvar",
        q: "How do I follow a team or save a match?",
        a: ["Use the team's follow button or the match's bookmark. Following a team bookmarks all its matches, and the bookmarks filter shows only what you saved. On the site this stays in your browser alone, so it won't show on another device."],
      },
      {
        id: "palpites",
        q: "Are predictions for money or prizes?",
        a: ["No. Predictions on BRjogando are free and just for fun, with no money, prizes or betting. You pick who wins until the match's scheduled start, then see whether you were right."],
        to: "/palpites",
        link: "Make a prediction",
      },
      {
        id: "fontes",
        q: "Where does the match data come from?",
        a: [
          "Esports matches, scores, teams and tournaments: Source: PandaScore. Fighting games: start.gg. Counter-Strike squads and ranking: Valve. Game by game: OpenDota and Valve for Dota 2, Leaguepedia and LoL Esports for League of Legends. Surfing: World Surf League. UFC: Wikipedia (CC BY-SA 4.0) and UFCalendar.",
          "As the data comes from third parties, it can be late or wrong. BRjogando has no ties to the teams, leagues or game developers.",
        ],
        to: "/institutional/terms",
        link: "Read the terms of use",
      },
    ],
  },
};

const { locale } = useI18n();
const faq = computed(() => FAQ[locale.value] || FAQ.en);

useSimplePageSeo({ title: () => faq.value.title, description: () => faq.value.description });
useHead({
  script: computed(() => [
    {
      key: "ld-faq",
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: locale.value,
        mainEntity: faq.value.items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.join(" ") } })),
      }).replaceAll("<", "\\u003c"),
    },
  ]),
});
</script>

<style lang="scss" scoped>
.faq {
  max-width: 800px;
  font-family: var(--brj-font);
  line-height: 1.6;

  h1 {
    margin-bottom: 4px;
    color: var(--brj-flag-blue);
    line-height: 1.2;
  }

  h2 {
    margin: 32px 0 8px;
    color: var(--brj-alt-blue);
    font-size: var(--brj-text-subtitle);
    line-height: 1.35;
  }

  p {
    margin: 0 0 10px;
  }

  section {
    scroll-margin-top: 80px;
  }

  a {
    color: var(--brj-flag-blue);
  }
}

.faq .lede {
  color: var(--brj-smoke);
}

[data-theme="dark"] .faq {
  h1,
  h2,
  a {
    color: #90caf9;
  }

  .lede {
    color: #b0b0b0;
  }
}
</style>
