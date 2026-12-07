import { afterEach, describe, it, expect, vi } from 'vitest';
import { esNoticiaRelevante, limpiarHtml, scrapearFeed } from './rss-prensa';

describe('Filtro de idioma y relevancia en rss-prensa', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('acepta noticias relevantes en español de medios chilenos', () => {
    expect(
      esNoticiaRelevante(
        'Rabat decía tener las manos atadas, pero Justicia rechazó 22 rebajas tras su giro de criterio',
        'El ministro Rabat declaró ante la Cámara que no podía revertir las rebajas aprobadas por las comisiones.',
        'https://www.elciudadano.com/actualidad/rabat-decia-tener-las-manos-atadas/'
      )
    ).toBe(true);

    expect(
      esNoticiaRelevante(
        'Kast acordó con los camioneros y desactivó el paro en Chile: importante baja del diésel',
        'Kast acordó con los camioneros y desactivó el paro en Chile',
        'https://www.losandes.com.ar/mundo/kast-acordo/'
      )
    ).toBe(true);
  });

  it('descarta traducciones en inglés y alemán de El Ciudadano u otros feeds', () => {
    expect(
      esNoticiaRelevante(
        'Minister Fernando Rabat behauptet, er sei machtlos, doch das Justizministerium wies 22 Strafmilderungen nach Kursänderung zurück',
        'Originalbeitrag: Rabat decía tener las manos atadas Der Justizminister, Fernando Rabat, erklärte vor der Abgeordnetenkammer...',
        'https://www.elciudadano.com/de/minister-fernando-rabat-behauptet/'
      )
    ).toBe(false);

    expect(
      esNoticiaRelevante(
        'Justice Minister Claims Constraints Amid Rejection of 22 Sentence Reductions After Policy Shift',
        'Original article: Rabat decía tener las manos atadas Justice Minister Fernando Rabat told the Chamber of Deputies that he felt handcuffed.',
        'https://www.elciudadano.com/en/justice-minister-claims-constraints/'
      )
    ).toBe(false);

    // Incluso si la URL no tiene /en/ ni dice "Original article:", el texto en inglés debe descartarse
    expect(
      esNoticiaRelevante(
        'Justice Minister Claims Constraints Amid Rejection of 22 Sentence Reductions',
        'Justice Minister Fernando Rabat told the Chamber of Deputies that his ministry could not oppose the sentence reductions.',
        'https://example.com/news/rabat-story'
      )
    ).toBe(false);
  });

  it('decodifica entidades HTML numéricas y tipográficas en limpiarHtml', () => {
    expect(
      limpiarHtml('Rebajas aprobadas [&#8230;] &ldquo;doctrina Rabat&rdquo; &amp; fallo&#8217;s')
    ).toBe('Rebajas aprobadas […] "doctrina Rabat" & fallo\'s');
  });

  it('parsea feeds tipo Google News con más de 200 entidades XML estándar en sus descripciones', async () => {
    const itemsXml = Array.from({ length: 100 }, (_, i) => {
      const idx = i + 1;
      return `    <item>
      <title>Kast aborda reforma política número ${idx} - Diario Chile ${idx}</title>
      <link>https://news.google.com/rss/articles/item-${idx}?hl=es-419&amp;gl=CL</link>
      <pubDate>Mon, 07 Dec 2026 12:00:00 GMT</pubDate>
      <description>&lt;a href=&quot;https://news.google.com/rss/articles/item-${idx}&quot; target=&quot;_blank&quot;&gt;Kast aborda reforma política número ${idx}&lt;/a&gt;&amp;nbsp;&amp;nbsp;&lt;font color=&quot;#6f6f6f&quot;&gt;Diario Chile ${idx}&lt;/font&gt;</description>
      <source url="https://www.diariochile.cl">Diario Chile ${idx}</source>
    </item>`;
    }).join('\n');

    const xmlGoogleNews = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Jose Antonio Kast - Google Noticias</title>
${itemsXml}
  </channel>
</rss>`;

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(xmlGoogleNews, { status: 200 }))
    );

    const noticias = await scrapearFeed({
      nombre: 'Google Noticias CL (Kast)',
      url: 'https://news.google.com/rss/search?q=Jose+Antonio+Kast&hl=es-419&gl=CL&ceid=CL:es-419',
      esGoogleNews: true,
    });

    expect(noticias).toHaveLength(100);
    expect(noticias[0]?.titulo).toBe('Kast aborda reforma política número 1');
    expect(noticias[0]?.medio).toBe('Diario Chile 1');
  });
});
