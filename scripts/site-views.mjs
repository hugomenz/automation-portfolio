import { flagshipPresentation } from '../src/data/presentation.js';
import { escapeHtml, renderPending, renderSource, summaryList } from '../src/lib/case-source.js';

export const origin = 'https://hugomenz.github.io/automation-portfolio';
const repository = 'https://github.com/hugomenz/automation-portfolio';
const siteName = 'Industrial Automation Lab';
const author = { '@type': 'Person', name: 'Hugo Menz', url: 'https://github.com/hugomenz' };

const workflowPath = (workflow) => `lab/${workflow.slug}/`;

function header(prefix) {
  return `<header class="site-header"><div class="shell header-inner">
    <a class="brand" href="${prefix}" aria-label="${siteName}, Startseite"><span class="brand-mark" aria-hidden="true">HM</span><span>${siteName}</span></a>
    <nav aria-label="Hauptnavigation">
      <a href="${prefix}#control-towers">Demos</a>
      <a href="${prefix}#lab">Workflow-Katalog</a>
      <a href="${prefix}#technik">Technik</a>
    </nav>
  </div></header>`;
}

function footer(prefix) {
  return `<footer class="site-footer"><div class="shell footer-inner">
    <p><strong>Hugo Menz</strong> <span>Maschinenbau und Software · Stuttgart</span></p>
    <nav aria-label="Weitere Informationen">
      <a href="${prefix}#lab">Workflow-Katalog</a>
      <a href="${repository}">Quellcode auf GitHub</a>
      <a href="${author.url}">GitHub-Profil</a>
    </nav>
  </div></footer>`;
}

function metadata({ title, description, url, image, structured }) {
  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="robots" content="index,follow">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="de_DE">
    <meta property="og:site_name" content="${siteName}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${url}">
    ${image ? `<meta property="og:image" content="${origin}/assets/evidence/${image.file}">
    <meta property="og:image:alt" content="${escapeHtml(image.alt)}">` : ''}
    <meta name="twitter:card" content="summary">
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...structured }).replaceAll('<', '\\u003c')}</script>`;
}

function homeExample(workflow) {
  const scenario = workflow.scenarios.find((item) => item.id === workflow.controlTower.focusScenario);
  const { orderNumber, items: [item] } = scenario.input;
  const variation = item.unitPrice / item.masterPrice - 1;
  const euros = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });
  const description = flagshipPresentation[workflow.id];

  return `<figure class="sample">
    <figcaption><span>Bestellung ${escapeHtml(orderNumber)}</span><span class="record-id">${escapeHtml(item.sku)}</span></figcaption>
    <div class="sample-body">
      <div class="sample-media"><img src="./assets/evidence/${description.preview}" alt="${escapeHtml(description.alt)}" width="840" height="1188" decoding="async"></div>
      <div class="sample-comparison">
        <h2>Stückpreis im Vergleich</h2>
        ${summaryList([['Kundenbestellung', euros.format(item.unitPrice)], ['Artikelstamm', euros.format(item.masterPrice)]])}
        <p class="sample-outcome"><strong>${percent.format(variation)}</strong> · Prüfung erforderlich</p>
        <a href="./${workflowPath(workflow)}?fall=${scenario.id}">Preisfall öffnen <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </figure>`;
}

export function homeViews(workflows, featured) {
  const url = `${origin}/`;
  const description = 'Hugo Menz zeigt zehn testbare Workflows für den Maschinenbau. Prüfen Sie Bestellungen, Servicefälle und Rechnungen in drei interaktiven Demos mit synthetischen Daten.';
  const mainExample = flagshipPresentation[featured[0].id];

  return {
    'page-metadata': metadata({
      title: `Automatisierung für den Maschinenbau | ${siteName}`, description, url,
      image: { file: featured[0].controlTower.sourceAsset, alt: mainExample.alt },
      structured: {
        '@type': 'CollectionPage', name: 'Automatisierung für den Maschinenbau', description, url, inLanguage: 'de', author,
        mainEntity: {
          '@type': 'ItemList', name: 'Industrielle Automatisierungsworkflows',
          itemListElement: workflows.map((workflow, index) => ({ '@type': 'ListItem', position: index + 1, name: workflow.title, url: url + workflowPath(workflow) })),
        },
      },
    }),
    'site-header': header('./'),
    'site-footer': footer('./'),
    example: homeExample(featured[0]),
    'flagship-list': `<ul class="demo-list" role="list">${featured.map((workflow) => {
      const { area, summary, example } = flagshipPresentation[workflow.id];
      return `<li><article class="demo-row">
        <p class="demo-area">${escapeHtml(area)}</p>
        <div><h3><a href="./${workflowPath(workflow)}">${escapeHtml(workflow.title)} <span aria-hidden="true">→</span></a></h3><p>${escapeHtml(summary)}</p></div>
        <p class="demo-situation">${escapeHtml(example)}</p>
      </article></li>`;
    }).join('')}</ul>`,
    'workflow-catalog': `<ul class="catalog-list" role="list">${workflows.filter(({ polished }) => !polished).map((workflow) => `<li>
      <h3><a href="./${workflowPath(workflow)}">${escapeHtml(workflow.title)} <span aria-hidden="true">→</span></a></h3>
      <p>${escapeHtml(workflow.sourceSystem)}</p>
    </li>`).join('')}</ul>`,
  };
}

function technicalEvidence(workflow) {
  const folder = `${repository}/blob/main`;
  const slug = workflow.slug;
  const canvas = `../../evidence/n8n/${slug}-inspectable-executed.png`;
  const tower = workflow.controlTower;

  return `<div class="technical-grid">
    <div>
      <dl class="summary-list">
        <div><dt>Öffentliche Demo</dt><dd>Lokale Regelprüfung im Browser. Schnittstellen und Schreibzugriffe sind deaktiviert.</dd></div>
        <div><dt>n8n-Nachweis</dt><dd>${tower ? 'Separater Testlauf mit Groq und Supabase in Testkonten. Synthetische Prüfschritte werden dort protokolliert.' : 'Separater Workflow mit deterministischen Regeln und simulierten Schnittstellen.'}</dd></div>
        <div><dt>Führendes System</dt><dd>${escapeHtml(workflow.systemOfRecord)}</dd></div>
      </dl>
      ${tower ? `<h3>Agenten im Testworkflow</h3><ul class="technical-list">${tower.agents.map((agent) => `<li lang="en">${escapeHtml(agent)}</li>`).join('')}</ul>` : ''}
      <ul class="technical-list">
        <li><a href="${folder}/workflows/${slug}/README.md">Workflow-Dokumentation und Testdaten</a></li>
        <li><a href="${folder}/workflows/${slug}/N8N_RUNBOOK.md">Anleitung für den n8n-Testlauf</a></li>
        <li><a href="${folder}/n8n/workflows/${slug}.workflow.json">Deaktivierter n8n-Export</a></li>
        <li><a href="${folder}/docs/diagrams/${slug}.svg">Ablaufdiagramm</a></li>
        ${tower ? `<li><a href="../../evidence/n8n/${slug}-error-handling-detail.png">Screenshot der Fehlerbehandlung</a></li>
        <li><a href="${folder}/content/linkedin/${slug}/assets/demo-30s.mp4">Video des früheren Testlaufs</a></li>` : ''}
      </ul>
    </div>
    <figure class="canvas"><a href="${canvas}"><img id="n8n-canvas-image" src="${canvas}" alt="Ausgeführter n8n-Testworkflow für ${escapeHtml(workflow.title)}" width="1280" height="720" loading="lazy" decoding="async"><span>n8n-Testlauf in Originalgröße öffnen</span></a>
    <figcaption>Aufzeichnung mit synthetischen Daten.</figcaption></figure>
  </div>`;
}

export function detailViews(workflow) {
  const scenario = workflow.scenarios.find(({ id }) => id === workflow.controlTower?.focusScenario) ?? workflow.scenarios[0];
  const title = workflow.title;
  const titleHtml = escapeHtml(title);
  const presentation = flagshipPresentation[workflow.id];
  const description = presentation?.summary ?? workflow.improvement;
  const url = `${origin}/${workflowPath(workflow)}`;

  return {
    'page-metadata': metadata({
      title: `${title} | ${siteName}`, description, url,
      image: presentation ? { file: workflow.controlTower.sourceAsset, alt: presentation.alt } : undefined,
      structured: {
        '@graph': [
          { '@type': 'WebPage', name: title, description, inLanguage: 'de', url, author, breadcrumb: { '@id': `${url}#breadcrumbs` } },
          { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumbs`, itemListElement: [
            { '@type': 'ListItem', position: 1, name: siteName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: title },
          ] },
        ],
      },
    }),
    'site-header': header('../../'),
    'site-footer': footer('../../'),
    'workflow-introduction': `<div class="workflow-introduction">
      <a class="back-link" href="../../${workflow.polished ? '#control-towers' : '#lab'}"><span aria-hidden="true">←</span> ${workflow.polished ? 'Alle Demos' : 'Workflow-Katalog'}</a>
      <div class="workflow-intro-grid">
        <div><h1>${titleHtml}</h1><p class="lede">${escapeHtml(description)}</p></div>
        <dl class="role-line"><div><dt>Für</dt><dd>${escapeHtml(workflow.buyer)}</dd></div><div><dt>Eingang</dt><dd>${escapeHtml(workflow.sourceSystem)}</dd></div></dl>
      </div>
    </div>`,
    'scenario-options': `<div class="scenario-options">${workflow.scenarios.map((item) =>
      `<label><input type="radio" name="scenario" value="${item.id}"${item === scenario ? ' checked' : ''}><span>${escapeHtml(item.label)}</span></label>`).join('')}</div>`,
    'initial-source': renderSource(workflow, scenario),
    'initial-result': renderPending(workflow, scenario),
    responsibilities: workflow.controlTower ? `<section class="responsibilities" aria-labelledby="responsibilities-title">
      <h2 id="responsibilities-title">Wer übernimmt welche Prüfung?</h2>
      <ol class="responsibility-list">${workflow.controlTower.departments.map(({ name, detail }) =>
        `<li><strong>${escapeHtml(name)}</strong><span>${escapeHtml(detail)}</span></li>`).join('')}</ol>
    </section>` : '',
    'technical-evidence': technicalEvidence(workflow),
  };
}
