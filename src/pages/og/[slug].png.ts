import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { formatMinutes } from '../../lib/taxonomy';
import { fToC, localizeTemps } from '../../lib/units';

const frauncesFont = readFileSync(
  resolve(process.cwd(), 'node_modules/@fontsource/fraunces/files/fraunces-latin-600-normal.woff')
);
const interRegular = readFileSync(
  resolve(process.cwd(), 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff')
);
const interSemiBold = readFileSync(
  resolve(process.cwd(), 'node_modules/@fontsource/inter/files/inter-latin-600-normal.woff')
);

export const getStaticPaths: GetStaticPaths = async () => {
  const recipes = await getCollection('recipes');
  return recipes.map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const { data } = props.entry;

  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FAF9F6',
          padding: '56px 64px',
          border: '16px solid #2D4F38',
          fontFamily: 'Inter',
          color: '#1C1917',
        },
        children: [
          {
            type: 'div',
            props: {
              style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', alignItems: 'center', gap: '14px' },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            backgroundColor: '#2D4F38',
                            color: '#FAF9F6',
                            padding: '8px 14px',
                            borderRadius: '6px',
                            fontSize: '18px',
                            fontWeight: 600,
                          },
                          children: 'FIELD & EMBER',
                        },
                      },
                      {
                        type: 'span',
                        props: {
                          style: {
                            fontSize: '18px',
                            color: '#57534E',
                            textTransform: 'uppercase',
                            letterSpacing: '0.12em',
                          },
                          children: `${data.species} · ${data.cut}`,
                        },
                      },
                    ],
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      backgroundColor: '#FEF3E7',
                      color: '#B45309',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '18px',
                      fontWeight: 600,
                    },
                    children: data.environment,
                  },
                },
              ],
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '18px' },
              children: [
                {
                  type: 'h1',
                  props: {
                    style: {
                      fontFamily: 'Fraunces',
                      fontSize: '60px',
                      lineHeight: 1.1,
                      fontWeight: 600,
                      margin: 0,
                      color: '#1C1917',
                    },
                    children: data.title,
                  },
                },
                {
                  type: 'p',
                  props: {
                    style: {
                      fontSize: '24px',
                      lineHeight: 1.45,
                      color: '#57534E',
                      margin: 0,
                    },
                    children: localizeTemps(data.description, 'metric'),
                  },
                },
              ],
            },
          },
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '2px solid #E7E5E4',
                paddingTop: '24px',
                fontSize: '22px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', gap: '40px' },
                    children: [
                      {
                        type: 'span',
                        props: {
                          style: { fontWeight: 600, color: '#2D4F38' },
                          children: `Pull ${fToC(data.pullTempF)}°C / Target ${fToC(data.targetTempF)}°C`,
                        },
                      },
                      {
                        type: 'span',
                        props: {
                          style: { color: '#1C1917' },
                          children: `Time: ${formatMinutes(data.prepTime + data.cookTime)}`,
                        },
                      },
                      {
                        type: 'span',
                        props: {
                          style: { color: '#57534E' },
                          children: data.primaryHeat,
                        },
                      },
                    ],
                  },
                },
                {
                  type: 'span',
                  props: {
                    style: { color: '#57534E', fontSize: '20px' },
                    children: 'Canada · mywildgame.com',
                  },
                },
              ],
            },
          },
        ],
      },
    } as any,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Fraunces', data: frauncesFont, weight: 600, style: 'normal' },
        { name: 'Inter', data: interRegular, weight: 400, style: 'normal' },
        { name: 'Inter', data: interSemiBold, weight: 600, style: 'normal' },
      ],
    }
  );

  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } });
  const pngBuffer = resvg.render().asPng();

  return new Response(new Uint8Array(pngBuffer), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=604800, immutable',
    },
  });
};
