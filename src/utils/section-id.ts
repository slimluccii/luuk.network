/** A readable anchor id from a section title, like "about-me". */
export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * A stable, readable id for a section heading, unique within the page being rendered.
 * The same title on one page gets a numbered suffix ("blog", "blog-2"), so links
 * like `#my-work` keep working across builds.
 */
export function sectionId(locals: App.Locals, title: string | null | undefined) {
  // Starts with the ids the layout already uses, so a section titled "Intro" cannot clash with them.
  locals.sectionIds ??= new Set(["intro", "main", "navigation", "page", "footer"]);
  const base = slugify(title ?? "") || "section";
  let id = base;
  for (let n = 2; locals.sectionIds.has(id); n++) id = `${base}-${n}`;
  locals.sectionIds.add(id);
  return id;
}
