import { getCollection, getEntry } from "astro:content";
import type { IconName } from "~/generated/icon-sprite";
import { getLocale } from "~/i18n";

export function getPrerenderedEntries() {
  return getCollection("pages", (entry) => !entry.data.onDemand);
}

export async function getOnDemandEntry(url: URL) {
  const path = url.pathname.replace(/\/$/, "");
  const [entry] = await getCollection(
    "pages",
    (entry) => entry.data.onDemand === true && entry.data.path === path,
  );
  return entry;
}

/** The page with the contact form, where calls to action lead. */
export async function getContactFormPath(locale: string) {
  const [entry] = await getCollection(
    "pages",
    (entry) =>
      entry.data.locale === locale &&
      "content" in entry.data &&
      Array.isArray(entry.data.content) &&
      entry.data.content.some((block) => block.__typename === "ContactFormBlockRecord"),
  );
  return entry?.data.path;
}

type LinkBlock = {
  label?: string | null;
  icon?: { name?: string | null } | null;
  page?: { id: string } | null;
};

/** A link block from DatoCMS as a label, an icon and the linked page's path in the current locale. */
export async function resolveLink(link: LinkBlock) {
  const page = link.page ? await getEntry("pages", `${getLocale()}/${link.page.id}`) : undefined;
  if (!page) return undefined;
  return {
    label: link.label ?? "",
    href: (page.data as { path: string }).path,
    icon: (link.icon?.name ?? undefined) as IconName | undefined,
  };
}
