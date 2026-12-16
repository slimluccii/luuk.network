/** Set once per build in astro.config; see `wallStylesFor`. */
declare const __WALL_SEED__: string;

declare namespace App {
  interface Locals {
    /** Section ids already used on the page being rendered; see `sectionId`. */
    sectionIds?: Set<string>;
  }
}
