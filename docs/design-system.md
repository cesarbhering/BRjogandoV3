# BR Jogando design system

The reference for how BR Jogando looks. It is transcribed from the designer's Figma file
(`design/BRJogando.fig`, kept out of git, page **"Desing System"**, plus the **"Protótipo"** page for page-level
layout) and translated from Portuguese.

When this document and the Figma file disagree, the **named Figma styles** win (the values in
the "Internal Only Canvas" styles), not the caption text next to a swatch or specimen. Known
mistakes in the Figma captions are listed in [Inconsistencies in the Figma file](#inconsistencies-in-the-figma-file).

Contents:

1. [Principles](#principles)
2. [Color](#color)
3. [Gradients](#gradients)
4. [Shadows](#shadows)
5. [Typography](#typography)
6. [Layout grid and breakpoints](#layout-grid-and-breakpoints)
7. [Spacing and corner radius](#spacing-and-corner-radius)
8. [Iconography](#iconography)
9. [Logos](#logos)
10. [Components](#components)
11. [Page patterns](#page-patterns)
12. [Not covered by the design](#not-covered-by-the-design)
13. [Inconsistencies in the Figma file](#inconsistencies-in-the-figma-file)
14. [CSS tokens](#css-tokens)

---

## Principles

- **The Brazilian flag is the palette.** Green, yellow and blue carry the brand; everything else is
  neutral. The yellow-to-green gradient line is the signature detail under the header and above
  the footer.
- **One typeface.** Poppins for everything in the product. Montserrat, Nunito and DM Sans appear in
  the Figma file only as documentation labels; they are not part of the product.
- **Two breakpoints.** Every text style and grid has a desktop and a mobile version.
- **Font Awesome for UI icons.** Brand marks (game logos, social networks, flags) are images.

---

## Color

### Semantic colors ("Cores semânticas")

| Token | Figma style | Hex | RGB | Use |
|---|---|---|---|---|
| `flag-green` | Flag/Green | `#009C3B` | 0, 156, 59 | Brand green, gradient end, green button |
| `flag-yellow` | Flag/Yellow | `#FFDF00` | 255, 223, 0 | Brand yellow, gradient start, match stage band ("Grande final") |
| `flag-blue` | Flag/Blue | `#002776` | 0, 39, 118 | Page titles (Hero), hover of the blue button, active tab |
| `alt-green` | Alt/Green | `#04FF63` | 4, 255, 99 | Highlight green (e.g. "3 jogos próximos" on game cards), green button hover |
| `alt-yellow` | Alt/Yellow | `#FFB800` | 255, 184, 0 | Yellow button |
| `alt-blue` | Alt/Blue | `#040C2D` | 4, 12, 45 | Header and footer background, default button, body titles (H2), chips |

### Neutral colors ("Cores neutras")

| Token | Figma style | Hex | RGB | Use |
|---|---|---|---|---|
| `white` | Neutral/White | `#FFFFFF` | 255, 255, 255 | Cards, modal, text on dark backgrounds |
| `fake-white` | Neutral/Fake White | `#FEF9F5` | 254, 249, 245 | Soft surface (unselected option boxes) |
| `cold-gray` | Neutral/Cold Gray | `#E6E6E6` | 230, 230, 230 | **Page background**, dividers, tab separators |
| `fog` | Neutral/Fog | `#B3B3B3` | 179, 179, 179 | Secondary text on cards (league, date), input border, the "x" between teams, close icon |
| `smoke` | Neutral/Smoke | `#666666` | 102, 102, 102 | Muted text, outlines of option boxes |
| `fake-black` | Neutral/Fake Black | `#414042` | 65, 64, 66 | Body text on light backgrounds |
| `black-piano` | Neutral/Black Piano | `#000000` | 0, 0, 0 | Strong text (team names in the match modal) |

### Support colors ("Cores de suporte")

| Token | Figma style | Hex | Use |
|---|---|---|---|
| `error` | Other/Red Error | `#FF0000` | Errors, the "Ao vivo" (live) indicator |

> Accessibility: `fog` (#B3B3B3) on white is 2.1:1 and white on `flag-yellow` is 1.4:1. Both fail
> WCAG AA for text. The design uses them for secondary text and for the stage band; keep the text
> large and bold there, or darken it (see [Inconsistencies](#inconsistencies-in-the-figma-file)).

---

## Gradients

| Token | Figma style | Definition | Use |
|---|---|---|---|
| `gradient-brasil` | Degradê/Brasil | `linear-gradient(to right, #FFDF00, #009C3B)` | The 2px line under the header and above the footer |
| `gradient-azul` | Degradê/Azul | `radial-gradient(circle, #002776 0%, #040C2D 100%)` | Hero banners, behind banner images |
| `card-overlay` | (game card) | `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.9) 46%)` over the lower half of the image | Makes white text readable on game images |

---

## Shadows

| Token | Figma style | CSS | Use |
|---|---|---|---|
| `shadow-md` | Shadow/md | `0 2px 4px -2px rgba(16,24,40,0.06), 0 4px 8px -2px rgba(16,24,40,0.10)` | Cards (match cards, swatches) |
| `shadow` | Shadow | `5px 5px 20px rgba(37,37,39,0.25)` | Floating things: dropdown menu, active button |
| `text-shadow` | (game card titles) | `0 4px 4px rgba(0,0,0,0.25)` | White text over images |

---

## Typography

**Family:** Poppins. **Weights:** Regular (400), Bold (700) and Black (900, Hero only).
**Line height:** "auto" in Figma, which is Poppins' natural height: use `1.5`.
Letter spacing is always 0, and no style is uppercase.

### Desktop

| Style | Weight | Size | Notes |
|---|---|---|---|
| Hero | Black 900 | 46px | Page and section titles ("Próximas partidas"), usually `flag-blue` |
| H1 | Bold 700 | 30px | Team names in the match modal, the "x" on match cards |
| H2 | Bold 700 | 23px | Section titles inside cards and modals, usually `alt-blue` |
| Subtitle 1 | Bold 700 | 20px | Player names, stage band text ("Grande final") |
| Subtitle 2 | Regular 400 | 20px | Tournament and date in the match modal |
| Button | Bold 700 | 16px | Button labels |
| Body 1 | Regular 400 | 17px | Default text, menu items, dropdown items |
| Body 1 link | Regular 400 | 17px | Underlined |
| Body 2 | Bold 700 | 17px | Emphasis, active menu item, stat labels |
| Body 2 link | Bold 700 | 17px | Underlined |

### Mobile

| Style | Weight | Size |
|---|---|---|
| Hero | Black 900 | 28px |
| H1 | Bold 700 | 21px |
| H2 | Bold 700 | 19px |
| Subtitle 1 | Bold 700 | 17px |
| Subtitle 2 | Regular 400 | 17px |
| Button | Bold 700 | 14px |
| Body 1 | Regular 400 | 15px |
| Body 1 link | Regular 400 | 15px, underlined |
| Body 2 | Bold 700 | 15px |
| Body 2 link | Bold 700 | 15px, underlined |

Smaller sizes appear only inside components: 10px Regular for the "N jogos próximos" caption on
game cards, 12px for the live indicator label, 14px for chip labels and icons.

---

## Layout grid and breakpoints

| | Desktop | Mobile |
|---|---|---|
| Design frame width | 1366px | 375px |
| Columns | 12 | 4 |
| Gutter | 24px | 16px |
| Outer margin | centered | 20px |
| Content width | **1224px** (used by every prototype section) | full width minus margins |

Each prototype row uses 24px gaps: six 184px game cards, three 392px match cards (or one 808px
column plus one 392px column), or four 288px cards.

Switch from desktop to mobile styles below 960px (the breakpoint the site already uses, Vuetify `md`).

---

## Spacing and corner radius

**Spacing scale** (every gap and padding in the file): `4, 8, 12, 16, 24, 48` px.

- 24px between sections and cards in a row.
- 16px inside cards and dropdowns; 24px inside large panels and modals.
- 8px vertical × 16px horizontal inside buttons and tabs; 6 × 8 inside chips.

**Corner radius:**

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 2px | Small details (dropdown arrow) |
| `radius-md` | 8px | Cards, dropdowns, option boxes, card images |
| `radius-lg` | 12px | Buttons, content panels ("Informações do jogo") |
| `radius-xl` | 20px | Modal |
| `radius-2xl` | 24px | Large containers, news images |
| `radius-pill` | 36px | Chips (filters) |

---

## Iconography

- **In code, icons are inline SVG, never an icon font**: `<v-icon>mdi-…</v-icon>` (add the icon to
  `app/utils/mdiIcons.js`) or `<FaIcon name="…" />` (add it to `app/utils/faIcons.js`).
- **UI icons: Font Awesome, Solid style** (the design uses Font Awesome 6 Free Solid). Default size
  17px (desktop) and 14px inside chips; 24px for the modal close icon. Color follows the text it sits
  next to.
- From the Figma note (translated): *"For simple icons we use Font Awesome, a free icon library. To
  use it, type the name of the icon in a text field set in the 'FontAwesome' font."* In code, use the
  Font Awesome classes (`fa-solid fa-user`) instead.
- Icons used in the design: `user`, `magnifying-glass`/`search`, `check`, `download`, `image`,
  `phone`, `bars`, `envelope`, `star`, `chevron-down`, `chevron-up`, `gamepad`, `calendar`,
  `chart-column`, `users`, `times` (close).
- **Other icons** (brand marks): game logos, social network logos and country flags are images,
  not Font Awesome.

---

## Logos

Three variants, each 281 × 89 in the file:

| Variant | Figma name | Use | File in the project |
|---|---|---|---|
| Default | Logo-Default | On light backgrounds | `public/Logo-Default.png` |
| White | Logo-Branca | On dark backgrounds (header, footer) | `assets/image/Logo-Branca.png` |
| Monochrome | Logo-Monocromática | One-color contexts | not in the project yet |

In the header the logo is shown at 154 × 50.

---

## Components

States are written as Figma variants (`State=Hover`).

### Header (Menu)

- 80px tall, background `alt-blue`, White logo on the left.
- Menu items on the right in Body 1/Body 2, white, 16px apart: **Início, Jogos ▾, Cronograma,
  Sobre nós, Suporte** (translated: Home, Games, Schedule, About us, Support).
- Hover: the item becomes the underlined (link) variant of its style.
- 2px `gradient-brasil` line along the bottom edge.

### Dropdown menu (Jogos)

- Trigger: label plus `chevron-down`, 8px gap. When open, `chevron-up`.
- Panel: white, `radius-md`, padding 24, items 16px apart in Body 1 black, `shadow`, with a small
  white arrow (12 × 11, `radius-sm`) pointing at the trigger.
- Items: Valorant, Counter-Strike, League of Legends, Overwatch 2, Rainbow Six Siege.

### Button

40px tall, padding 8 × 16, `radius-lg`, label in Button style (Bold 16; 14 on mobile).

| Color | Default | Hover | Active |
|---|---|---|---|
| Blue (primary) | `alt-blue` background, white label | `flag-blue` background | white background, `alt-blue` label, 1px black border, `shadow` |
| Green | `flag-green` background, white label | `alt-green` background | white background, `flag-green` label, 1px `alt-blue` border, `shadow` |
| Yellow | `alt-yellow` background, white label | `flag-yellow` background | white background, `alt-yellow` label, 1px `alt-blue` border, `shadow` |

Examples in the prototype: "Ver todas as partidas" (See all matches) in blue.

### Chip (filter)

- 32px tall, `radius-pill`, 1px `alt-blue` border, transparent background.
- Padding 6 × 8, 8px gap: Font Awesome icon (14px) + label (Mobile/Body 1, 15px) + `chevron-down`
  (14px) when it opens a menu. All in `alt-blue`.
- Icon-only variant (search) is 32 × 32.
- Used in the "Próximas partidas" header: **Jogos** (gamepad), **Data** (calendar),
  **Campeonatos** (calendar), **search**.

### Search input

- Full width, 49px tall, white, 1px `fog` border, padding 16, `search` icon in `fog`, 4px gap.
- Placeholder "Nome"; options listed below the field; error text "*Opção inválida" (*Invalid option).

### Tab (Selector)

- Padding 8 × 16, 11px gap: Font Awesome icon (17px) + label.
- Default: `alt-blue`, Body 1 (Regular). Hover: 1px border in `flag-blue` at 20% opacity.
  Active: 1px `flag-blue` border, Body 2 (Bold), `flag-blue`.
- Tabs sit in a row separated by 1px `cold-gray` lines, over a 1px `cold-gray` baseline.
- Example: **Jogadores** (Players), with the `users` icon.

### Game card (Card-Jogo)

- 184 × 240, image fills the card, `radius-md`.
- `card-overlay` over the lower half; title in Body 2 white with `text-shadow`; below it a 10px
  caption in `alt-green`: "N jogos próximos" (N upcoming matches).
- Variants: League of Legends, Valorant, Counter-Strike, Overwatch 2, Dota 2, Rainbow Six.
- Shown as a row of six at the top of the home page.

### Match card, upcoming ("Próximas partidas")

- 392 × 339, white, `radius-md`, 1px `#E4E7EC` border, `shadow-md`.
- Top 136px: game image over `gradient-azul`, game logo centered.
- Stage band (optional), 42px, `flag-yellow`: stage name in Subtitle 1 white ("GRANDE FINAL") on
  the left, countdown on the right.
- Body, padding 16, 12px gap:
  - league (and "Partida Nacional" for Brazilian matches) and date, Body 1 `fog`;
  - teams: logo + acronym on each side, "x" in H1 `fog` between them;
  - live indicator when the match is running.

### Match card, compact (featured)

- 288 × 211, white, `radius-md`.
- A 4px color bar along the top edge identifies the game.
- Game and "League - date" in Body 1 `fog`, then the two teams.

### Live indicator

- 8px dot in `error` inside a 16px ring (1px `error` border), then "Ao vivo" (Live) in 12px `error`.

### Recent matches panel ("Últimas partidas")

- One white panel, 392 wide, `radius-md`, title in H2.
- Matches stacked with 8px gaps and a 2px `cold-gray` divider between them.
- A 3px vertical color bar on the left of each match identifies the game.
- Each match: league and date in Body 1 `fog` on one line, then both teams with scores.

### Match modal

- 1205px wide, white, `radius-xl`.
- Header: flag + logo + team name (H1, `black-piano`) on each side, "x" in Hero `fog` between them;
  under it the tournament/stage and date in Subtitle 2 `fog`; close icon (`times`, 24px, `fog`) in
  the corner.
- Body in two columns with 24px gap. Section titles in H2 `alt-blue` ("Integrantes do time" = Team
  members, "Informações do jogo" = Match information). Dividers 1px `cold-gray`.
- Content panels ("Informações do jogo"): white, `radius-lg`, padding 24, 24px gap, tabs at the top.

### Player card (Card Player)

- White, 1px black border, `radius-md`, padding 12 × 24, 24px gap.
- Photo 123 × 119 with `radius-md`.
- Name in Subtitle 1 `flag-blue` + 24 × 18 country flag, 12px gap.
- Stats row (24px gap): label in Body 2 `fake-black` above value in Body 1 `fake-black` (KDA, HS, ADR).

### Flags (Bandeiras)

- 24 × 18 images. The design has Brazil, Argentina, United Kingdom, Turkey, Finland, Sweden, Russia,
  Poland and USA; any country follows the same size.

### Footer

- 2px `gradient-brasil` line on top.
- Background `alt-blue`, padding 48 vertical × 95 horizontal, 24px gaps.
- Logo, link columns (48px apart), social icons.
- 2px white divider, then "BR Jogando © {year}. Todos os direitos reservados." in Body 1 white.

---

## Page patterns

From the home page prototype (1366 wide):

1. Header.
2. Hero banner: `gradient-azul` with an image, Hero title and Body 1 text in white, 569px text column.
3. Row of six game cards.
4. "Partidas em alta" (Trending matches): Hero title, a row of compact match cards, button
   "Ver todas as partidas".
5. "Próximas partidas" (Upcoming matches): Hero title, filter chips, then an 808px column of
   upcoming match cards beside the 392px recent matches panel, then more cards in rows of three.
6. "Últimas novidades" (Latest news): Hero title, three 392px news cards with 200px images
   (`radius-2xl`).
7. Second banner with a yellow button, then the footer.

Page background is `cold-gray`. Section titles are Hero, `flag-blue`, left-aligned with the
1224px content column.

---

## Not covered by the design

Decide these with the designer before building more of them:

- **Dark mode.** The design has no dark palette. The site has one, made up in code.
- **Chat.** The global chat panel, match chat, mention pills, reply quotes and nickname form are newer
  than the design. Until the designer covers them, build them from the tokens above: text in
  Body 1/Body 2, `cold-gray` borders, `radius-md` panels, `alt-blue` actions.
- **Language switch** in the header.
- **Betting components.** The file has odds buttons ("Botão Odd"), a bet card ("Card-Bet"), the
  "Odds" tab, bookmaker options (Rivalry, Betway, GG.Bet) and the "Apostas com segurança" (Safe
  betting) banner. The site no longer has betting, so these are **out of scope**.

---

## Inconsistencies in the Figma file

The caption text in the file disagrees with the actual styles in these places. This document uses
the styles. Worth fixing in Figma so nobody copies the wrong value.

| Where | Caption says | Style / actual value |
|---|---|---|
| Fake White swatch | `#F8F6F7` | `#FEF9F5` |
| Yellow-Alt swatch | rgb(200, 62, 43) | `#FFB800` = rgb(255, 184, 0) |
| Blue-Alt swatch | rgb(0, 101, 46) | `#040C2D` = rgb(4, 12, 45) |
| Red Error swatch | `#FF000`, rgb(248, 246, 247) | `#FF0000` = rgb(255, 0, 0) |
| Desktop Hero | Poppins Bold 44px | Poppins **Black** 46px |
| Desktop H1 | 25px | 30px |
| Mobile Hero | Bold, uppercase, 32px | Black, not uppercase, 28px |
| Desktop grid | "12 columns, 74px width" | Grid styles use 72px and 80px columns; prototypes use a 1224px content width (80px columns) |
| Button variants | Some variants keep stale fill values (e.g. Green default stores `#040C2D`) | Linked styles as in the button table above |

Other notes:

- Duplicate style families exist ("Neutra/…" and "Neutral/…", "Desktop/Font Awesome" and
  "Desktop/FontAwesome", two "Desktop/Body 1" styles, one of them Montserrat 20px). Use the
  "Neutral/…" names and the Poppins styles.
- An older palette is still in the file (Neutral/900 `#212529`, Neutral/600 `#6C757D`, Neutral/400
  `#CED4DA`, Black/Base `#121212`, Verde Oliva `#55641D`, Outras/Error `#FF3856`, "Gradient test").
  These only decorate the documentation pages; do not use them in the product.
- The live indicator label uses Inter 12px, the only non-Poppins text in the product designs. Use
  Poppins.
- "Conter-Strike" is misspelled in the Dropdown-Menu component.
- Accessibility: white text on `flag-yellow` / `alt-yellow` / `alt-green` buttons and bands, and
  `fog` text on white, are below WCAG AA contrast.

---

## CSS tokens

The values above as CSS custom properties, for a shared stylesheet:

```css
:root {
  /* Brand */
  --brj-flag-green: #009c3b;
  --brj-flag-yellow: #ffdf00;
  --brj-flag-blue: #002776;
  --brj-alt-green: #04ff63;
  --brj-alt-yellow: #ffb800;
  --brj-alt-blue: #040c2d;

  /* Neutrals */
  --brj-white: #ffffff;
  --brj-fake-white: #fef9f5;
  --brj-cold-gray: #e6e6e6;
  --brj-fog: #b3b3b3;
  --brj-smoke: #666666;
  --brj-fake-black: #414042;
  --brj-black-piano: #000000;

  /* Support */
  --brj-error: #ff0000;

  /* Gradients */
  --brj-gradient-brasil: linear-gradient(to right, #ffdf00, #009c3b);
  --brj-gradient-azul: radial-gradient(circle, #002776 0%, #040c2d 100%);

  /* Shadows */
  --brj-shadow-md: 0 2px 4px -2px rgba(16, 24, 40, 0.06), 0 4px 8px -2px rgba(16, 24, 40, 0.1);
  --brj-shadow: 5px 5px 20px rgba(37, 37, 39, 0.25);

  /* Radius */
  --brj-radius-sm: 2px;
  --brj-radius-md: 8px;
  --brj-radius-lg: 12px;
  --brj-radius-xl: 20px;
  --brj-radius-2xl: 24px;
  --brj-radius-pill: 36px;

  /* Type (desktop) */
  --brj-font: "Poppins", sans-serif;
  --brj-line-height: 1.5;
  --brj-text-hero: 46px;
  --brj-text-h1: 30px;
  --brj-text-h2: 23px;
  --brj-text-subtitle: 20px;
  --brj-text-button: 16px;
  --brj-text-body: 17px;

  /* Layout */
  --brj-content-width: 1224px;
  --brj-gutter: 24px;
}

@media (max-width: 959px) {
  :root {
    --brj-text-hero: 28px;
    --brj-text-h1: 21px;
    --brj-text-h2: 19px;
    --brj-text-subtitle: 17px;
    --brj-text-button: 14px;
    --brj-text-body: 15px;
    --brj-gutter: 16px;
  }
}
```
