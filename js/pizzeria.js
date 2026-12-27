// Everything that belongs to this pizzeria and not to the app: who it is and its logo.
// The same details as Pizzeria.kt and Logo.kt in the Android app: change both.
// Also outside this file: menu.json, the names in index.html and manifest.webmanifest, and the icon-*.png files.

export const Pizzeria = {
  name: "Pizzeria Nonno Beppe",
  /** Shown next to the logo. */
  shortName: "Nonno Beppe",
  tagline: "PIZZERIA DA ASPORTO",
  phone: "0499555489",
  phoneLabel: "049 955 5489",
  address: "Via Padova 193/B, Cagnola",
  /** null: orders by phone only. Otherwise the number with country code, such as "393331234567". */
  whatsApp: null,
  /** Where this page is published. Friends' links start with it. */
  webUrl: "https://io00-github.github.io/menu-pizzeria-test/",
};

/** Half pizza and moustache, redrawn after the pizzeria's logo. The moustache takes the colour of the text. */
export const logoSvg = `<svg class="logo" viewBox="0 0 100 80" aria-hidden="true">
  <g fill="none" stroke="var(--logo-red)" stroke-linecap="round">
    <path d="M8.6 49.6a41.4 41.4 0 0 1 82.8 0" stroke-width="8.7" stroke-linecap="butt"/>
    <path d="M46.1 45.7 25.3 24.9M50 44.1V14.6M53.9 45.7 74.7 24.9" stroke-width="1.6"/>
    <g stroke-width="1.6"><circle cx="25.4" cy="39.2" r="5.5"/><circle cx="40.5" cy="26.1" r="5.5"/><circle cx="59.5" cy="26.1" r="5.5"/><circle cx="74.6" cy="39.2" r="5.5"/></g>
  </g>
  <g fill="var(--logo-red)"><circle cx="25.4" cy="39.2" r="1.6"/><circle cx="40.5" cy="26.1" r="1.6"/><circle cx="59.5" cy="26.1" r="1.6"/><circle cx="74.6" cy="39.2" r="1.6"/></g>
  <path fill="currentColor" d="M50 62C55.8 52.8 69.6 55.1 75.3 66.2 78.8 71.7 84.5 69.4 86.8 64.3 89.1 77 66.1 81.6 50 68.9 33.9 81.6 10.9 77 13.2 64.3 15.5 69.4 21.2 71.7 24.7 66.2 30.4 55.1 44.2 52.8 50 62Z"/>
</svg>`;
