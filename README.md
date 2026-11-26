# Leruo Foundation Website

Official website codebase for Leruo Foundation.

## Stack

- Next.js 16 (Pages Router)
- React 19
- Tailwind CSS 4
- Framer Motion
- React Icons
- Apache on cPanel (static Next.js export)

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Quality checks

```bash
npm run lint
npm run build
```

## Key routes

- `/` - Home
- `/about` - About
- `/youthpreneurs` - Youthpreneurs Programme
- `/brandingcircle` - Branding Chief Executive Circle SA
- `/womenceo` - Women CEOs Network
- `/graduation-2026` - Changemakers Graduation 2026 digital programme
- `/eventgallery` - Event Gallery
- `/becomesponsor` - Become a Sponsor
- `/contact` - Contact
- `/robots.txt` - Search crawler directives
- `/sitemap.xml` - XML sitemap
- `/llms.txt` - AI-readable site guidance

## Environment variables

Optional public variables used by the SEO layer:

- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
- `NEXT_PUBLIC_BING_SITE_VERIFICATION`
- `NEXT_PUBLIC_YANDEX_SITE_VERIFICATION`
- `NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION`

Do not commit secrets to the repository.

## Production deployment

GitHub holds the source and public assets. Run `npm ci`, `npm run lint` and
`npm run build` with Node.js 22 to produce `out/`. Deploy the contents of
`out/`, including `.htaccess`, to the cPanel domain's document root.
Keep the source, configuration secrets and deployment archives outside the web root.
Successful GitHub Actions runs for `main` also publish a `leruo-cpanel` artifact
containing an upload-ready ZIP. Upload the inner `leruo-cpanel.zip` to the cPanel
home directory and extract its contents into `public_html`.

Run `npm run test:e2e -- https://leruofoundation.org` after deploying.
The contact form submits to Web3Forms. Maps, YouTube and Google Drive links
continue to use their external services.
