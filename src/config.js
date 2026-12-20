// One place for things that will change. Rename the game here.
const q = new URLSearchParams(location.search);
export const CONFIG = {
  // Název hry: CZ Syčák lasičák, EN Sleazy Weasel. Zobrazované texty jsou v locale (game.title).
  gameTitle: { cs: 'Syčák lasičák', en: 'Sleazy Weasel' },
  brand: 'Apps by KaZ',
  ageRating: '18+',
  locale: q.get('lang') || 'cs',     // cs | en (en = zatím jen část textů)
  storageKey: 'sycak.save.v1',
  freshStart: q.has('fresh'),        // ?fresh=1 smaže uložený postup (testy)
  startLevel: q.get('level'),        // ?level=w1-l1 nebo ?level=lab rovnou do levelu
  noIntros: q.has('nointro'),
  debug: q.has('debug'),             // ?debug=1 kreslí mřížku materiálů
};
