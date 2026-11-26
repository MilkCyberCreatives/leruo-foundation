import { copyFile, writeFile } from 'node:fs/promises';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd());
const { absoluteUrl: siteUrl, getSitemapEntries: entries } = await import('../src/lib/seo.js');

const robots = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /api/',
  '',
  `Sitemap: ${siteUrl('/sitemap.xml')}`,
  '',
].join('\n');

const escapeXml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const urls = entries().map(({ pathname, changeFrequency, priority }) => `  <url>
    <loc>${escapeXml(siteUrl(pathname))}</loc>
    <changefreq>${changeFrequency}</changefreq>
    <priority>${priority}</priority>
  </url>`).join('\n');

await Promise.all([
  copyFile('deploy/.htaccess', 'out/.htaccess'),
  writeFile('out/robots.txt', robots),
  writeFile('out/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`),
]);
