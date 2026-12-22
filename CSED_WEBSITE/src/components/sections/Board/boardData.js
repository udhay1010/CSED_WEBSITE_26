// Board members shown in the Board section, by year.
//
// Everything here is PLACEHOLDER data: replace names, roles, photos and links
// with the real ones.
//   photo:     path to an image in /public (e.g. '/board/2026/president.jpg'),
//              or null to show the placeholder silhouette.
//   linkedin / instagram: full profile URL, or null to hide that icon.
//
// Each year should have 5 members. The middle one (3rd) sits at the centre of
// the row, which is where the cards split out from.

// Newest first. The first year is the one shown by default.
export const BOARD_YEARS = [2026, 2025, 2024];

const PLACEHOLDER_ROLES = [
  'Vice President',
  'General Secretary',
  'President',
  'Treasurer',
  'Board Member',
];

const placeholderBoard = (year) =>
  PLACEHOLDER_ROLES.map((role, i) => ({
    id: `${year}-${i + 1}`,
    name: 'Member Name',
    role,
    photo: null,
    linkedin: 'https://www.linkedin.com/',
    instagram: 'https://www.instagram.com/',
  }));

export const boardByYear = {
  2026: placeholderBoard(2026),
  2025: placeholderBoard(2025),
  2024: placeholderBoard(2024),
};
