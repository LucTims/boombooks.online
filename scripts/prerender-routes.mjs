import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.join(DIST_DIR, '_pages');
const BASE_URL = 'https://www.boombooks.online';

const PAGES = [
  {
    slug: 'batisseurs',
    title: 'Bâtisseurs · BoomBooks',
    desc: 'Entrepreneurs, grandes fortunes africaines, stratégies de création de richesse, investissement BRVM et secteurs porteurs sur BoomBooks.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">Bâtisseurs</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Portraits d’entrepreneurs africains, classements des grandes fortunes, analyses de secteurs porteurs et stratégies concrètes d’investissement à la BRVM.</p>
        <nav aria-label="Rubriques BoomBooks" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/histoire">Histoire</a> · <a href="/boutique">Boutique</a> · <a href="/plateformes">Plateformes</a> · <a href="/methode-pggi">Test PGGI</a>
        </nav>
      </main>`,
  },
  {
    slug: 'histoire',
    title: 'Histoire · BoomBooks',
    desc: 'Empires économiques, institutions financières africaines et récits des grands patrimoines à travers l’histoire sur BoomBooks.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">Histoire</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Empires économiques africains, genèse de la BRVM, parcours de pionniers industriels et enseignements concrets tirés de l’histoire économique.</p>
        <nav aria-label="Rubriques BoomBooks" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/batisseurs">Bâtisseurs</a> · <a href="/livres">Livres</a> · <a href="/boutique">Boutique</a> · <a href="/plateformes">Plateformes</a> · <a href="/methode-pggi">Test PGGI</a>
        </nav>
      </main>`,
  },
  {
    slug: 'livres',
    title: 'Livres & Résumés · BoomBooks',
    desc: 'Résumés et leçons essentielles des livres incontournables sur la finance personnelle, la discipline et la réussite selon BoomBooks.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">Livres &amp; Résumés</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Résumés clairs et leçons pratiques tirés des meilleurs livres sur l’argent, la discipline, l’entrepreneuriat et la psychologie de la réussite.</p>
        <nav aria-label="Rubriques BoomBooks" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/batisseurs">Bâtisseurs</a> · <a href="/histoire">Histoire</a> · <a href="/boutique">Boutique</a> · <a href="/plateformes">Plateformes</a> · <a href="/methode-pggi">Test PGGI</a>
        </nav>
      </main>`,
  },
  {
    slug: 'boutique',
    title: 'Boutique & Services · BoomBooks',
    desc: 'Livres phares BoomBooks (En route vers la liberté financière, Guide complet BRVM), formation vidéo BRVM, abonnements et Le Cabinet BoomBooks sur boombooks.shop.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">Boutique &amp; Services BoomBooks</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Accédez à plus de 1 000 livres numériques, nos guides pratiques BRVM et liberté financière (655 FCFA), la formation vidéo BRVM et Le Cabinet BoomBooks sur boombooks.shop (paiement Mobile Money dans 25 pays africains).</p>
        <p><a href="https://boombooks.shop">Accéder à la librairie boombooks.shop</a></p>
        <nav aria-label="Rubriques BoomBooks" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/batisseurs">Bâtisseurs</a> · <a href="/histoire">Histoire</a> · <a href="/plateformes">Plateformes</a> · <a href="/methode-pggi">Test PGGI</a>
        </nav>
      </main>`,
  },
  {
    slug: 'plateformes',
    title: 'Plateformes & Contact · BoomBooks',
    desc: 'Retrouvez BoomBooks sur boombooks.shop, WhatsApp (+237 674 246 355), TikTok (@boombooks2), Facebook (@boombooks5) et contactez la rédaction.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">Nos Plateformes &amp; Contact</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Librairie boombooks.shop, WhatsApp officiel (+237 674 246 355), TikTok (@boombooks2), Facebook (@boombooks5) et rédaction (www.boombooks1@gmail.com).</p>
        <nav aria-label="Rubriques BoomBooks" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/batisseurs">Bâtisseurs</a> · <a href="/histoire">Histoire</a> · <a href="/boutique">Boutique</a> · <a href="/methode-pggi">Test PGGI</a>
        </nav>
      </main>`,
  },
  {
    slug: 'methode-pggi',
    title: 'Méthode PGGI (Penser, Gagner, Gérer, Investir) · BoomBooks',
    desc: 'Découvrez la Méthode PGGI en 4 étapes conçue pour l’Afrique francophone et passez votre test financier gratuit en 2 minutes.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:32px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
        </header>
        <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">La Méthode PGGI : Penser, Gagner, Gérer, Investir</h1>
        <p style="color:#5A5A5A;margin:0 0 20px;">Le parcours en 4 étapes conçu par BoomBooks pour structurer ses finances en FCFA et investir sereinement à la BRVM.</p>
        <p><a href="/test-pggi">Faire mon Test PGGI gratuit (7 questions)</a></p>
      </main>`,
  },
  {
    slug: 'test-pggi',
    title: 'Test PGGI gratuit (7 questions) · BoomBooks',
    desc: 'Répondez à 7 questions en 2 minutes et découvrez votre étape actuelle dans la Méthode PGGI (Penser, Gagner, Gérer, Investir) avec le premier pas à faire dès aujourd’hui.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#0B0F14;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:28px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
          <p style="font-style:italic;color:#E41E3F;margin:2px 0 0;">L’antidote de l’ignorance</p>
        </header>
        <h1 style="font-size:32px;line-height:1.2;margin:0 0 14px;">Test PGGI gratuit : découvrez votre étape vers la liberté financière</h1>
        <p style="color:#475569;margin:0 0 20px;">Répondez à 7 questions simples (environ 2 minutes, 100 % gratuit) pour savoir où vous vous situez parmi les 4 étapes de la <strong>Méthode PGGI</strong> et obtenir votre prochain pas concret dès aujourd’hui :</p>
        <ol style="padding-left:20px;margin:0 0 24px;">
          <li><strong>Étape 1 · Penser</strong> : bâtir une discipline financière solide grâce à la lecture.</li>
          <li><strong>Étape 2 · Gagner</strong> : développer des compétences rentables et augmenter ses revenus.</li>
          <li><strong>Étape 3 · Gérer</strong> : maîtriser son budget en FCFA et constituer son épargne de sécurité.</li>
          <li><strong>Étape 4 · Investir</strong> : comprendre la Bourse régionale (BRVM) et faire travailler son argent sur le long terme.</li>
        </ol>
        <p style="color:#475569;">Conçu pour l’Afrique francophone (Cameroun, Côte d’Ivoire, Sénégal, Bénin, Burkina Faso, Togo, Mali et diaspora).</p>
        <nav aria-label="Liens utiles" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil BoomBooks</a> · <a href="/faq">FAQ</a> · <a href="/contact">Contact</a> · <a href="https://www.boombooks.shop/">Boutique BoomBooks</a>
        </nav>
      </main>`,
  },
  {
    slug: 'faq',
    title: 'FAQ - Questions fréquentes · BoomBooks',
    desc: 'Toutes les réponses aux questions fréquentes sur BoomBooks, la Méthode PGGI, les paiements Mobile Money et l’accès aux livres numériques.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#0B0F14;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:28px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
          <p style="font-style:italic;color:#E41E3F;margin:2px 0 0;">L’antidote de l’ignorance</p>
        </header>
        <h1 style="font-size:32px;line-height:1.2;margin:0 0 18px;">Foire Aux Questions · BoomBooks</h1>
        <h2 style="font-size:20px;margin:20px 0 8px;">Qu’est-ce que BoomBooks et la Méthode PGGI ?</h2>
        <p>BoomBooks est une plateforme d’éducation financière et une librairie numérique dédiée à l’Afrique francophone. La Méthode PGGI (Penser, Gagner, Gérer, Investir) guide chaque lecteur en 4 étapes concrètes.</p>
        <h2 style="font-size:20px;margin:20px 0 8px;">Dans quels pays BoomBooks est-il disponible ?</h2>
        <p>BoomBooks accepte les paiements Mobile Money (MTN MoMo, Orange Money, Moov, Wave) et carte bancaire dans 25 pays africains : Cameroun, Côte d’Ivoire, Sénégal, Bénin, Togo, Burkina Faso, Mali, Niger, Gabon, Congo, RDC et diaspora.</p>
        <h2 style="font-size:20px;margin:20px 0 8px;">Quels formats de livres sont proposés ?</h2>
        <p>Nos livres numériques sont disponibles aux formats PDF et EPUB, lisibles immédiatement sur smartphone, tablette ou ordinateur.</p>
        <nav aria-label="Liens utiles" style="margin-top:28px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/test-pggi">Test PGGI gratuit</a> · <a href="/contact">Contact</a>
        </nav>
      </main>`,
  },
  {
    slug: 'contact',
    title: 'Nous contacter · BoomBooks',
    desc: 'Contactez l’équipe BoomBooks à Douala (Cameroun) par email ou WhatsApp pour toute question sur la Méthode PGGI ou nos livres numériques.',
    html: `
      <main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#0B0F14;line-height:1.65;">
        <header style="margin-bottom:28px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:28px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
          <p style="font-style:italic;color:#E41E3F;margin:2px 0 0;">L’antidote de l’ignorance</p>
        </header>
        <h1 style="font-size:32px;line-height:1.2;margin:0 0 14px;">Contacter l’équipe BoomBooks</h1>
        <p>Pour toute question sur la Méthode PGGI, votre test gratuit ou vos livres numériques :</p>
        <ul style="padding-left:20px;margin:16px 0;">
          <li>Email : <a href="mailto:www.boombooks1@gmail.com">www.boombooks1@gmail.com</a></li>
          <li>WhatsApp : +237 6 74 24 63 55</li>
          <li>Siège : Douala, Cameroun</li>
        </ul>
        <nav aria-label="Liens utiles" style="margin-top:24px;font-size:14px;">
          <a href="/">Accueil</a> · <a href="/test-pggi">Test PGGI gratuit</a> · <a href="/faq">FAQ</a>
        </nav>
      </main>`,
  },
  {
    slug: 'privacy',
    title: 'Politique de confidentialité · BoomBooks',
    desc: 'Politique de confidentialité et protection des données personnelles sur BoomBooks.',
    html: `<main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;"><h1>Politique de confidentialité · BoomBooks</h1><p>Informations sur la collecte et la protection des données personnelles sur boombooks.online.</p><p><a href="/">Retour à l’accueil</a></p></main>`,
  },
  {
    slug: 'terms',
    title: 'Conditions générales · BoomBooks',
    desc: 'Conditions générales d’utilisation et de vente de BoomBooks.',
    html: `<main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;"><h1>Conditions générales · BoomBooks</h1><p>Conditions générales d’utilisation et de vente de la plateforme BoomBooks.</p><p><a href="/">Retour à l’accueil</a></p></main>`,
  },
  {
    slug: 'cookies',
    title: 'Politique des cookies · BoomBooks',
    desc: 'Informations sur l’utilisation des cookies sur BoomBooks.',
    html: `<main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;"><h1>Politique des cookies · BoomBooks</h1><p>Informations sur l’utilisation des cookies sur boombooks.online.</p><p><a href="/">Retour à l’accueil</a></p></main>`,
  },
  {
    slug: 'legal',
    title: 'Mentions légales · BoomBooks',
    desc: 'Mentions légales du site BoomBooks.',
    html: `<main style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Plus Jakarta Sans',sans-serif;"><h1>Mentions légales · BoomBooks</h1><p>Éditeur : BoomBooks, Douala, Cameroun. Contact : www.boombooks1@gmail.com.</p><p><a href="/">Retour à l’accueil</a></p></main>`,
  },
];

function escapeAttr(str) {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

const template = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const page of PAGES) {
  const url = `${BASE_URL}/${page.slug}`;
  let out = template;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${page.title}</title>`);
  out = out.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeAttr(page.desc)}" />`
  );
  out = out.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${url}" />`
  );
  out = out.replace(
    /<meta property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${url}" />`
  );
  out = out.replace(
    /<meta property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeAttr(page.title)}" />`
  );
  out = out.replace(
    /<meta property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeAttr(page.desc)}" />`
  );
  out = out.replace(
    /<meta name="twitter:url"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:url" content="${url}" />`
  );
  out = out.replace(
    /<meta name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeAttr(page.title)}" />`
  );
  out = out.replace(
    /<meta name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeAttr(page.desc)}" />`
  );
  out = out.replace(
    /<div id="root">[\s\S]*?<\/div>(?=\s*(?:<script|<\/body>))/,
    `<div id="root">${page.html.replace('<main ', '<main class="bbm-ssr-fallback" ')}\n    </div>`
  );

  fs.writeFileSync(path.join(OUT_DIR, `${page.slug}.html`), out, 'utf8');
}

console.log(`Prerendered ${PAGES.length} public SEO pages in dist/_pages/`);
