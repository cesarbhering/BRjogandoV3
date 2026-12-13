// Icon name for a PandaScore videogame name. Each one has to be registered in app/plugins/iconify.js.
export function gameIcon(videogameName) {
  if (!videogameName) {
    return 'mdi:gamepad-variant';
  }
  
  switch (videogameName.toLowerCase()) {
    case 'lol':
    case 'league of legends':
      return 'simple-icons:leagueoflegends';
    case 'counter-strike':
    case 'cs:go':
    case 'cs2':
      return 'simple-icons:counterstrike';
    case 'dota 2':
    case 'dota2':
      return 'simple-icons:dota2';
    case 'valorant':
      return 'simple-icons:valorant';
    case 'rainbow 6 siege':
    case 'r6':
      return 'simple-icons:ubisoft'; // R6 Siege via Ubisoft
    case 'free fire':
      return 'mdi:fire';
    case 'rocket league':
      return 'brj:rocket-league'; // app/assets/icons/rocket-league.svg, registered in app/plugins/iconify.js
    case 'street fighter 6':
    case 'tekken 8':
      return 'mdi:boxing-glove';
    case 'fortnite':
      return 'simple-icons:epicgames';
    case 'call of duty':
    case 'cod':
      return 'simple-icons:activision';
    case 'fifa':
    case 'ea sports fc':
      return 'simple-icons:ea';
    default:
      return 'mdi:gamepad-variant'; // Generic (no icon set has Overwatch's)
  }
}
