// The Font Awesome icons we use (Free, CC BY 4.0), read from the package's SVG files when building, so nobody
// downloads the icon fonts. <FaIcon name="…"> draws them; a new one is an import and a line here.
import chevronDown from "@fortawesome/fontawesome-free/svgs/solid/chevron-down.svg?raw";
import chevronUp from "@fortawesome/fontawesome-free/svgs/solid/chevron-up.svg?raw";
import play from "@fortawesome/fontawesome-free/svgs/solid/play.svg?raw";
import image from "@fortawesome/fontawesome-free/svgs/regular/image.svg?raw";
import xTwitter from "@fortawesome/fontawesome-free/svgs/brands/x-twitter.svg?raw";
import instagram from "@fortawesome/fontawesome-free/svgs/brands/instagram.svg?raw";
import facebook from "@fortawesome/fontawesome-free/svgs/brands/facebook.svg?raw";
import twitch from "@fortawesome/fontawesome-free/svgs/brands/twitch.svg?raw";
import youtube from "@fortawesome/fontawesome-free/svgs/brands/youtube.svg?raw";
import tiktok from "@fortawesome/fontawesome-free/svgs/brands/tiktok.svg?raw";

const read = (svg) => ({ viewBox: /viewBox="([^"]+)"/.exec(svg)[1], d: / d="([^"]+)"/.exec(svg)[1] });

export const FA_ICONS = {
  "chevron-down": read(chevronDown),
  "chevron-up": read(chevronUp),
  "play": read(play),
  "image": read(image),
  "x-twitter": read(xTwitter),
  "instagram": read(instagram),
  "facebook": read(facebook),
  "twitch": read(twitch),
  "youtube": read(youtube),
  "tiktok": read(tiktok),
};
