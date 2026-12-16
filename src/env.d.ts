declare namespace App {
  interface Locals {
    /** Section ids already used on the page being rendered; see `sectionId`. */
    sectionIds?: Set<string>;
  }
}
