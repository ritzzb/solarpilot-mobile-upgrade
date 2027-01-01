# SolarPilot AI brand implementation report

Branch: `feature/solarpilot-brand-identity`, from `main`. Nothing is merged or deployed.

## What changed
- Logo: Interlock (concept 02 on the logo board), two open diamonds in navy and orange. The SVG was redrawn from the board, so it is close to the concept image but not a pixel trace. No trademark search has been done.
- Variants in `public/brand/`: symbol, horizontal and stacked, each in colour, mono, white and on-navy. App icons, maskable icon, favicon and web manifest.
- Colour: navy #0B3C6F, orange #F58220, cloud #F5F8FC. Green #21A179 is kept for savings and success. Text on orange buttons is dark navy because white on this orange is only 2.6:1.
- Type: Plus Jakarta Sans for headings and the wordmark, Inter for the rest.
- Tokens and rules: `App.css` and `design-system/solarpilot/MASTER.md`.

## Pages touched
Header, footer and bottom navigation (new icons), home (new headline, "I want solar" and "I work in solar" entry points), sign-in, and the colours on marketplace, Studio, calculators, quote card, profile and partner pages. Page titles and metadata use "SolarPilot AI".

On phones the home page hides a repeated roof drawing, the card pictures and the four-step summary, which repeats the walkthrough above it. Desktop still shows them.

## Features
No feature was removed and no Supabase, auth or data code was edited.

## Checks
- `npm run build` (includes the TypeScript check): passes.
- `npm run lint`: two warnings in `auth.tsx` and `supabase.ts`.
- 12 tests pass. `npm audit` found no vulnerabilities (run before the changes; no dependency changed).
- 360, 430, 768 and 1280 px: no sideways scrolling on the eight routes or the not-found page.
- Demo sign-in, its empty-name error and the bill calculator work at 360 px.

## Not tested
- Real Supabase sign-in, registration, password reset, enquiries, installer inbox and verification.
- Satellite map tiles (blocked in the test environment), drawing a roof, the 3D view, plan export.
- A real Android phone or its keyboard.

## Security notes
- The browser code accepts only the public key and refuses a secret key. `.env` is ignored by git.
- `supabase/DEPLOY.md` says the five security migrations are applied by hand. Confirm they have been run; this work did not check the live database.

## Left to do
- There is no AI feature in the site yet, including AI quotation. The copy does not claim one beyond the brand name.
- No privacy policy or terms pages exist. Sign-up collects names and phone numbers, so add them before launch.
- The calculator pictures still use the old green and show example rupee figures. Replace or remove them.
- Installer listings are demo profiles, labelled as such, until a real installer is verified.
- Some body copy still says "SolarPilot" without "AI", which reads naturally in sentences.

## Preview
`npm install`, then `npm run dev`. If your host builds branch previews, open the one for this branch.
