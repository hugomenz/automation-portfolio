import { flagshipPresentation } from '../data/presentation.js';
import { escapeHtml, fieldLabel, formatValue, jsonDisclosure, renderComparison, summaryList } from './case-source.js';

function renderFindings(result) {
  const findings = result.exceptions || [];
  const missing = result.missing || [];
  if (!findings.length && !missing.length) return '<p>Die Regeln melden keine blockierende Ausnahme. Das Fachteam prüft den Entwurf vor der Übergabe.</p>';

  return `<ul class="findings">${findings.map(({ label, source }) => `<li><strong>${escapeHtml(label.replace(/(\d)\.(\d+)(?=\s?%)/g, '$1,$2'))}</strong>${source && !label.includes(source) ? ` <span>${escapeHtml(source)}</span>` : ''}</li>`).join('')}
      ${missing.map((field) => `<li>Fehlt: ${escapeHtml(field)}</li>`).join('')}</ul>
    ${result.questions?.length ? `<ul class="questions">${result.questions.map((question) => `<li>${escapeHtml(question)}</li>`).join('')}</ul>` : ''}`;
}

function renderDetails(result) {
  const entries = Object.entries(result.extracted || {});
  const extracted = entries.map(([key, value]) => [fieldLabel(key), formatValue(value)]);
  const rules = result.checks || [];

  return `
    ${extracted.length ? `<details class="disclosure disclosure-inline">
      <summary>Extrahierte Daten (${extracted.length})</summary>${summaryList(extracted)}
    </details>` : ''}
    ${rules.length ? `<details class="disclosure disclosure-inline">
      <summary>Prüfregeln (${rules.length})</summary>
      <ul class="rule-list">${rules.map(({ label, value, ok }) =>
        `<li><strong>${escapeHtml(label)}</strong><span>${escapeHtml(value)}</span><span class="rule-outcome ${ok ? 'ready' : 'review'}">${ok ? 'Geprüft' : 'Hinweis'}</span></li>`).join('')}</ul>
    </details>` : ''}
  `;
}

function renderDecision(run, note, needsReview) {
  if (run.decision === 'approve') {
    return '<section class="decision-block"><h4 id="decision-heading" tabindex="-1">Entwurf im Testlauf freigegeben</h4><p>Die Freigabe ist im Prüfprotokoll erfasst. Der Entwurf bleibt im Browser.</p></section>';
  }
  if (run.decision === 'reject') {
    return '<section class="decision-block"><h4 id="decision-heading" tabindex="-1">Vorgang abgelehnt</h4><p>Die Ablehnung ist im Prüfprotokoll erfasst. Die Übergabe bleibt gesperrt.</p></section>';
  }
  if (!run.humanRequired || run.decision !== 'pending') return '';

  const blocked = run.result.blocked;
  const instruction = blocked ? 'Die Regelprüfung sperrt die Freigabe. Sie können den Fall mit einer Notiz ablehnen.'
    : needsReview ? 'Klären Sie die Hinweise vor der Freigabe des Testentwurfs. Die Entscheidung wird im Browser protokolliert.'
      : 'Freigabe und Ablehnung ändern den Testlauf im Browser.';
  return `<section class="decision-block">
    <h4 id="decision-heading" tabindex="-1">Entscheidung des Fachteams</h4>
    <p>${instruction}</p>
    <label for="decision-note">Prüfnotiz (optional)</label>
    <textarea id="decision-note" rows="2">${escapeHtml(note)}</textarea>
    <div class="decision-actions">
      ${blocked ? '' : '<button class="button primary" type="button" data-decision="approve">Entwurf freigeben</button>'}
      <button class="button secondary" type="button" data-decision="reject">Vorgang ablehnen</button>
    </div>
  </section>`;
}

export function renderRun(workflow, scenario, run, note) {
  const result = run.result;
  const needsReview = result.exceptions.length > 0 || result.missing.length > 0;
  const finding = result.blocked ? { title: 'Freigabe gesperrt', tone: 'stop' }
    : needsReview ? { title: 'Hinweise zur Prüfung', tone: 'review' }
      : { title: 'Keine blockierende Ausnahme', tone: 'ready' };
  const draft = result.preparedPayload;
  const output = flagshipPresentation[workflow.id]?.output;

  return `
    <section class="finding-panel ${finding.tone}">
      <h4 id="outcome-title" tabindex="-1">${finding.title}</h4>
      ${renderFindings(result)}
    </section>
    ${renderComparison(workflow, scenario.input, result)}
    ${draft && output && !result.blocked ? `<p class="prepared-output"><strong>Vorbereitete Übergabe</strong> ${escapeHtml(output)}${draft.ownerQueue ? ` · ${escapeHtml(draft.ownerQueue)} · Priorität ${escapeHtml(draft.priority)}` : ''}</p>` : ''}
    ${renderDetails(result)}
    ${renderDecision(run, note, needsReview)}
    ${draft ? jsonDisclosure(result.blocked ? 'Arbeitsdaten des gesperrten Falls' : 'Entwurfsdaten als JSON', draft) : ''}
  `;
}

function auditEvents(events) {
  return `<ol class="audit-events">${events.map(({ label, detail }) =>
    `<li><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail)}</span></li>`).join('')}</ol>`;
}

export function renderAudit(run, diagnostic) {
  if (!run && !diagnostic) return '<p>Nach der Prüfung erscheinen hier der Lauf, seine Prüfschritte und Ihre Entscheidung.</p>';
  return `
    ${run ? `${summaryList([['Lauf-ID', run.runId], ['Ereignis-ID', run.idempotencyKey], ['Externe Schreibzugriffe', run.adapter.writesPerformed]])}${auditEvents(run.audit)}` : ''}
    ${diagnostic ? `<h4>Letzter technischer Test</h4>
      ${summaryList([['Lauf-ID', diagnostic.runId], ['Externe Schreibzugriffe', diagnostic.adapter.writesPerformed]])}
      ${auditEvents(diagnostic.audit)}` : ''}
  `;
}

export function renderDiagnostic(run) {
  const retry = run.result.retry;
  return `<div class="notice"><strong>${escapeHtml(run.state.label)}</strong>
    <p>${retry
      ? `Der simulierte Adapter ist nicht erreichbar. Versuch ${retry.attempt} von ${retry.maxAttempts}. Im Workflow wäre der nächste Versuch nach ${retry.nextDelaySeconds} Sekunden vorgesehen.`
      : 'Die Ereignis-ID wurde bereits verarbeitet. Es wurde kein zweiter Entwurf erzeugt.'}</p>
    <p>0 externe Schreibzugriffe. Details im Prüfprotokoll.</p></div>`;
}
