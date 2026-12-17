<template>
  <footer class="footer">
    <div class="footer-line" aria-hidden="true" />
    <div class="footer-content">
      <img class="footer-logo" src="../assets/image/Logo-Branca.png" alt="BR Jogando" />

      <div class="footer-main">
        <nav class="footer-links" :aria-label="$t('footer.linksLabel')">
          <NuxtLinkLocale :to="{ name: 'institutional-about' }">{{ $t("footer.about") }}</NuxtLinkLocale>
          <NuxtLinkLocale :to="{ name: 'institutional-contact' }">{{ $t("footer.contact") }}</NuxtLinkLocale>
          <NuxtLinkLocale :to="{ name: 'institutional-terms' }">{{ $t("footer.terms") }}</NuxtLinkLocale>
          <NuxtLinkLocale to="/jogos">{{ $t("footer.games") }}</NuxtLinkLocale>
          <NuxtLinkLocale to="/ufc">UFC</NuxtLinkLocale>
          <NuxtLinkLocale :to="{ name: 'institutional-profile' }">{{ $t("footer.profile") }}</NuxtLinkLocale>
          <NuxtLinkLocale :to="{ name: 'institutional-questions' }">{{ $t("footer.faq") }}</NuxtLinkLocale>
          <NuxtLinkLocale :to="{ name: 'institutional-privacy' }">{{ $t("footer.privacy") }}</NuxtLinkLocale>
        </nav>

        <div class="footer-social">
          <p>{{ $t("footer.socialMedia") }}</p>
          <!-- TODO: point these at the real profiles. They keep the links the footer had before. -->
          <div class="footer-social-icons">
            <NuxtLinkLocale :to="{ name: 'institutional-cronogram' }" aria-label="X (Twitter)"><FaIcon name="x-twitter" /></NuxtLinkLocale>
            <NuxtLinkLocale :to="{ name: 'institutional-about' }" aria-label="Instagram"><FaIcon name="instagram" /></NuxtLinkLocale>
            <NuxtLinkLocale :to="{ name: 'institutional-support' }" aria-label="Facebook"><FaIcon name="facebook" /></NuxtLinkLocale>
          </div>
        </div>
      </div>

      <div class="footer-bottom">
        <p>{{ $t("footer.rights", { year: new Date().getFullYear() }) }}</p>
        <!-- PandaScore's terms (6.4) ask for these exact words, "Source: PandaScore", in both languages. Keep them. -->
        <p class="footer-attribution">
          {{ $t("footer.pandascore") }} <span lang="en">Source: <a href="https://www.pandascore.co" target="_blank" rel="noopener">PandaScore</a></span>.
        </p>
        <p class="footer-attribution">
          {{ $t("footer.startgg") }} <a href="https://www.start.gg" target="_blank" rel="noopener">start.gg</a>.
        </p>
        <!-- Required by the GeoLite2 license (chat flags come from server/chat/geo.js). Keep the wording. -->
        <p class="footer-attribution">
          This product includes GeoLite2 data created by MaxMind, available from
          <a href="https://www.maxmind.com" target="_blank" rel="noopener noreferrer">https://www.maxmind.com</a>.
        </p>
      </div>
    </div>
  </footer>
</template>

<style lang="scss" scoped>
.footer {
  width: 100%;
  background-color: var(--brj-alt-blue);
  color: var(--brj-white);
  font-family: var(--brj-font);
}

.footer-line {
  height: 2px;
  background-image: var(--brj-gradient-brasil);
}

.footer-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: calc(var(--brj-content-width) + 2 * var(--brj-gutter));
  margin: 0 auto;
  padding: 48px var(--brj-gutter);
}

.footer-logo {
  width: 154px;
  height: auto;
}

.footer-main {
  display: flex;
  justify-content: space-between;
  gap: 48px;

  @media (max-width: 960px) {
    flex-direction: column;
    gap: 32px;
  }
}

/* Three columns, filled top to bottom like the design. */
.footer-links {
  display: grid;
  grid-template-rows: repeat(3, auto);
  grid-auto-flow: column;
  gap: 12px 48px;
  align-content: start;

  a {
    color: var(--brj-white);
    font-size: var(--brj-text-body);
    font-weight: var(--brj-weight-bold);
    text-decoration: none;

    &:hover,
    &:focus-visible {
      text-decoration: underline;
      text-underline-offset: 4px;
    }
  }

  @media (max-width: 960px) {
    grid-template-rows: none;
    grid-template-columns: 1fr 1fr;
    grid-auto-flow: row;
  }
}

.footer-social {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;

  p {
    margin: 0;
    font-size: var(--brj-text-body);
    font-weight: var(--brj-weight-bold);
  }

  @media (max-width: 960px) {
    align-items: flex-start;
  }
}

.footer-social-icons {
  display: flex;
  gap: 24px;

  a {
    color: var(--brj-white);
    font-size: 28px;
    line-height: 1;

    &:hover,
    &:focus-visible {
      color: var(--brj-flag-yellow);
    }
  }
}

.footer-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 24px;
  border-top: 2px solid var(--brj-white);
  text-align: center;

  p {
    margin: 0;
    font-size: var(--brj-text-body);
  }

  .footer-attribution {
    font-size: var(--brj-text-caption);
    opacity: 0.7;

    a {
      color: inherit;
    }
  }
}
</style>
