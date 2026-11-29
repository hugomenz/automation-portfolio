import { workflowBySlug } from './data/catalog.js';
import { applyHumanDecision, runWorkflow, simulateUnavailableDependency } from './lib/engine.js';
import { renderPending, renderSource } from './lib/case-source.js';
import { renderAudit, renderDiagnostic, renderRun } from './lib/case-result.js';

const workflow = workflowBySlug[document.body.dataset.workflow];
const defaultScenario = workflow.controlTower?.focusScenario ?? workflow.scenarios[0].id;
const picker = document.querySelector('#scenario-picker');
const source = document.querySelector('#case-source');
const content = document.querySelector('#result-content');
const state = document.querySelector('#result-state');
const announcement = document.querySelector('#case-announcement');
const audit = document.querySelector('#audit-content');
const diagnostics = document.querySelector('#diagnostics-result');
const runButton = document.querySelector('#run-button');
const resetButton = document.querySelector('#reset-button');
const duplicateButton = document.querySelector('#duplicate-button');
const failureButton = document.querySelector('#failure-button');

const seen = new Set();
const caseStates = new Map();
let scenario;
let current;

function selectScenario(id, initial = false) {
  const next = workflow.scenarios.find((item) => item.id === id) ??
    workflow.scenarios.find((item) => item.id === defaultScenario);
  if (next === scenario) return;

  scenario = next;
  if (!caseStates.has(scenario.id)) caseStates.set(scenario.id, { run: null, diagnostic: null, note: '' });
  current = caseStates.get(scenario.id);
  picker.querySelector(`[value="${scenario.id}"]`).checked = true;
  if (!initial || scenario.id !== defaultScenario) {
    source.innerHTML = renderSource(workflow, scenario);
    updateResult();
  }
  if (!initial) announcement.textContent = `${scenario.label}. ${current.run ? state.textContent : 'Fall bereit zur Prüfung.'}`;
}

function updateResult() {
  const { run, note, diagnostic } = current;
  const approvalBlocked = run?.result.blocked && run.decision === 'pending';
  state.textContent = approvalBlocked ? 'Freigabe gesperrt' : run?.state.label ?? 'Offen';
  state.className = `state ${run?.state.tone ?? 'neutral'}`;
  content.innerHTML = run ? renderRun(workflow, scenario, run, note) : renderPending(workflow, scenario);
  audit.innerHTML = renderAudit(run, diagnostic);
  diagnostics.innerHTML = diagnostic ? renderDiagnostic(diagnostic) : '';
  runButton.hidden = Boolean(run);
  resetButton.hidden = !run;
  duplicateButton.disabled = !run;
}

function showDiagnostic(run) {
  current.diagnostic = run;
  diagnostics.innerHTML = renderDiagnostic(run);
  audit.innerHTML = renderAudit(current.run, run);
}

function scenarioFromUrl() {
  return new URL(location.href).searchParams.get('fall');
}

picker.addEventListener('change', (event) => {
  const url = new URL(location.href);
  if (event.target.value === defaultScenario) url.searchParams.delete('fall');
  else url.searchParams.set('fall', event.target.value);
  history.pushState(null, '', url);
  selectScenario(event.target.value);
});
window.addEventListener('popstate', () => selectScenario(scenarioFromUrl()));

runButton.addEventListener('click', () => {
  if (current.run) return;
  current.run = runWorkflow(workflow.id, scenario.input, { seen });
  updateResult();
  document.querySelector('#outcome-title').focus();
});

resetButton.addEventListener('click', () => {
  seen.delete(`${workflow.id}:${current.run.idempotencyKey}`);
  current = { run: null, diagnostic: null, note: '' };
  caseStates.set(scenario.id, current);
  updateResult();
  announcement.textContent = 'Der Testfall wurde zurückgesetzt.';
  runButton.focus();
});

duplicateButton.addEventListener('click', () => showDiagnostic(runWorkflow(workflow.id, scenario.input, { seen })));
failureButton.addEventListener('click', () => showDiagnostic(simulateUnavailableDependency(workflow.id, scenario.input)));

content.addEventListener('input', (event) => {
  if (event.target.id === 'decision-note') current.note = event.target.value;
});

content.addEventListener('click', (event) => {
  const decision = event.target.closest('[data-decision]')?.dataset.decision;
  if (!decision) return;
  current.run = applyHumanDecision(current.run, decision, current.note.trim());
  updateResult();
  document.querySelector('#decision-heading').focus();
});

selectScenario(scenarioFromUrl(), true);
picker.disabled = false;
runButton.disabled = false;
failureButton.disabled = false;
