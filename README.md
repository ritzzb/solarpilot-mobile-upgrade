# SolarPilot AI

**The Intelligence Behind Solar.** Brand rules: `design-system/solarpilot/MASTER.md`.

React + TypeScript + Vite website for planning solar on rooftops, farms and commercial spaces,
with an installer marketplace. Supabase is used for sign-in.

## Pages (hash routes, no extra router dependency)

| Route | Page |
|---|---|
| `#/` | Home |
| `#/installers` | Installer marketplace (demo listings) |
| `#/studio` | Design Studio: upload a photo, mark the area, see panels and structures |
| `#/calculator` | Illustrative savings calculator |
| `#/partners` | For solar professionals |
| `#/login` | Sign in, sign up, reset password |
| `#/profile` | Profile and saved designs (requires sign-in) |

## Run it

```bash
npm install
cp .env.example .env     # then fill in your own values
npm run dev
npm run build
```

## Supabase and security

- Put only the **public anon key** in `.env`. Never a `service_role` / secret key: every `VITE_`
  value is bundled into the public website code. `supabase.ts` refuses a secret key if one is pasted.
- `.env` is git-ignored. If a real key was ever committed, rotate it in the Supabase dashboard.
- Without keys the site runs in **demo mode**: the profile is stored only in the visitor's browser.
- Profile details (name, phone, city) are stored in Supabase Auth `user_metadata`. **No database
  tables or Row Level Security policies were added or changed.**
- Design Studio photos never leave the browser. They are validated (type, size, file signature),
  redrawn onto a canvas (which removes EXIF/GPS data) and discarded. Saved designs keep only a small
  preview image and the numbers, in `localStorage`.
- Recommended at your host: add security headers (Content-Security-Policy, X-Content-Type-Options,
  Referrer-Policy) and enable email confirmation and leaked-password protection in Supabase Auth.

## Files

- `layout.ts`: the panel layout engine (pure maths, no UI)
- `Studio.tsx` / `Studio.css`: Design Studio screen
- `View3D.tsx` + `scene3d.ts`: 3D view with rotate and sun-time sliders (plain canvas, no 3D library)
- `auth.tsx`, `supabase.ts`, `router.tsx`, `designs.ts`: sign-in, client, routing, saved designs
- `App.tsx` / `App.css`: shell, navigation and the design tokens used everywhere
- `Home.tsx`, `CalculatorPage.tsx`, `Partners.tsx`, `Login.tsx`, `Profile.tsx`: pages
- `Installermarketplace.tsx` / `.css`, `Installers.ts`: installer marketplace (sample data)

## Limits (by design)

Layouts and estimates are indicative. They come from a flat photo and a scale you provide, not a
site survey. Shading, roof strength, wiring and local rules need an on-site check by an installer.
