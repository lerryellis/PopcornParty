const ADJECTIVES = [
  'wobbly','sneaky','cosmic','buttery','cursed','soggy','chaotic','haunted',
  'fuzzy','spooky','grumpy','slimy','bouncy','crunchy','zesty','wiggly',
  'dramatic','suspicious','invisible','electric','ancient','tiny','sleepy',
  'frantic','melted','crispy','fluffy','damp','magical','stinky',
];
const NOUNS = [
  'popcorn','projector','cinema','reel','curtain','usher','ticket','snack',
  'remote','couch','blanket','credits','sequel','reboot','cameo','spoiler',
  'cliffhanger','montage','director','subplot','flashback','jumpcut','blooper',
  'trailer','clapboard','dolby','intermission','matinee','screening','dimmer',
];

export function funRoomId() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${adj}-${noun}-${num}`;
}
