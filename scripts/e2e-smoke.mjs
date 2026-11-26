const baseUrl = new URL(process.argv[2] || 'http://127.0.0.1').origin;

async function fetchRoute(path, options = {}) {
const response = await fetch(`${baseUrl}${path}`, options);
return {
  response,
  body: await response.text(),
};
}

async function assertRoute(path, expectedType, requiredText = []) {
const { response, body } = await fetchRoute(path);
if (!response.ok) {
  throw new Error(`${path} returned HTTP ${response.status}`);
}

const contentType = response.headers.get('content-type') || '';
if (!contentType.includes(expectedType)) {
  throw new Error(`${path} returned unexpected content type: ${contentType}`);
}

for (const expected of requiredText) {
  if (!body.includes(expected)) {
    throw new Error(`${path} is missing expected content: ${expected}`);
  }
}

return body;
}

function countMatches(body, pattern) {
return (body.match(pattern) || []).length;
}

function assertMetadata(path, body, { noindex = false } = {}) {
if (!/<title[^>]*>.+?<\/title>/i.test(body)) {
  throw new Error(`${path} is missing a title`);
}
if (!/<meta[^>]+name=["']description["'][^>]+content=["'][^"']+["']/i.test(body)) {
  throw new Error(`${path} is missing a meta description`);
}

const canonicalPath = path === '/' ? '' : path;
const canonical = `https://leruofoundation.org${canonicalPath}`;
if (!body.includes(`rel="canonical" href="${canonical}"`)) {
  throw new Error(`${path} has an unexpected canonical URL`);
}

const h1Count = countMatches(body, /<h1\b/gi);
if (h1Count !== 1) {
  throw new Error(`${path} should render exactly one H1 but rendered ${h1Count}`);
}

const expectedRobots = noindex ? 'noindex,follow' : 'index,follow';
if (!body.includes(`name="robots" content="${expectedRobots}`)) {
  throw new Error(`${path} has unexpected robots metadata`);
}

if (/<meta[^>]+name=["']keywords["']/i.test(body)) {
  throw new Error(`${path} should not emit the obsolete meta keywords tag`);
}
if (/<meta[^>]+name=["'](?:geo\.|ICBM)/i.test(body)) {
  throw new Error(`${path} should not emit obsolete geographic meta tags`);
}
if (/hreflang=/i.test(body)) {
  throw new Error(`${path} should not emit hreflang without a genuine alternate locale URL`);
}
}

function assertSecurityHeaders(response) {
const required = {
  'content-security-policy': "frame-ancestors 'self'",
  'x-frame-options': 'SAMEORIGIN',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(baseUrl.startsWith('https:')
    ? { 'strict-transport-security': 'max-age=31536000' }
    : {}),
};

for (const [name, expected] of Object.entries(required)) {
  const actual = response.headers.get(name);
  if (actual !== expected) {
    throw new Error(`Security header ${name} expected "${expected}" but received "${actual}"`);
  }
}
}

const indexableRoutes = [
'/',
'/about',
'/bankingdetails',
'/becomesponsor',
'/brandingcircle',
'/contact',
'/eventgallery',
'/graduation-2026',
'/privacy',
'/sponsorshippackages',
'/womenceo',
'/youthpreneurs-gallery',
'/youthpreneurs',
];

const noindexRoutes = ['/gallerydrive'];

const pageBodies = new Map();

for (const route of indexableRoutes) {
  const body = await assertRoute(route, 'text/html');
  assertMetadata(route, body);
  pageBodies.set(route, body);
}

for (const route of noindexRoutes) {
  const body = await assertRoute(route, 'text/html');
  assertMetadata(route, body, { noindex: true });
  pageBodies.set(route, body);
}

const { response: homeResponse } = await fetchRoute('/');
assertSecurityHeaders(homeResponse);

const home = pageBodies.get('/');
for (const text of ['Empowering the Next Generation', 'Featured Events', 'Leruo Foundation']) {
  if (!home.includes(text)) throw new Error(`Home page is missing expected content: ${text}`);
}

const graduation = pageBodies.get('/graduation-2026');
for (const text of [
  'Changemakers Incubation Programme',
  'Graduation Ceremony',
  'Three-Course Luncheon',
  'Peppermint Crisp Tart',
  'Congratulations, Class of 2026',
]) {
  if (!graduation.includes(text)) {
    throw new Error(`Graduation programme is missing expected content: ${text}`);
  }
}

const legacy = await fetch(`${baseUrl}/youthpreneurs2025`, { redirect: 'manual' });
if (legacy.status !== 308) {
  throw new Error(`/youthpreneurs2025 should permanently redirect with 308, got ${legacy.status}`);
}
if (!legacy.headers.get('location') || new URL(legacy.headers.get('location'), baseUrl).href !== `${baseUrl}/youthpreneurs`) {
  throw new Error('/youthpreneurs2025 redirects to the wrong destination');
}

const robots = await assertRoute('/robots.txt', 'text/plain', [
  'User-agent: *',
  'Allow: /',
  'Sitemap: https://leruofoundation.org/sitemap.xml',
]);
if (!robots.includes('Disallow: /api/')) {
  throw new Error('robots.txt should keep API routes out of crawler discovery');
}

const sitemap = await assertRoute('/sitemap.xml', 'application/xml', ['<urlset']);
for (const route of indexableRoutes) {
  const expected = route === '/' ? 'https://leruofoundation.org</loc>' : `https://leruofoundation.org${route}</loc>`;
  if (!sitemap.includes(expected)) {
    throw new Error(`Sitemap is missing ${route}`);
  }
}
for (const excluded of ['/gallerydrive', '/youthpreneurs2025']) {
  if (sitemap.includes(`https://leruofoundation.org${excluded}</loc>`)) {
    throw new Error(`Sitemap should not include ${excluded}`);
  }
}
if (sitemap.includes('<lastmod>')) {
  throw new Error('Sitemap contains dynamic lastmod values that can create false freshness signals.');
}

await assertRoute('/site.webmanifest', 'application/manifest+json', ['Leruo Foundation']);
await assertRoute('/llms.txt', 'text/plain', ['Leruo Foundation', 'graduation-2026']);
await assertRoute('/images/leruofoundationicon.png', 'image/png');
const video = await fetch(`${baseUrl}/videos/hero.mp4`, { headers: { Range: 'bytes=0-1023' } });
if (video.status !== 206 || !video.headers.get('content-type')?.includes('video/mp4')) {
  throw new Error('The homepage video does not support MP4 range requests.');
}
await video.arrayBuffer();

const internalLinks = new Set();
for (const body of pageBodies.values()) {
  for (const match of body.matchAll(/href=["'](\/[^"'?#]*)/g)) {
    const href = match[1];
    if (
      href.startsWith('//') ||
    href.startsWith('/_next/') ||
      href.startsWith('/images/') ||
      href.startsWith('/pdfs/') ||
      href === '/site.webmanifest'
    ) {
      continue;
    }
    internalLinks.add(href || '/');
  }
}

for (const href of internalLinks) {
  const response = await fetch(`${baseUrl}${href}`, { redirect: 'manual' });
  if (response.status >= 400) {
    throw new Error(`Internal link ${href} returned HTTP ${response.status}`);
  }
}

console.log(
  `E2E smoke passed: ${pageBodies.size} public pages, SEO metadata, security headers, redirect, discovery files, icon and ${internalLinks.size} internal links are healthy.`,
);
