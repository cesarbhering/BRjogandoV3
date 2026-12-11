export const useLogos = () => {
  /**
   * Returns the URL of the team logo thumbnail from PandaScore. If there is no logo, returns the flag of the organization's country.
   * @param {String} defaultImgUrl Team logo URL from PandaScore.
   * @param {String} nationality Country code used for the flag fallback.
   * @returns {String} URL of the team logo or of the organization's flag.
   */
  const teamLogoThumb = (defaultImgUrl, nationality) => {
    if (defaultImgUrl) {
      const originalURL =
        defaultImgUrl;
      const parts = originalURL.split("/");
      const filename = parts.pop(); // Get the filename
      const newFilename = "thumb_" + filename;
      parts.push(newFilename); // Replace the filename with the new one
      const transformedURL = parts.join("/");
      return transformedURL
    
    }
    // TODO: for BR, use the br-flag.svg already in assets to save a download.
    if (nationality) {
      return `https://flagcdn.com/w160/${nationality.toLowerCase()}.webp`
    }
    
  };
  /**
   * Picture for a match opponent on the cards. In one-on-one games (StarCraft and the like) the
   * opponents are players: the cards show their nation's flag, which reads better than a tiny face.
   * The match modal keeps the player's photo, with the flag on its corner.
   * @param {Object} entry One of match.opponents ({ type, opponent }).
   * @returns {String|undefined} Image URL, or nothing when there is neither logo nor country.
   */
  const opponentImage = (entry) => {
    const opponent = entry?.opponent;
    if (!opponent) return undefined;
    if (entry.type === "Player") return teamLogoThumb(opponent.nationality ? false : opponent.image_url, opponent.nationality);
    return teamLogoThumb(opponent.image_url, opponent.location);
  };

  return { teamLogoThumb, opponentImage };
};
