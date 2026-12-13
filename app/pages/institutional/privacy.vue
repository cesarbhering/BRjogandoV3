<template>
  <!-- Privacy policy (LGPD, Lei 13.709/2018). The text lives here, not in i18n, because vue-i18n
       treats "@" and "{" as syntax and the policy has an email address in many places.
       When what the site collects changes, update POLICY and UPDATED_AT together. -->
  <v-container class="privacy py-10">
    <h1>{{ $t("pages.privacy") }}</h1>
    <p class="privacy-updated">{{ policy.updated }}</p>

    <section v-for="section in policy.sections" :key="section.heading" class="privacy-section">
      <h2>{{ section.heading }}</h2>
      <p v-for="(paragraph, index) in section.paragraphs || []" :key="`p${index}`">{{ paragraph }}</p>
      <ul v-if="section.items">
        <li v-for="(item, index) in section.items" :key="`i${index}`">
          <strong v-if="item.label">{{ item.label }}: </strong>{{ item.text }}
        </li>
      </ul>
      <p v-for="(paragraph, index) in section.after || []" :key="`a${index}`">{{ paragraph }}</p>
    </section>

    <p class="privacy-contact">
      {{ policy.contactLead }}
      <a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
    </p>
  </v-container>
</template>

<script setup>
const CONTACT_EMAIL = "contato@brjogando.com.br";
const UPDATED_AT = "2026-12-13";
// Matches the cleanup in server/plugins/retention.js.
const RETENTION_MONTHS = 12;
// Matches DEVICE_MONTHS in server/push/store.js.
const DEVICE_MONTHS = 6;
// Matches PREDICTION_MONTHS in server/predictions/store.js.
const PREDICTION_MONTHS = 12;

const { locale, t } = useI18n();

useSimplePageSeo({
  title: () => t("pages.privacy"),
  description: () =>
    locale.value === "en"
      ? "What BRjogando collects, why, how long it is kept and how to exercise your rights under the LGPD."
      : "O que o BRjogando coleta, por quê, por quanto tempo guarda e como exercer seus direitos pela LGPD.",
});

const updatedLabel = computed(() =>
  new Date(`${UPDATED_AT}T12:00:00`).toLocaleDateString(locale.value, { day: "numeric", month: "long", year: "numeric" })
);

const POLICY = {
  en: () => ({
    updated: `Last updated: ${updatedLabel.value}`,
    contactLead: "Questions or requests about your data:",
    sections: [
      {
        heading: "Who we are",
        paragraphs: [
          "BRjogando (brjogando.com.br) follows Brazilian teams and players in esports. BRjogando is the controller of the personal data described here, as defined by Brazil's General Data Protection Law (LGPD, Law 13,709/2018).",
          `For anything about your data, write to ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "What we collect and why",
        paragraphs: ["You can browse the site without an account. We only collect data in these cases:"],
        items: [
          {
            label: "Chat",
            text: "To chat you pick a nickname. We store the nickname, the messages you send and a random session key, which your browser keeps so you get the same nickname on your next visit. Nicknames and messages are public to everyone on the site.",
          },
          {
            label: "Country flag",
            text: "When you pick a nickname we look up your country from your IP address, using a database stored on our own server (GeoLite2, by MaxMind). Only the country is saved and shown next to your nickname; the IP address is not sent anywhere for this.",
          },
          {
            label: "Posts from X you share",
            text: "When you add a post from X (Twitter) to a match, we store its link and the public content X provides for it (author, text and date). If you have a chat nickname, it is linked to the post.",
          },
          {
            label: "Security records",
            text: "For every chat message and every post from X you add, we record your IP address, your browser's identification (User-Agent) and the browser, operating system and type of device it indicates. We use these records only to prevent spam and abuse, to identify people who break the rules, and to answer requests from the authorities.",
          },
          {
            label: "Preferences",
            text: "Your language choice is kept in a cookie (brjogando-locale); your light/dark mode choice, the matches you bookmark, the teams or players you follow (their matches are bookmarked automatically) and the automatic bookmarks you remove are kept in your browser's storage. They stay on your device and only serve to show the site the way you chose. They are never sent to us, except by the phone app when you turn on notifications (below). Matches that have ended are removed from these lists automatically; teams and players stay until you stop following them.",
          },
          {
            label: "Notifications (phone app)",
            text: "Only if you turn them on in the BRjogando app: we store the address your phone gets from Firebase, Google's notification service, whether it is an Android or an iPhone, the app's language, which notifications you chose, and the matches, teams and players you saved or follow. We use this only to send those notifications. It is not linked to your name, your chat nickname or your IP address. Turning notifications off in the app deletes it.",
          },
          {
            label: "Predictions",
            text: "When you predict who wins a match, we store the match, the side you picked, the date and a random key that your browser creates and keeps, so you can see your predictions again. On our server the key is stored only as a one-way hash. It is not linked to your name or your IP address. Other visitors see how many people picked each side. If you write in the chat of a match you predicted, the side you picked is saved with the message and shown to everyone beside your nickname; the key is not.",
          },
          {
            label: "Analytics",
            text: "We use Google Analytics on the site (not in the phone app) to count visits and see which pages are used. Google places cookies on your browser and receives data such as the pages you visit, approximate location, device and browser. Google acts on our behalf, under its own privacy policy (policies.google.com/privacy).",
          },
        ],
      },
      {
        heading: "Legal bases",
        items: [
          { label: "Chat, nickname, country flag, posts from X and predictions", text: "carrying out what you asked for by using these features, and our legitimate interest in running the site (LGPD, article 7, V and IX)." },
          { label: "Security records", text: "our legitimate interest in keeping the site safe, and the legal duty to keep access records set by the Marco Civil da Internet (Law 12,965/2014, article 15) (LGPD, article 7, II and IX)." },
          { label: "Notifications", text: "your consent, given when you turn them on and withdrawn when you turn them off (LGPD, article 7, I)." },
          { label: "Analytics", text: "our legitimate interest in understanding how the site is used (LGPD, article 7, IX)." },
          { label: "Delivery and protection (Cloudflare)", text: "our legitimate interest in delivering the site and keeping it safe (LGPD, article 7, IX)." },
        ],
      },
      {
        heading: "How long we keep it",
        items: [
          { label: "Security records", text: `${RETENTION_MONTHS} months after the message or post, then deleted automatically. They may be kept longer only when an authority or a court orders it.` },
          { label: "Nicknames, messages and posts from X", text: "while the site is running, or until you ask us to delete them." },
          { label: "Preferences", text: "on your device, until you clear them; the language cookie expires after one year." },
          { label: "Notifications", text: `until you turn them off or uninstall the app, or ${DEVICE_MONTHS} months after you last open it.` },
          { label: "Predictions", text: `${PREDICTION_MONTHS} months, or until you delete them on the predictions page, which also removes them from beside your chat messages.` },
          { label: "Analytics", text: "according to the retention set in Google Analytics." },
        ],
      },
      {
        heading: "Who we share it with",
        paragraphs: [
          "We do not sell your data. Your nickname, messages and the posts you share are public on the site. Besides that, data reaches these parties only:",
        ],
        items: [
          { label: "Google", text: "through Google Analytics and, if you turn on the app's notifications, through Firebase, which delivers them (to iPhones, through Apple) and so receives their text and your phone's address. This may involve sending data to servers outside Brazil, under the safeguards in Google's terms." },
          { label: "Cloudflare", text: "every visit passes through Cloudflare, which delivers the site, protects it against attacks and abusive bots, and connects visitors to our server. On our behalf, it processes your IP address, browser details and the pages you request, and may set security cookies (such as __cf_bm) to tell people from bots. This may involve servers outside Brazil, under the safeguards in Cloudflare's terms." },
          { label: "Sites whose content we show", text: "news images, team logos, pictures from games and similar content are loaded straight from the sites that publish them (for example news outlets, PandaScore, start.gg, Valve, Riot Games and X). Your browser connects to those servers, which can see your IP address. Links to other sites (news, streams, Liquipedia, X) take you to pages with their own privacy policies." },
          { label: "Authorities", text: "when the law or a court order requires it." },
        ],
      },
      {
        heading: "Your rights",
        paragraphs: ["Under the LGPD (article 18) you can ask us to:"],
        items: [
          { text: "confirm whether we hold data about you, and give you access to it;" },
          { text: "correct data that is incomplete, inaccurate or out of date;" },
          { text: "anonymize, block or delete data that is unnecessary, excessive or handled against the law;" },
          { text: "delete data, including your nickname and messages, unless the law requires us to keep it;" },
          { text: "tell you who we share data with;" },
          { text: "move your data to another service, where applicable;" },
          { text: "review how your data is handled when you disagree with a decision based on it." },
        ],
        after: [
          `Write to ${CONTACT_EMAIL} saying which nickname or posts the request is about. We may ask for information to confirm the request is yours, and we will answer within 15 days. You can also complain to the National Data Protection Authority (ANPD) at gov.br/anpd.`,
        ],
      },
      {
        heading: "Security",
        paragraphs: [
          "Connections to the site are encrypted, the chat session key is stored on our server only as a one-way hash, and security records are only visible to the site's administration.",
        ],
      },
      {
        heading: "Children",
        paragraphs: [
          "The site is not directed at children under 12. If you believe a child has shared personal data in the chat, write to us and we will remove it.",
        ],
      },
      {
        heading: "Changes to this policy",
        paragraphs: [
          "When we change what we collect or how we use it, we update this page and the date at the top.",
        ],
      },
    ],
  }),

  "pt-BR": () => ({
    updated: `Última atualização: ${updatedLabel.value}`,
    contactLead: "Dúvidas ou pedidos sobre seus dados:",
    sections: [
      {
        heading: "Quem somos",
        paragraphs: [
          "O BRjogando (brjogando.com.br) acompanha times e jogadores brasileiros nos esports. O BRjogando é o controlador dos dados pessoais descritos aqui, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).",
          `Para qualquer assunto sobre seus dados, escreva para ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "O que coletamos e por quê",
        paragraphs: ["Você pode navegar pelo site sem conta. Só coletamos dados nestes casos:"],
        items: [
          {
            label: "Chat",
            text: "Para conversar, você escolhe um apelido. Guardamos o apelido, as mensagens que você envia e uma chave de sessão aleatória, que fica no seu navegador para que você tenha o mesmo apelido na próxima visita. Apelidos e mensagens são públicos para todos no site.",
          },
          {
            label: "Bandeira do país",
            text: "Quando você escolhe um apelido, identificamos seu país pelo seu endereço IP, usando uma base de dados guardada no nosso próprio servidor (GeoLite2, da MaxMind). Só o país é salvo e mostrado ao lado do seu apelido; o IP não é enviado a ninguém para isso.",
          },
          {
            label: "Posts do X que você compartilha",
            text: "Quando você adiciona um post do X (Twitter) a uma partida, guardamos o link e o conteúdo público que o X fornece (autor, texto e data). Se você tiver um apelido no chat, ele fica ligado ao post.",
          },
          {
            label: "Registros de segurança",
            text: "Para cada mensagem no chat e cada post do X que você adiciona, registramos seu endereço IP, a identificação do seu navegador (User-Agent) e o navegador, o sistema operacional e o tipo de aparelho que ela indica. Usamos esses registros apenas para evitar spam e abusos, identificar quem desrespeita as regras e atender pedidos de autoridades.",
          },
          {
            label: "Preferências",
            text: "Sua escolha de idioma fica em um cookie (brjogando-locale); a de modo claro/escuro, as partidas que você salva, os times ou jogadores que você segue (as partidas deles são salvas automaticamente) e as partidas automáticas que você remove ficam no armazenamento do seu navegador. Elas ficam no seu aparelho e só servem para mostrar o site do jeito que você escolheu. Nunca são enviadas para nós, exceto pelo aplicativo de celular quando você ativa as notificações (abaixo). Partidas que já terminaram saem dessas listas automaticamente; times e jogadores ficam até você deixar de segui-los.",
          },
          {
            label: "Notificações (aplicativo de celular)",
            text: "Só se você ativá-las no aplicativo BRjogando: guardamos o endereço que seu celular recebe do Firebase, o serviço de notificações do Google, se ele é Android ou iPhone, o idioma do aplicativo, quais notificações você escolheu e as partidas, os times e os jogadores que você salvou ou segue. Usamos isso apenas para enviar essas notificações. Nada disso é ligado ao seu nome, ao seu apelido no chat ou ao seu endereço IP. Desativar as notificações no aplicativo apaga esses dados.",
          },
          {
            label: "Palpites",
            text: "Quando você dá um palpite sobre quem vence uma partida, guardamos a partida, o lado escolhido, a data e uma chave aleatória que seu navegador cria e guarda, para que você possa ver seus palpites de novo. No nosso servidor, a chave fica apenas como hash irreversível. Nada disso é ligado ao seu nome ou ao seu endereço IP. Os outros visitantes veem quantas pessoas escolheram cada lado. Se você escrever no chat de uma partida em que deu palpite, o lado escolhido é guardado com a mensagem e aparece para todos ao lado do seu apelido; a chave, não.",
          },
          {
            label: "Estatísticas",
            text: "Usamos o Google Analytics no site (não no aplicativo de celular) para contar visitas e ver quais páginas são usadas. O Google coloca cookies no seu navegador e recebe dados como as páginas visitadas, localização aproximada, aparelho e navegador. O Google atua em nosso nome, segundo a própria política de privacidade (policies.google.com/privacy).",
          },
        ],
      },
      {
        heading: "Bases legais",
        items: [
          { label: "Chat, apelido, bandeira, posts do X e palpites", text: "execução do que você pediu ao usar esses recursos e nosso legítimo interesse em manter o site funcionando (LGPD, art. 7º, V e IX)." },
          { label: "Registros de segurança", text: "nosso legítimo interesse em manter o site seguro e a obrigação legal de guardar registros de acesso prevista no Marco Civil da Internet (Lei 12.965/2014, art. 15) (LGPD, art. 7º, II e IX)." },
          { label: "Notificações", text: "seu consentimento, dado quando você as ativa e retirado quando as desativa (LGPD, art. 7º, I)." },
          { label: "Estatísticas", text: "nosso legítimo interesse em entender como o site é usado (LGPD, art. 7º, IX)." },
          { label: "Entrega e proteção (Cloudflare)", text: "nosso legítimo interesse em entregar o site e mantê-lo seguro (LGPD, art. 7º, IX)." },
        ],
      },
      {
        heading: "Por quanto tempo guardamos",
        items: [
          { label: "Registros de segurança", text: `${RETENTION_MONTHS} meses após a mensagem ou o post; depois são apagados automaticamente. Só podem ser guardados por mais tempo quando uma autoridade ou a Justiça determinar.` },
          { label: "Apelidos, mensagens e posts do X", text: "enquanto o site estiver no ar, ou até você pedir a exclusão." },
          { label: "Preferências", text: "no seu aparelho, até você apagá-las; o cookie de idioma expira em um ano." },
          { label: "Notificações", text: `até você desativá-las ou desinstalar o aplicativo, ou ${DEVICE_MONTHS} meses depois da última vez que você o abrir.` },
          { label: "Palpites", text: `${PREDICTION_MONTHS} meses, ou até você apagá-los na página de palpites, o que também os tira do lado das suas mensagens no chat.` },
          { label: "Estatísticas", text: "conforme o prazo de retenção configurado no Google Analytics." },
        ],
      },
      {
        heading: "Com quem compartilhamos",
        paragraphs: [
          "Não vendemos seus dados. Seu apelido, suas mensagens e os posts que você compartilha são públicos no site. Fora isso, os dados chegam apenas a:",
        ],
        items: [
          { label: "Google", text: "pelo Google Analytics e, se você ativar as notificações do aplicativo, pelo Firebase, que as entrega (aos iPhones, por meio da Apple) e por isso recebe o texto delas e o endereço do seu celular. Isso pode envolver o envio de dados para servidores fora do Brasil, com as garantias previstas nos termos do Google." },
          { label: "Cloudflare", text: "toda visita passa pela Cloudflare, que entrega o site, o protege contra ataques e robôs abusivos e conecta os visitantes ao nosso servidor. Em nosso nome, ela trata seu endereço IP, dados do navegador e as páginas que você acessa, e pode gravar cookies de segurança (como o __cf_bm) para distinguir pessoas de robôs. Isso pode envolver servidores fora do Brasil, com as garantias previstas nos termos da Cloudflare." },
          { label: "Sites cujo conteúdo mostramos", text: "imagens de notícias, logos de times, imagens dos jogos e conteúdos parecidos são carregados direto dos sites que os publicam (por exemplo portais de notícias, PandaScore, start.gg, Valve, Riot Games e X). Seu navegador se conecta a esses servidores, que podem ver seu endereço IP. Links para outros sites (notícias, transmissões, Liquipedia, X) levam a páginas com políticas de privacidade próprias." },
          { label: "Autoridades", text: "quando a lei ou uma ordem judicial exigir." },
        ],
      },
      {
        heading: "Seus direitos",
        paragraphs: ["Pela LGPD (art. 18), você pode nos pedir para:"],
        items: [
          { text: "confirmar se temos dados seus e dar acesso a eles;" },
          { text: "corrigir dados incompletos, inexatos ou desatualizados;" },
          { text: "anonimizar, bloquear ou apagar dados desnecessários, excessivos ou tratados em desacordo com a lei;" },
          { text: "apagar dados, inclusive seu apelido e suas mensagens, salvo quando a lei exigir que sejam guardados;" },
          { text: "informar com quem compartilhamos seus dados;" },
          { text: "transferir seus dados para outro serviço, quando aplicável;" },
          { text: "revisar o tratamento dos seus dados quando você discordar de uma decisão baseada neles." },
        ],
        after: [
          `Escreva para ${CONTACT_EMAIL} dizendo a qual apelido ou a quais posts o pedido se refere. Podemos pedir informações para confirmar que o pedido é seu e responderemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD) em gov.br/anpd.`,
        ],
      },
      {
        heading: "Segurança",
        paragraphs: [
          "As conexões com o site são criptografadas, a chave de sessão do chat fica no nosso servidor apenas como hash irreversível e os registros de segurança só são visíveis para a administração do site.",
        ],
      },
      {
        heading: "Crianças",
        paragraphs: [
          "O site não é voltado a crianças menores de 12 anos. Se você acredita que uma criança compartilhou dados pessoais no chat, escreva para nós e vamos removê-los.",
        ],
      },
      {
        heading: "Mudanças nesta política",
        paragraphs: [
          "Quando mudarmos o que coletamos ou como usamos, atualizamos esta página e a data no topo.",
        ],
      },
    ],
  }),
};

const policy = computed(() => (POLICY[locale.value] || POLICY.en)());
</script>

<style lang="scss" scoped>
.privacy {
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

.privacy-updated {
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.privacy-contact {
  margin-top: 32px;
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] .privacy {
  h2 {
    color: #90caf9;
  }

  a {
    color: #90caf9;
  }
}
</style>
