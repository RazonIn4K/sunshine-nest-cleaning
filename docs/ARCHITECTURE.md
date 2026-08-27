# Architecture

This repository's system map is an [Archify](https://tt-a1i.github.io/archify/) specification.

- Spec: `docs/archify/sunshine-nest-architecture.json`
- Type: architecture (showcase)
- Captured: 2026-08-27

## Summary

Sunshine Nest Cleaning is a pure HTML/CSS/JS static site served by Netlify from `public/` with no build step or API routes. The quote form posts via `data-netlify=true` to Netlify Forms and redirects to `/thank-you.html`. Security headers are configured in `netlify.toml`, including `X-Frame-Options DENY`, `nosniff`, `Referrer-Policy`, and `Permissions-Policy`, with no cookies, analytics, or authentication.

## Regenerate the interactive HTML

Do not commit the generated HTML (~700KB).

```bash
npx -y skills add tt-a1i/archify --skill archify --agent cursor --global --copy --yes
node bin/archify.mjs deliver architecture docs/archify/sunshine-nest-architecture.json /tmp/sunshine-nest.html --quality showcase
```
