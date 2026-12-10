export default function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents (è → e)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'property';
}

// Returns a slug not yet used by `Model`, appending -2, -3… when needed.
export async function uniqueSlug(Model, text) {
  const base = slugify(text);
  let slug = base;
  for (let i = 2; await Model.exists({ slug }); i += 1) {
    slug = `${base}-${i}`;
  }
  return slug;
}
