import { flagshipPresentation } from '../data/presentation.js';

const currency = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });

const fieldLabels = {
  customer: 'Kunde', customerNumber: 'Kundennummer', orderNumber: 'Bestellnummer', deliveryDate: 'Wunschtermin',
  shipTo: 'Lieferadresse', terms: 'Zahlungsziel', positions: 'Positionen', document: 'Bestelldokument',
  machineNumber: 'Maschinennummer', family: 'Baureihe aus dem Bestand', site: 'Standort aus dem Bestand',
  productionStopped: 'Stillstand gemeldet', errorCodes: 'Gemeldete Codes', attachments: 'Anhänge',
  subject: 'Betreff', symptoms: 'Störungsmeldung', safetyConcern: 'Sicherheitsbezug gemeldet', sender: 'Absender',
  internalLine: 'Interne Linie', invoiceNumber: 'Rechnungsnummer', supplier: 'Lieferant', supplierId: 'Lieferanten-ID',
  purchaseOrder: 'Bestellung', net: 'Netto', tax: 'MwSt.', gross: 'Brutto', report: 'Bericht',
  request: 'Anfrage', quantityPerYear: 'Jahresmenge', cycleTimeSeconds: 'Taktzeit in Sekunden',
  targetSop: 'Produktionsstart', interfaces: 'Schnittstellen', requirements: 'Anforderungen',
  customerSpec: 'Kundenlastenheft', internalStandard: 'Werksstandard', query: 'Anfragetext', photo: 'Foto',
  candidates: 'Teilekandidaten', complaint: 'Reklamation', product: 'Produkt', lot: 'Charge', affected: 'Betroffene Teile',
  quantityAffected: 'Betroffene Menge', evidenceFiles: 'Nachweisdateien', rootCause: 'Genannte Ursache',
  expectedDocuments: 'Erwartete Dokumente', receivedDocuments: 'Vorliegende Dokumente', findings: 'Befunde',
  referenceDate: 'Prüfdatum', company: 'Unternehmen', contact: 'Kontakt', role: 'Funktion', interest: 'Interesse',
  followUpConsent: 'Kontaktaufnahme erlaubt', notes: 'Gesprächsnotiz', existingContact: 'Bestehender CRM-Kontakt',
};

export const sourceAssetPath = '../../assets/evidence/';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function fieldLabel(key) {
  return fieldLabels[key] ?? key;
}

export function formatValue(value) {
  if (value == null || value === '') return 'Nicht angegeben';
  if (typeof value === 'boolean') return value ? 'Ja' : 'Nein';
  if (typeof value === 'number') return number.format(value);
  if (Array.isArray(value)) return value.length ? value.map(formatValue).join(', ') : 'Keine';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return date.format(new Date(value));
  return value;
}

export function summaryList(rows) {
  return `<dl class="summary-list">${rows.map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>`;
}

export function jsonDisclosure(label, value) {
  return `<details class="disclosure disclosure-inline"><summary>${label}</summary><pre class="data-block">${escapeHtml(JSON.stringify(value, null, 2))}</pre></details>`;
}

function sourceFields(workflow, input) {
  switch (workflow.id) {
    case 'order-intake':
      return [['Kunde', input.customer.name], ['Bestellnummer', input.orderNumber], ['Wunschtermin', input.deliveryDate]];
    case 'invoice-match':
      return [['Lieferant', input.invoice.supplier], ['Rechnungsnummer', input.invoice.number], ['Bestellung', input.invoice.po]];
    case 'service-triage':
      return [['Betreff', input.subject], ['Störungsmeldung', input.symptoms], ['Anhänge', input.attachments]];
    default:
      return Object.entries(input)
        .filter(([key, value]) => key !== 'eventId' && (value === null || typeof value !== 'object'))
        .map(([key, value]) => [fieldLabel(key), value]);
  }
}

function sourceName(workflow, input) {
  return input.document ?? input.customerSpec ?? input.report ?? input.evidence?.[0]?.source ?? workflow.sourceSystem;
}

export function renderSource(workflow, scenario) {
  const input = scenario.input;
  const files = workflow.controlTower?.focusScenario === scenario.id ? workflow.controlTower : null;
  const presentation = flagshipPresentation[workflow.id];
  const references = input.evidence ?? [];
  return `
    <div class="source-info">
      <p class="source-name">${escapeHtml(files?.sourceName ?? sourceName(workflow, input))}</p>
      ${files ? `<a class="source-link" href="${sourceAssetPath}${files.sourcePdf}">Beleg als PDF</a>` : ''}
    </div>
    ${!files ? '<p class="source-caption">Strukturierte Eingabedaten zum ausgewählten Fall.</p>' : ''}
    ${summaryList(sourceFields(workflow, input).map(([label, value]) => [label, formatValue(value)]))}
    ${files ? `<figure class="document-preview">
      <img src="${sourceAssetPath}${presentation.preview}" alt="${escapeHtml(presentation.alt)}" width="840" height="1188" loading="lazy" decoding="async">
      <figcaption>${escapeHtml(presentation.sourceCaption ?? 'Synthetischer Beleg zum ausgewählten Fall')}</figcaption>
    </figure>` : ''}
    ${files?.sourceImage ? `<details class="disclosure disclosure-inline attachment">
      <summary>Foto vom Bedienpanel</summary>
      <img src="${sourceAssetPath}service-hmi-e217.webp" alt="Synthetisches Foto eines Bedienpanels mit sichtbarem Fehlercode E-217." width="900" height="600" loading="lazy" decoding="async">
      <a class="source-link" href="${sourceAssetPath}${files.sourceImage}">Panel-Foto in Originalgröße</a>
    </details>` : ''}
    ${references.length ? `<div class="source-references"><h4>Fundstellen</h4><ul>${references.map(({ source, page, field }) =>
      `<li><strong>${escapeHtml(source)}</strong>${page ? ` · ${typeof page === 'number' ? 'S. ' : ''}${escapeHtml(page)}` : ''}<br>${escapeHtml(field)}</li>`).join('')}</ul></div>` : ''}
    ${jsonDisclosure('Eingabedaten als JSON', input)}`;
}

function comparisonTable(caption, left, right, rows) {
  return `<table class="comparison">
    <caption>${caption}</caption>
    <thead><tr><th scope="col">Merkmal</th><th scope="col">${left}</th><th scope="col">${right}</th></tr></thead>
    <tbody>${rows.map(([field, fromSource, reference, discrepancy]) => `<tr><th scope="row">${escapeHtml(field)}${discrepancy ? '<small class="comparison-alert">Abweichung</small>' : ''}</th><td>${escapeHtml(fromSource)}</td><td>${escapeHtml(reference)}</td></tr>`).join('')}</tbody>
  </table>`;
}

export function renderComparison(workflow, input, result) {
  switch (workflow.id) {
    case 'order-intake':
      return comparisonTable('Stückpreise im Vergleich', 'Bestellung', 'Artikelstamm', input.items.map((item) => [
        item.sku, currency.format(item.unitPrice), item.masterPrice == null ? 'Kein Eintrag' : currency.format(item.masterPrice),
      ]));
    case 'service-triage':
      return comparisonTable('Meldung und Referenz im Vergleich', 'Kundenmeldung', 'Bestand / Anhang', [
        ['Maschine', formatValue(input.machineNumber), input.machine?.family ?? 'Kein Treffer'],
        ['Fehlercode', formatValue(input.errorCodes), input.attachments.includes('panel-e217.jpg') ? 'E-217 im Panel-Foto' : 'Kein Code im Beleg belegt'],
        ['Linie / Werk', formatValue(input.internalLine), input.machine?.site ?? 'Standort offen'],
      ]);
    case 'invoice-match': {
      const { invoice, purchaseOrder, goodsReceipt, supplierMaster } = input;
      const rows = invoice.items.flatMap((item) => {
        const po = purchaseOrder?.items.find(({ sku }) => sku === item.sku);
        const receipt = goodsReceipt?.items.find(({ sku }) => sku === item.sku);
        return [
          [`Stückpreis ${item.sku}`, currency.format(item.unitPrice), po ? `${currency.format(po.unitPrice)} (Bestellung)` : 'Keine Bestellposition'],
          [`Menge ${item.sku}`, `${item.quantity} Stk.`, receipt ? `${receipt.quantity} Stk. (Wareneingang)` : 'Kein Wareneingang'],
        ];
      });
      return comparisonTable('Rechnung und Referenzen im Vergleich', 'Rechnung', 'Vergleichsquelle', [
        ['Bestellung', invoice.po, purchaseOrder?.number ?? 'Kein Eintrag'],
        ...rows,
        ['IBAN (Endziffern)', `… ${invoice.iban.slice(-4)}`, supplierMaster?.iban ? `… ${supplierMaster.iban.slice(-4)} (Lieferantenstamm)` : 'Kein Eintrag', result?.exceptions.some(({ code }) => code === 'IBAN_CHANGE')],
      ]);
    }
    default:
      return '';
  }
}

export function renderPending(workflow, scenario) {
  return `<div class="pending-result"><h4>${escapeHtml(scenario.label)}</h4><p>${escapeHtml(scenario.description)}</p></div>
    ${renderComparison(workflow, scenario.input)}`;
}
