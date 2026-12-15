# Design system (2026 overhaul)

The site is a magazine-style layout built from **alternating dark and light bands**. Copy is kept to a minimum. Cherry Studio is the theme the design is tuned for. Every other theme must still work, because everything reads theme tokens.

## Owner rules (do not break)

- **Text:** each section gets one big serif headline and at most one short sentence. The About page is the only place with paragraphs. Do not add marketing buzzwords, "how to book" steps, policy text or set-length text.
- **Mostly dark:** at least half of each page's height is dark bands (mockup B's ratio). Alternate dark → light. The band directly before the dark footer is light or tint.
- **Even spacing:** one consistent vertical rhythm per band. There are no stray gaps or double rules. Price lists keep prices right-aligned in one column, and lay out as two columns of groups on desktop.
- **Headlines:** use Cormorant at a large size, with **one** word wrapped in `<em>`. That word renders italic in red on light bands and champagne on dark bands. Do not use section numbers.
- **Ticker:** keep the scrolling ticker (`<Ticker>`).
- **Photos:** show photos large and let them glow on dark bands. Never upscale or feature low-resolution images.
- **Motion:** no cursor-hover movement, tilt or parallax anywhere. Hover may change colour or underline only.
- **Phone first:** check every page at 390 px before desktop. Then check desktop at 1440 and 1920, and do not leave large empty areas.
- **Floating "Book appointment" button:** it is global, rendered in `layout.tsx`. It is hidden on `/book*` and `/auth*` and for the owner. Pages must not render their own copy.
- **Slot machine:** the home page hero (`src/components/slot-machine/**`, `.slot-*` CSS) is finished. Do not change it.

## Tokens

Theme tokens are `--primary`, `--accent` (champagne/gold), `--background`, `--foreground`, `--muted-foreground`, `--card`, `--border`, `--secondary` and `--ring`. They are set per theme in `globals.css`.

The derived tokens below are in `:root` and are computed from the theme, so they follow every theme:

| Token | Use |
| --- | --- |
| `--band-dark`, `--band-dark-deep`, `--band-dark-surface` | Dark band background and the cards on it |
| `--band-dark-fg`, `--band-dark-muted` | Text on dark bands |
| `--accent-on-dark`, `--accent-on-light` | Kickers and fine accents on each band |
| `--hairline-light`, `--hairline-dark` | 1 px rules and card borders |
| `--band-tint` | The soft "tint" band |
| `--band-pad`, `--band-gutter` | Vertical band padding and side gutter |

Inside `.band-dark`, the semantic tokens (`--background`, `--foreground`, `--card`, `--muted-foreground`, `--secondary`, `--border`) are **re-mapped**. That means `text-foreground`, `text-muted-foreground`, `bg-card` and `border-border` work on both band types without special cases. Do not hard-code colours. Use `color-mix()` on the tokens if a shade is missing.

## Components (`src/components/site/`)

- **`<Band tone="light" | "tint" | "dark">`** is a full-width section with a `.band-inner` container (max 1320 px, with gutter). Alternate the tones down the page, for example dark → light → dark. Pass `innerClassName` to control the inner layout.
- **`<SectionIntro kicker title lead action as size>`** is the standard section opening: kicker, `.display` headline, and an optional sentence and action. On desktop the sentence and action sit to the right of the headline. Use `as="h1"` for the page's first section. On phones it is centred, like every section header (kicker, title, short lead, arrow link); lists, prices and long text stay left-aligned. A band that only repeats the page title is hidden on phones, since the phone header already shows it. Prices use sans with lining figures (Cormorant's old-style digits bounce). Arrow links are inline (`Label <span aria-hidden>&rarr;</span>`), so the underline runs under the arrow too.
- **`<Ticker items label>`** is the endless italic word strip. No pause button (owner decision); reduced-motion users get a still row. Add `className="ticker-dark"` on dark bands.
- **`<SiteFooter>`** is global. It is a dark band holding the wordmark, Explore links, Find Gabs, Follow and ©. Pages do not add their own footer.
- **`<GlobalBookCta>`** is global. It is the floating Book button.

## CSS classes (from `globals.css`)

`.kicker`, `.display` (with `em`), `.display-md`, `.lead` (max 44ch), `.section-intro`, `.section-intro-aside`, `.rule`, `.band*`, `.ticker*` and `.site-footer*`. Use these together with Tailwind utilities.

**Page agents must not edit `globals.css`.** If you need custom CSS, create `src/styles/<area>.css`, import it from your page or component, write plain CSS that uses only the tokens above, and prefix every class with your area (for example `.svc-`, `.gal-`).

## Motion

The owner approved a "bold editorial" style:

- **Headlines:** band headlines rise from behind a mask, then a light sweeps once across the `<em>` word.
- **Supporting text:** kickers, leads and actions rise a beat later.
- **Photos and lists:** they fade and rise. There are no curtain wipes, zooms, scroll parallax or drifting glows.
- **Gallery:** tiles glide to their new places when a filter changes.
- **Lightbox:** a tapped photo morphs into the lightbox.
- **Pages:** pages cross-fade while the header and bottom bar hold still.
- **Phones:** the same moments, shorter and quicker, using only opacity and movement (no masks), and they start just before an element scrolls into view. Once something is in, it stays (no replay).

The engine is `src/components/motion/motion-script.tsx`. It is an inline script that runs before hydration and animates with the Web Animations API, so it adds no attributes to React's DOM.

- **Automatic targets:** `.band .kicker`, `.band .display`, `.band .lead`, `.band .section-intro-aside` and `.band img`.
- **Opt in:** use `data-reveal="up|rise|fade|scale"` on an element (for example a photo frame, so the frame and photo rise together), or `data-reveal-children` on a list to stagger its items. Anything inside a reveal host moves with that host.
- **Opt out:** use `data-reveal-off` on a subtree that animates itself. Dialogs and the slot machine are skipped.
- **Replay (desktop only):** headlines, kickers, leads and intros hide again once the visitor scrolls back up past them, then replay on the way down. Everything else animates once.
- **Phones:** only `<main>` scrolls, so targets inside it are watched with `<main>` as the observer root. Streamed content is re-routed to the right observer when it moves into `<main>`.
- **Page cross-fades:** handled by `src/components/motion/route-transitions.tsx` (View Transitions), with styles in `src/styles/motion.css`. Skipped on iOS swipe-back, which animates the page itself.
- **Reduced motion:** with reduced motion on, or with no JavaScript, nothing is hidden or animated.

## Navigation

The navigation is defined in `src/lib/nav.ts`.

- **Desktop header:** Home, Gallery, Services & Pricing, Cuticle Oil and About, plus Sign in and a primary **Book** button. The owner sees Calendar instead of Book.
- **Phone bottom bar:** Home, Gallery, Book, Prices and Oil. About is reached from the footer.

## Page notes

| Page | Direction |
| --- | --- |
| Home `/` | Bands alternate light and dark (owner rule; the footer is dark, so the last band is light): the light slot machine hero, the dark holiday tree (Christmas only), the dark ticker strip, a light prices preview (names and prices, link to `/services`), a dark featured-work band (large photos, link to `/gallery`), dark reviews (hidden until real quotes exist; see the log), and the tinted About teaser. |
| Gallery `/gallery` | New page holding every portfolio photo, with style filters (chips) and the existing lightbox. It uses a dark band so the photos glow. |
| Services `/services` | Names and prices up front, grouped (base sets, then finishes and add-ons), with dotted leaders. Only short notes are allowed (e.g. "Square sets only"). Owner inline editing must keep working. |
| Cuticle Oil `/cuticle-oil` | A product-page feel: a large photo slot (a real photo is coming), the price, one sentence, and the sale state. No empty desktop space. Owner editor and sale popup keep working. |
| Book `/book` | **Signed out:** a light hero (bands alternate under the dark header) with a headline, one line, Sign in / Create account buttons, and two in-season photos that open the lightbox. **Signed in:** the calendar, restyled to the bands and tokens. All booking logic and the slot-set card stay as they are. |
| Auth `/auth/*` | Restyled to match: a band, a display headline and a compact form. Turnstile must keep working. |
| About `/about` | The only page with paragraphs. Restyle it with bands and a large portrait. No tilt. |
| Owner pages | `/clients`, `/photos`, `/analytics`, `/settings` and `/loyalty` get a light restyle only: headline style, bands and spacing. Nothing functional changes. |

## Acceptance checklist (per page)

- [ ] 390 × 844 phone: nothing overflows sideways, tap targets are at least 44 px, the bottom bar does not cover content, and the footer is reachable.
- [ ] 1440 × 900 and 1920 × 1080: the layout fills the width with no large empty blocks, and the headline sits beside its sentence and action.
- [ ] Copy follows the owner rules above: no paragraphs, no buzzwords, no section numbers.
- [ ] Dark and light bands alternate, and the `em` accent word is present in display headlines.
- [ ] Cherry Studio looks right. Pearl and Flower still read correctly (contrast, nothing invisible).
- [ ] With reduced motion, nothing animates on its own.
- [ ] Every existing feature on the page still works (owner editing, booking, sign-in, lightbox, sale popup).
- [ ] `npm run lint`, `npx tsc --noEmit` and `npm test` pass.
