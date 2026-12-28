// How a new person's name splits into given name and surname. Names are always shown as written (people.name); the
// split only decides where someone sorts, and lets a search find them in either order.

/** Chinese, Korean, and Vietnamese family names, as they're usually spelled in credits. Unaccented, lowercase. */
export const FAMILY_NAMES = (
  "ahn an bae baek bai bang bi bong bui byun cai cao cha chae chai chan chang chau chen cheng cheon cheong cheung chiang chin chiu cho " +
  "choe choi chou chow chu chun chung cui dai dang deng ding dinh dong duong eom eum fan fang feng fong fu gan gao geng gong gu guo ha han " +
  "hao he heo ho hoang hong hou hsiao hsieh hsu hu hua huang hui hung huo hur huynh hwang im jang jeon jeong ji jia jiang jin jo joo " +
  "ju jun jung kang kim ko kong koo kuo kwak kwan kwok kwon lai lam lau le lee leong leung li lian liang liao lim lin ling liu lo lu luo " +
  "luong lyu ma mak mao mei meng min moon na nam ng ngo nguyen ni ning noh o oh ong ou ouyang pan pang park peng pham phan pyo qi qian qin " +
  "qiu ren rhee ryoo ryu seo seong shao shen shi shim shin shum sim so son song su suh sul sun sung tam tan tang tao teng tian tong tran " +
  "truong tsai tsang tse tsui tu uhm um vo vu wan wang wei wen won wong woo wu xia xiao xie xiong xu xue yan yang yao ye yee yeo yeom yeon " +
  "yeun yi yim yin yip yoo yoon you youn yu yuan yue yuen yum yun zeng zhang zhao zheng zhong zhou zhu zo zou"
).split(" ");
const FAMILY = new Set(FAMILY_NAMES);

export const plainName = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();

/** One or two romanized syllables, as in "Yimou", "Byung", or "Kar". Most Western surnames don't fit: "Marvin", "Novak", "Grant". */
const SYLLABLES = /^(?:kar|van|(?:zh|ch|sh|ts|hs|hw|kw|gw|ph|th|tr|kh|gi|ng|nh|[bcdfghjklmnpqrstwxyz])?[aeiouy]{1,3}(?:ng|nh|ch|n|m|k|p|t|l|h)?){1,2}$/;

export type NameSplit = { first: string; last: string; familyFirst: boolean };
const words = (name: string) => name.trim().split(/\s+/);

export function familyFirstSplit(name: string): NameSplit {
  const [last, ...rest] = words(name);
  return { first: rest.join(" "), last, familyFirst: true };
}
export function givenFirstSplit(name: string): NameSplit {
  const w = words(name);
  return { first: w.slice(0, -1).join(" "), last: w[w.length - 1], familyFirst: false };
}

/**
 * "family-first" when the spelling settles it: a family name, then a hyphenated given name ("Lee Byung-hun").
 * "unsure" when it could be either: Gong Li is family-first and Hong Chau isn't. Rich decides those in /admin/names.
 * "other" for everyone else.
 */
export function nameOrder(name: string): "family-first" | "unsure" | "other" {
  const w = words(name);
  if (w.length < 2 || w.length > 3 || !FAMILY.has(plainName(w[0]))) return "other";
  if (w.length === 2 && /^\p{Lu}\p{Ll}+-\p{Ll}+$/u.test(w[1])) return "family-first";
  return w.slice(1).every(x => plainName(x).split("-").every(s => SYLLABLES.test(s))) ? "unsure" : "other";
}

/**
 * What to record for a new person, or null to leave the surname blank. Blank is right for everyone but settled
 * family-first names: the site then reads the surname off the name, minding particles and suffixes (surnameOf in
 * lib/nominee-order.ts), and unsure names wait in /admin/names.
 */
export const splitForStorage = (name: string): NameSplit | null =>
  nameOrder(name) === "family-first" ? familyFirstSplit(name) : null;
