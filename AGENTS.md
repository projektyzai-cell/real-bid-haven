# Architecture rules

- Use the managed Lovable Google OAuth helper and a public /auth callback; validate same-origin destinations and navigate only after session validation to avoid protected-route callback loops.

- Raw bids are readable only by the bidder, property owner, and admins; public winner badges use the aggregate get_user_stars RPC so badge rendering does not disclose individual bids.
- Matching configuration is admin-readable and trust-score configuration is staff-readable; computation uses privileged backend paths rather than granting every signed-in user access to internal configuration.

- Record blog visits through the public blog server function, then read the persisted counter; the browser must not directly write counters, so all hosts use the same database path and errors are checked.
- Deduplicate effect replays for the currently displayed article, not across separate visits; counters represent page visits rather than unique visitors.
- City SEO landing pages live under /najem/miasto/$city (not /najem/$city, which would conflict with the static /najem/oferty segment); city data, images and SEO copy are centralized in src/lib/cities.ts.
- The city page catalog derives from the dropdown city dictionary through city-catalog.ts; retain explicit SEO copy for existing cities and use neutral residential imagery for cities without their own photograph to avoid misrepresenting landmarks.
- City cards use exact database counts of active, unexpired rental listings with the same city-name filter as city pages; city-offers.ts sorts positive counts descending and uses a mount-time shuffle only for empty cities, avoiding SSR randomness.
- Passport PDF exports use a user-action-loaded React PDF document with local Unicode fonts and vector artwork; passport-presentation.ts shares presentation rules, and only the existing owner view supplies identity names to preserve public/shared privacy boundaries.
- Read shared basic profile labels from profile_directory, which excludes all passport fields; profiles_public is owner/admin-only, and chat passport access uses consent-checked RPCs. This preserves conversation labels without exposing passports.

- The visual theme is defined only by semantic tokens in src/styles.css (surface, emerald, primary, gold families); components use those tokens, and the standalone iframe tools in public/*.html mirror the palette in their own :root variables, so a theme change is made in those places rather than per component.
- Passport facts come from one database view (passport_view, callable only through owner, shared-in-chat and service-role wrappers) and the score from one TypeScript engine (trust-score.ts) run on the server, which stores it; clients never write the score and non-owner views never receive names or social handles, so every surface shows the same numbers.
