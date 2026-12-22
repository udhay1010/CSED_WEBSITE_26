// Loads the board members from src/assets/board. No code changes are needed
// to add a year or a person:
//
//   src/assets/board/details.json
//   src/assets/board/<year>/<firstname.lastname><year>.jpg
//
//   {
//     "2026": [
//       { "name": "Asha Rao", "designation": "Chairperson", "linkedin": "https://..." },
//       ...
//     ]
//   }
//
// - Years: whichever years are in the file, newest first.
// - People: any number per year, shown in the order they are listed.
// - Photo: found from the name ("Asha Rao" in 2026 → 2026/asha.rao2026.jpg;
//   png, webp and avif work too). If the file is named differently, add
//   "photo": "file-name.jpg". Without a photo a silhouette is shown.
// - "linkedin" and "instagram" are optional; the button is hidden when empty.

import details from '../../../assets/board/details.json';

const photoFiles = import.meta.glob(
  '../../../assets/board/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true, query: '?url', import: 'default' },
);

// "2026/asha.rao2026" → image URL (lower case, without the extension)
const withoutExtension = (file) => file.replace(/\.(jpe?g|png|webp|avif)$/i, '');
const photoKey = (year, file) => `${year}/${withoutExtension(file)}`.toLowerCase();
const photos = new Map(
  Object.entries(photoFiles).map(([path, url]) => {
    const [year, file] = path.split('/').slice(-2);
    return [photoKey(year, file), url];
  }),
);

const nameWords = (name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // é → e
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

function findPhoto(member, year) {
  if (member.photo) {
    const url = photos.get(photoKey(year, member.photo));
    if (!url && import.meta.env.DEV) {
      console.warn(`[Board] ${year}/${member.photo} (${member.name}) was not found in src/assets/board`);
    }
    return url ?? null;
  }
  const words = nameWords(member.name);
  // Every name joined, or only the first and last for longer names.
  const candidates = [words.join('.'), `${words[0]}.${words.at(-1)}`];
  for (const name of candidates) {
    const url = photos.get(photoKey(year, `${name}${year}`));
    if (url) return url;
  }
  return null;
}

// Links pasted without "https://" would otherwise open as pages of this site.
const toUrl = (link) => {
  const text = link?.trim();
  if (!text) return null;
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

export const boardByYear = Object.fromEntries(
  Object.entries(details)
    .map(([year, members]) => [
      year,
      members
        .filter((member) => member.name?.trim())
        .map((member) => ({
          name: member.name.trim(),
          role: member.designation?.trim() || 'Board Member',
          photo: findPhoto(member, year),
          linkedin: toUrl(member.linkedin),
          instagram: toUrl(member.instagram),
        })),
    ])
    .filter(([, members]) => members.length > 0),
);

// Newest first. The first year is the one shown by default.
export const BOARD_YEARS = Object.keys(boardByYear).sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
