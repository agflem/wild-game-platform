import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ site }) => {
  const siteUrl = (site?.toString() || 'https://mywildgame.com').replace(/\/$/, '');
  const recipes = (await getCollection('recipes')).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );

  const items = recipes
    .map((entry) => {
      const { data } = entry;
      const link = `${siteUrl}/recipes/${entry.id}/`;
      return `    <item>
      <title>${escapeXml(data.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${data.pubDate.toUTCString()}</pubDate>
      <category>${escapeXml(data.species)}</category>
      <description>${escapeXml(
        `${data.description} (${data.species} · ${data.cut} · Pull ${data.pullTempF}°F · ${data.environment})`
      )}</description>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Field &amp; Ember — Wild Game Recipe Platform</title>
    <link>${siteUrl}/</link>
    <description>Butchery-informed wild game recipes engineered for open-flame campfires and modern kitchens.</description>
    <language>en-us</language>
    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml" />
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
