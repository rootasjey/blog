// Canonical media route shared by the image provider and recipe metadata.
export function postImagePath(src: string) {
  if (!src.startsWith('/posts/') && !src.startsWith('/projects/')) return src
  const parts = src.split('/')
  const slug = parts.slice(2, -1).join('/')
  return `/images/${parts.at(-1)}?relatedTo=${parts[1]}&slug=${slug}`
}
