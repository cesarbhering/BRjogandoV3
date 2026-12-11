// Iconify icon name for a PandaScore videogame name.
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
    case 'overwatch':
    case 'overwatch 2':
      return 'simple-icons:overwatch';
    case 'fortnite':
      return 'simple-icons:epicgames';
    case 'apex legends':
      return 'simple-icons:apexlegends';
    case 'call of duty':
    case 'cod':
      return 'simple-icons:activision';
    case 'fifa':
      return 'simple-icons:ea';
    default:
      return 'mdi:gamepad-variant'; // Generic gaming icon
  }
}
