// Sucht zu einem Lied den 30-Sekunden-Ausschnitt – wie in apollo1860/Fr-her-oder-Sp-ter (music.js):
// erst die bekannten Ausschnitte, dann Deezer, dann iTunes. Beide Dienste gehen ohne Schlüssel nur per JSONP.
import { PREVIEWS } from '../../game/content/songPreviews';

interface Hit {
  title: string;
  artist: string;
  album: string;
  preview: string;
  cover: string;
}

function jsonp<T>(url: string, param = 'callback', timeout = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const name = `jsonp_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement('script');
    const w = window as unknown as Record<string, unknown>;
    const finish = (fn: (v: never) => void, value: unknown) => {
      window.clearTimeout(timer);
      script.remove();
      w[name] = () => {};
      fn(value as never);
    };
    const timer = window.setTimeout(() => finish(reject, new Error('timeout')), timeout);
    w[name] = (data: T) => finish(resolve, data);
    script.onerror = () => finish(reject, new Error('network'));
    script.src = `${url}&${param}=${name}`;
    document.head.append(script);
  });
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/\$/g, 's')
    .replace(/&/g, ' and ')
    .replace(/['’´`.]/g, '')
    .replace(/[^a-z0-9()[\]]+/g, ' ')
    .trim();
const withoutBrackets = (text: string) => plain(plain(text).replace(/[([].*?[)\]]/g, ' '));

// Cover-Versionen, Livemitschnitte und Neuaufnahmen würden das Jahr verfälschen.
const WRONG_VERSION = /karaoke|tribute|made famous|originally performed|in the style of|im original von|cover ?version|\blive\b|remix|\brmx\b|\bmix\b|club edit|instrumental|acoustic|akustik|unplugged|re ?record|neuaufnahme|neueinspielung|neue version|new version|taylors version|kinderversion|sped up|speed version|slowed|8 bit|\bdemo\b|medley|orchestral|philharmon|symphon|woodstock|a cappella|rework|megamix|inferno version|refreshed|klassik|prolog|\((19|20)\d\d\)|\b(19|20)\d\d version/;

function pickHit(song: { artist: string; title: string }, results: Hit[]) {
  const title = withoutBrackets(song.title);
  const artist = plain(song.artist).replace(/^the /, '');
  const matches = results.filter((r) => {
    const extra = `${plain(r.title)} ${plain(r.album)} ${plain(r.artist)}`
      .replaceAll(plain(song.title), ' ')
      .replaceAll(artist, ' ')
      .replace(/(radio|original|single|7) mix/g, ' ');
    const found = withoutBrackets(r.title);
    return (
      r.preview &&
      !WRONG_VERSION.test(extra) &&
      ` ${plain(r.artist).replace(/[()[\]]/g, ' ')} `.includes(` ${artist} `) &&
      (found === title || found.startsWith(`${title} `))
    );
  });
  return matches.find((r) => plain(r.title) === plain(song.title)) ?? matches[0];
}

const query = (song: { artist: string; title: string }) =>
  encodeURIComponent(`${song.artist} ${song.title}`.replace(/[()]/g, ' ').replace(/\s+/g, ' '));

async function deezer(song: { artist: string; title: string }) {
  type R = { data?: { title: string; artist: { name: string }; album: { title: string; cover_big: string }; preview: string }[] };
  const data = await jsonp<R>(`https://api.deezer.com/search?output=jsonp&limit=25&q=${query(song)}`);
  return pickHit(
    song,
    (data.data ?? []).map((r) => ({ title: r.title, artist: r.artist.name, album: r.album.title, preview: r.preview, cover: r.album.cover_big })),
  );
}

async function itunes(song: { artist: string; title: string }) {
  type R = { results: { trackName?: string; artistName?: string; collectionName?: string; previewUrl: string; artworkUrl100?: string }[] };
  const data = await jsonp<R>(`https://itunes.apple.com/search?country=DE&media=music&entity=song&limit=25&term=${query(song)}`);
  return pickHit(
    song,
    data.results.map((r) => ({
      title: r.trackName ?? '',
      artist: r.artistName ?? '',
      album: r.collectionName ?? '',
      preview: r.previewUrl,
      cover: (r.artworkUrl100 ?? '').replace('100x100', '400x400'),
    })),
  );
}

const cache = new Map<string, Promise<{ preview: string; cover: string } | null>>();

/** Liefert {preview, cover}, null (nicht gefunden) oder wirft (kein Netz). */
export function findPreview(song: { artist: string; title: string }) {
  const key = `${song.artist}|${song.title}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        const known = PREVIEWS[key];
        if (known) return { preview: known[0], cover: known[1] };
        let failures = 0;
        for (const source of [deezer, itunes]) {
          try {
            const hit = await source(song);
            if (hit) return { preview: hit.preview, cover: hit.cover };
          } catch {
            failures++;
          }
        }
        cache.delete(key);
        if (failures === 2) throw new Error('offline');
        return null;
      })(),
    );
  }
  return cache.get(key)!;
}
