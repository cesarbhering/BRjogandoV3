// Countries as Wikipedia's UFC pages write them: three-letter codes (ISO's and the Olympic ones) or English names.
import { countryCode } from "../live/fightingMatch.js";

const THREE = Object.fromEntries(
  (
    "ABW:AW AFG:AF AGO:AO ANG:AO ALB:AL ALG:DZ DZA:DZ ARG:AR ARM:AM ARU:AW AUS:AU AUT:AT AZE:AZ BAH:BS BHS:BS BEL:BE BHR:BH BRN:BH BIH:BA BLR:BY BOL:BO BRA:BR BUL:BG BGR:BG " +
    "CAN:CA CHE:CH SUI:CH CHI:CL CHL:CL CHN:CN CMR:CM COD:CD DRC:CD CGO:CG COG:CG COL:CO CRC:CR CRI:CR CRO:HR HRV:HR CUB:CU CYP:CY CZE:CZ DEN:DK DNK:DK DEU:DE GER:DE DOM:DO " +
    "ECU:EC EGY:EG ENG:GB-ENG ESP:ES EST:EE FIN:FI FRA:FR GBR:GB GEO:GE GHA:GH GRE:GR GRC:GR GUM:GU GUA:GT GTM:GT GUY:GY HKG:HK HON:HN HND:HN HUN:HU INA:ID IDN:ID IND:IN IRE:IE IRL:IE " +
    "IRN:IR IRI:IR IRQ:IQ ISL:IS ISR:IL ITA:IT JAM:JM JOR:JO JPN:JP KAZ:KZ KEN:KE KGZ:KG KOR:KR KOS:XK KUW:KW KWT:KW LAT:LV LVA:LV LIB:LB LBN:LB LIT:LT LTU:LT MAC:MO MAR:MA MDA:MD " +
    "MEX:MX MGL:MN MNG:MN MKD:MK MMR:MM MYA:MM MNE:ME NED:NL NLD:NL NEP:NP NPL:NP NGA:NG NGR:NG NOR:NO NZL:NZ PAK:PK PAN:PA PAR:PY PRY:PY PER:PE PHI:PH PHL:PH PLE:PS PSE:PS " +
    "POL:PL POR:PT PRT:PT PUR:PR PRI:PR QAT:QA ROU:RO RSA:ZA ZAF:ZA RUS:RU SAM:WS WSM:WS SCO:GB-SCT SEN:SN SGP:SG SIN:SG SRB:RS SUR:SR SVK:SK SLO:SI SVN:SI SWE:SE SYR:SY THA:TH TJK:TJ " +
    "TKM:TM TPE:TW TWN:TW TTO:TT TRI:TT TUN:TN TUR:TR UAE:AE ARE:AE UGA:UG UKR:UA URU:UY URY:UY USA:US UZB:UZ VEN:VE VIE:VN VNM:VN WAL:GB-WLS ZIM:ZW ZWE:ZW"
  )
    .split(" ")
    .map((pair) => pair.split(":"))
);
const NAMES = {
  england: "GB-ENG", scotland: "GB-SCT", wales: "GB-WLS", "northern ireland": "GB", "u.s.": "US", us: "US", "u.s.a.": "US", "u.k.": "GB", uk: "GB",
  myanmar: "MM", "czech republic": "CZ", "democratic republic of the congo": "CD", "republic of the congo": "CG", "bosnia and herzegovina": "BA",
  palestine: "PS", "south korea": "KR", russia: "RU", macau: "MO", "hong kong": "HK", "trinidad and tobago": "TT",
};

/** "BRA", "Brazil" -> "BR"; "England" -> "GB-ENG"; null when it isn't a country we know. */
export function ufcCountryCode(text) {
  const value = String(text || "").trim();
  return THREE[value.toUpperCase()] || NAMES[value.toLowerCase()] || countryCode(value) || null;
}
