<template>
  <!-- Terms of use of the site and the phone app. The text lives here, not in i18n, for the same
       reason as the privacy policy's: vue-i18n treats "@" as syntax.
       When the text changes, update both languages and UPDATED_AT together. -->
  <v-container class="terms py-10">
    <h1>{{ $t("pages.terms") }}</h1>
    <p class="terms-updated">{{ terms.updated }}</p>

    <section v-for="section in terms.sections" :key="section.heading">
      <h2>{{ section.heading }}</h2>
      <p v-for="(paragraph, index) in section.paragraphs || []" :key="`p${index}`">{{ paragraph }}</p>
      <ul v-if="section.items">
        <li v-for="(item, index) in section.items" :key="`i${index}`">{{ item }}</li>
      </ul>
      <p v-for="(paragraph, index) in section.after || []" :key="`a${index}`">{{ paragraph }}</p>
    </section>

    <p>
      {{ terms.privacyLead }}
      <NuxtLinkLocale :to="{ name: 'institutional-privacy' }">{{ $t("pages.privacy") }}</NuxtLinkLocale>
    </p>
    <p class="terms-contact">
      {{ terms.contactLead }}
      <a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
    </p>
  </v-container>
</template>

<script setup>
const CONTACT_EMAIL = "contato@brjogando.com.br";
const UPDATED_AT = "2026-12-13";

const { locale, t } = useI18n();

useSimplePageSeo({
  title: () => t("pages.terms"),
  description: () =>
    locale.value === "en"
      ? "The rules for using the BRjogando site and phone app: content, chat, third-party links and responsibilities."
      : "As regras de uso do site e do aplicativo BRjogando: conteúdo, chat, links de terceiros e responsabilidades.",
});

const updatedLabel = computed(() =>
  new Date(`${UPDATED_AT}T12:00:00`).toLocaleDateString(locale.value, { day: "numeric", month: "long", year: "numeric" })
);

const TERMS = {
  en: () => ({
    updated: `Last updated: ${updatedLabel.value}`,
    privacyLead: "How we handle personal data:",
    contactLead: "Questions about these terms:",
    sections: [
      {
        heading: "About these terms",
        paragraphs: [
          "These terms apply to the BRjogando site (brjogando.com.br) and phone app. By using them, you agree to these terms. If you do not agree, please do not use BRjogando.",
          "If you are under 18, use BRjogando with the permission and guidance of a parent or guardian.",
        ],
      },
      {
        heading: "What BRjogando offers",
        paragraphs: [
          "BRjogando follows Brazilian teams and players in esports: live matches, schedule, results, tournament information, news headlines and links to streams. It is free and needs no account. Some features exist only on the site, such as the chat, and others only in the app, such as notifications.",
          "BRjogando is for information only. It does not offer betting, and its information should not be used as the basis for bets. Predictions on the site are free and just for fun: they involve no money or prizes.",
        ],
      },
      {
        heading: "Accuracy and availability",
        paragraphs: [
          "Match data comes from third parties. Times, scores, squads and results may be late, incomplete or wrong, and matches may be rescheduled or canceled without notice. Notifications depend on your phone, your connection and services run by Google and Apple, so they may arrive late or not at all.",
          "We work to keep everything running, but we do not guarantee uninterrupted service. We may change, suspend or end features.",
        ],
      },
      {
        heading: "Chat and what you share",
        paragraphs: ["What you write in the chat, your nickname and the posts and links you share are public, and you are responsible for them. It is not allowed to:"],
        items: [
          "break the law or other people's rights, including copyright, image and privacy;",
          "threaten, harass or offend people, or share hateful, discriminatory or sexual content;",
          "share other people's personal data;",
          "impersonate another person, team or organization;",
          "send spam, scams, harmful links or unauthorized advertising.",
        ],
        after: [
          "You keep the rights to what you write. You allow us, free of charge, to store it and show it on BRjogando while it is published. You can ask us to delete it.",
          `We may remove content and block people who break these rules. To report content, write to ${CONTACT_EMAIL} saying where it is.`,
        ],
      },
      {
        heading: "Proper use",
        paragraphs: ["It is also not allowed to:"],
        items: [
          "attack, overload or try to get unauthorized access to the site, the app or their servers;",
          "get around security measures or usage limits;",
          "copy our data in bulk by automated means without permission. Search engines may index public pages.",
        ],
      },
      {
        heading: "Other sites and services",
        paragraphs: [
          "Streams, news, posts from X and other links belong to third parties, which have their own terms and policies. We do not control their content and a link does not mean we endorse it.",
        ],
      },
      {
        heading: "Names, brands and content",
        paragraphs: [
          "BRjogando is independent and has no ties to the game developers, teams, players or tournament organizers. Names, logos and images of games, teams and tournaments belong to their owners and are used to identify them.",
          `The BRjogando name, logo and design are ours and may not be used without permission, except where the law allows. If you believe something on BRjogando violates your rights, write to ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "Responsibility",
        paragraphs: [
          "To the extent the law allows, we are not responsible for losses caused by errors in third-party data, by interruptions, by content from visitors or by other sites and services. Nothing in these terms limits rights that the law guarantees you, including under Brazil's Consumer Protection Code, or responsibility that the law does not allow us to exclude.",
        ],
      },
      {
        heading: "Changes and applicable law",
        paragraphs: [
          "We may update these terms. The current version is always on this page, with its date at the top.",
          "These terms follow the laws of Brazil. Any dispute will be settled by the courts that the law makes competent, including those where the consumer lives.",
        ],
      },
    ],
  }),

  "pt-BR": () => ({
    updated: `Última atualização: ${updatedLabel.value}`,
    privacyLead: "Como tratamos dados pessoais:",
    contactLead: "Dúvidas sobre estes termos:",
    sections: [
      {
        heading: "Sobre estes termos",
        paragraphs: [
          "Estes termos valem para o site BRjogando (brjogando.com.br) e para o aplicativo de celular. Ao usá-los, você concorda com estes termos. Se não concordar, não use o BRjogando.",
          "Se você tem menos de 18 anos, use o BRjogando com a permissão e a orientação de um responsável.",
        ],
      },
      {
        heading: "O que o BRjogando oferece",
        paragraphs: [
          "O BRjogando acompanha times e jogadores brasileiros nos esports: partidas ao vivo, agenda, resultados, informações de campeonatos, manchetes de notícias e links para transmissões. É gratuito e não exige cadastro. Alguns recursos existem só no site, como o chat, e outros só no aplicativo, como as notificações.",
          "O BRjogando é apenas informativo. Não oferece apostas, e suas informações não devem ser usadas como base para apostar. Os palpites do site são gratuitos e só por diversão: não envolvem dinheiro nem prêmios.",
        ],
      },
      {
        heading: "Precisão e disponibilidade",
        paragraphs: [
          "Os dados das partidas vêm de terceiros. Horários, placares, escalações e resultados podem atrasar, estar incompletos ou conter erros, e partidas podem ser remarcadas ou canceladas sem aviso. As notificações dependem do seu celular, da sua conexão e de serviços do Google e da Apple, por isso podem atrasar ou não chegar.",
          "Trabalhamos para manter tudo funcionando, mas não garantimos um serviço sem interrupções. Podemos mudar, suspender ou encerrar recursos.",
        ],
      },
      {
        heading: "Chat e o que você compartilha",
        paragraphs: ["O que você escreve no chat, seu apelido e os posts e links que você compartilha são públicos, e você é responsável por eles. Não é permitido:"],
        items: [
          "violar a lei ou os direitos de outras pessoas, inclusive direitos autorais, de imagem e de privacidade;",
          "ameaçar, perseguir ou ofender pessoas, nem compartilhar conteúdo de ódio, discriminatório ou sexual;",
          "compartilhar dados pessoais de outras pessoas;",
          "se passar por outra pessoa, time ou organização;",
          "enviar spam, golpes, links maliciosos ou publicidade não autorizada.",
        ],
        after: [
          "Os direitos sobre o que você escreve continuam seus. Você nos autoriza, sem custo, a guardar e mostrar esse conteúdo no BRjogando enquanto ele estiver publicado. Você pode pedir a exclusão.",
          `Podemos remover conteúdo e bloquear quem desrespeitar estas regras. Para denunciar um conteúdo, escreva para ${CONTACT_EMAIL} dizendo onde ele está.`,
        ],
      },
      {
        heading: "Uso adequado",
        paragraphs: ["Também não é permitido:"],
        items: [
          "atacar, sobrecarregar ou tentar acessar sem autorização o site, o aplicativo ou seus servidores;",
          "burlar medidas de segurança ou limites de uso;",
          "copiar nossos dados em massa por meios automatizados sem autorização. Buscadores podem indexar as páginas públicas.",
        ],
      },
      {
        heading: "Outros sites e serviços",
        paragraphs: [
          "Transmissões, notícias, posts do X e outros links pertencem a terceiros, que têm termos e políticas próprios. Não controlamos o conteúdo deles, e um link não significa que o endossamos.",
        ],
      },
      {
        heading: "Nomes, marcas e conteúdo",
        paragraphs: [
          "O BRjogando é independente e não tem vínculo com as desenvolvedoras dos jogos, os times, os jogadores ou os organizadores dos campeonatos. Nomes, logos e imagens de jogos, times e campeonatos pertencem aos seus donos e são usados para identificá-los.",
          `O nome, o logo e o design do BRjogando são nossos e não podem ser usados sem autorização, salvo quando a lei permitir. Se você acredita que algo no BRjogando viola seus direitos, escreva para ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "Responsabilidade",
        paragraphs: [
          "Na medida permitida pela lei, não nos responsabilizamos por prejuízos causados por erros em dados de terceiros, por interrupções, por conteúdo de visitantes ou por outros sites e serviços. Nada nestes termos limita direitos que a lei garante a você, inclusive os do Código de Defesa do Consumidor, nem responsabilidades que a lei não permite excluir.",
        ],
      },
      {
        heading: "Mudanças e lei aplicável",
        paragraphs: [
          "Podemos atualizar estes termos. A versão atual está sempre nesta página, com a data no topo.",
          "Estes termos seguem as leis do Brasil. Qualquer disputa será resolvida pela Justiça competente conforme a lei, inclusive a do domicílio do consumidor.",
        ],
      },
    ],
  }),
};

const terms = computed(() => (TERMS[locale.value] || TERMS.en)());
</script>

<style lang="scss" scoped>
.terms {
  max-width: 800px;
  font-family: var(--brj-font);
  line-height: 1.6;

  h1 {
    margin-bottom: 4px;
    color: var(--brj-flag-blue);
  }

  h2 {
    margin: 32px 0 8px;
    color: var(--brj-alt-blue);
    font-size: var(--brj-text-subtitle);
  }

  p,
  li {
    margin: 0 0 10px;
  }

  ul {
    padding-left: 20px;
  }

  a {
    color: var(--brj-flag-blue);
  }
}

.terms .terms-updated {
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.terms-contact {
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] .terms {
  h2,
  a {
    color: #90caf9;
  }
}
</style>
