# SolarPilot balanced mobile UX update

## Included changes
- Reordered the homepage to show the trust strip before the installer marketplace.
- Removed the second, redundant professional-card section that duplicated the installer marketplace and linked to generic email addresses.
- Connected the existing `Find Installers` navigation target to the marketplace section.
- Added a mobile-only fixed quick-navigation bar: Home, Explore, Calculator, Partner.
- Reduced mobile spacing and typography in the hero, service cards, calculator, how-it-works section, partner CTA and footer.
- Changed mobile installer listings into a horizontally swipeable card row with compact card content.
- Kept installer search, city/PIN filtering, category filtering, profile dialog and enquiry form state/validation.
- Replaced the Vite starter global CSS that constrained `#root` and enabled automatic dark-mode colors.
- Added accessible labels to the mobile menu button and a reduced-motion preference.

## Important current limitations (unchanged)
- Installer entries in `src/Data/Installers.ts` are sample/demo profiles.
- The enquiry form is front-end demonstration only. It logs to the browser console and does not send or save enquiries to a backend.
- The solar calculator is illustrative, not a verified engineering quote or guaranteed savings estimate.

## Files changed
- `src/App.tsx`
- `src/App.css`
- `src/index.css`
- `src/Components/Installermarketplace.tsx`
- `src/Components/Installermarketplace.css`

## Validation
Source-level structure checks passed. A full Vite/TypeScript build was not run because dependencies could not be installed in this environment.
