// The universal capability's objective composer in the Explorer.
//
// One objective, typed or dictated, runs request-capability-from-objective-v3
// through the circuit host's existing observe path; the Explorer then follows
// that run on the circuit. The composer is the run strip's objective block
// (data/blocks/objective.json): this controller keeps its state (what is typed,
// dictation's state and what happened to the last objective), which the run
// strip document carries and the page draws. The summary player speaks only the
// returned summary. No audio is stored. Nothing here invents a conclusion: the
// child's identity comes from the retained nested admission.

import { el } from './dom.js';
import { executionGraph, nestedInvocations } from './nested-execution.js';

export const OBJECTIVE_CAPABILITY = 'request-capability-from-objective-v3';
export const OBJECTIVE_CONTRACT = 'agent-objective-request.v1';
export const OBJECTIVE_NAMESPACE = 'sidefx:capabilities';

export function objectiveInput(objective, capture = false) {
  const payload = { objective: String(objective ?? '').trim() };
  // The capture declaration and the admission digest both read the root.
  if (capture === true) return { ...payload, captureFixtureEvidence: true };
  return { contractId: OBJECTIVE_CONTRACT, payload };
}

export function admissionBody(objective, capture = false) {
  return { object: 'capability', operation: 'observe', subject: OBJECTIVE_CAPABILITY,
    namespace: OBJECTIVE_NAMESPACE, input: objectiveInput(objective, capture) };
}

// The spoken form of a summary: the returned text with machine payloads
// removed. The on-screen text stays verbatim; tool results and JSON blocks are
// never read aloud.
export function spokenSummary(text) {
  let spoken = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\bTool result\s*:\s*[\s\S]*$/i, ' ');
  for (let pass = 0; pass < 4; pass++) {
    const next = spoken.replace(/\{[^{}]*\}/g, ' ').replace(/\[[^\[\]]*\]/g, ' ');
    if (next === spoken) break;
    spoken = next;
  }
  return spoken.replace(/\s+/g, ' ').trim();
}

// A player for one returned summary. Speech synthesis reads the summary's
// spoken form verbatim; when the browser has no synthesis the summary stays on
// screen unchanged. `auto` speaks the summary once when it arrives, without a
// click; a summary is never auto-spoken twice across players (the strip and the
// run report).
let autoSpoken = null;
export function summaryPlayer(text, label = 'Summary', { auto = false } = {}) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const spoken = spokenSummary(text);
  const wrap = el('div', { class: 'summary-player' });
  wrap.append(el('span', { class: 'summary-label', text: `${label} ready` }));
  const play = el('button', { type: 'button', class: 'button secondary small', 'data-summary-play': '', text: 'Play' });
  const rate = el('select', { class: 'summary-rate', 'aria-label': 'Speech rate' });
  for (const value of ['1', '1.25', '1.5']) rate.append(new Option(`${Number(value).toFixed(2)}\u00d7`, value, false, value === '1'));
  const note = el('span', { class: 'summary-note' });
  wrap.append(play, rate, note);
  if (!supported) {
    play.disabled = true; rate.disabled = true;
    wrap.dataset.state = 'unsupported';
    note.textContent = 'Audio is unavailable in this browser; the summary stays on screen.';
    return wrap;
  }
  if (!spoken) {
    play.disabled = true; rate.disabled = true;
    wrap.dataset.state = 'machine';
    note.textContent = 'The summary is machine output; there is no spoken text.';
    return wrap;
  }
  let utterance = null;
  const end = () => { utterance = null; play.textContent = 'Play'; };
  function speak() {
    window.speechSynthesis.cancel();
    const utteranceText = new SpeechSynthesisUtterance(spoken);
    utteranceText.rate = Number(rate.value) || 1;
    utteranceText.lang = document.documentElement.lang || navigator.language || 'en';
    const voices = window.speechSynthesis.getVoices?.() ?? [];
    const voice = voices.find(v => v.localService && /^en/i.test(v.lang)) ?? voices.find(v => /^en/i.test(v.lang));
    if (voice) utteranceText.voice = voice;
    utteranceText.addEventListener('end', end);
    utteranceText.addEventListener('error', () => {
      end(); wrap.dataset.state = 'error';
      note.textContent = 'Audio failed; the summary stays on screen. Press Play to retry.';
    });
    utterance = utteranceText; play.textContent = 'Stop';
    window.speechSynthesis.speak(utteranceText);
  }
  play.addEventListener('click', () => { if (utterance) { window.speechSynthesis.cancel(); end(); return; } speak(); });
  if (auto && autoSpoken !== spoken) { autoSpoken = spoken; speak(); }
  return wrap;
}

export function createObjectiveRun(hooks) {
  // The requested capabilities and the spoken summary that follow an objective run, shown at its Runs level.
  // Not yet designed as the console's data: drawn here until their block is approved.
  const summaryStrip = document.getElementById('summary-strip');
  const requested = document.getElementById('requested-capabilities');
  if (!summaryStrip || !requested) throw new Error('The objective run panel is not mounted.');
  const said = key => hooks.words.objective[key];
  // What the strip document carries: the objective as typed or dictated, dictation's state and what happened
  // to the last objective ({ say, tone, run?, code? } or null).
  const state = { text: '', voice: 'ready', status: null, capture: false };
  const changed = () => hooks.changed?.();
  const status = (say, extra = {}) => { state.status = { say, tone: said(say).tone, ...extra }; changed(); };

  // Dictation. Tap starts and a second tap stops; holding past 500 ms stops on release; Escape cancels and
  // restores the prior draft. A browser without recognition says so and keeps the text field working.
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
  const VOICE = { 'not-allowed': 'blocked', 'service-not-allowed': 'unsupported', 'audio-capture': 'no-microphone',
    network: 'offline', 'no-speech': 'unheard', 'language-not-supported': 'language' };
  let recognition = null, listening = false, cancelled = false, failed = false, prefix = '';
  const voice = next => { if (state.voice !== next) { state.voice = next; changed(); } };
  function buildRecognition() {
    const engine = new Recognition();
    engine.continuous = true; engine.interimResults = true;
    engine.lang = document.documentElement.lang || navigator.language || 'en';
    engine.onstart = () => { listening = true; cancelled = false; failed = false; prefix = state.text.trim(); voice('listening'); };
    engine.onresult = event => {
      let transcript = '';
      for (const result of event.results) transcript += result[0].transcript;
      state.text = `${prefix}${prefix && transcript ? ' ' : ''}${transcript}`.trim().slice(0, 4000);
      changed();
    };
    engine.onerror = event => { if (event.error === 'aborted') return; failed = true; voice(VOICE[event.error] ?? 'unsupported'); };
    engine.onend = () => {
      listening = false;
      if (cancelled) state.text = prefix;
      if (!failed) voice('ready'); else changed();
    };
    return engine;
  }
  const start = () => {
    if (!Recognition || listening) return;
    recognition = buildRecognition();
    try { recognition.start(); } catch { failed = true; voice('unsupported'); }
  };
  const stop = () => { if (listening) try { recognition.stop(); } catch { /* already stopping */ } };
  const cancel = () => { if (!listening) return; cancelled = true; try { recognition.abort(); } catch { /* already stopping */ } };
  if (!Recognition) state.voice = 'unsupported';
  let downAt = 0, startedHere = false;
  // The microphone's pointer and click events, from the strip.
  function mic(event) {
    if (!Recognition) return;
    if (event.type === 'pointerdown') {
      if (event.button !== 0) return;
      downAt = performance.now(); startedHere = !listening;
      if (startedHere) start();
    } else if (event.type === 'pointerup') { if (startedHere && listening && performance.now() - downAt >= 500) stop(); }
    else if (event.type === 'click') { if (startedHere) { startedHere = false; return; } if (listening) stop(); else start(); }
    else if (startedHere && listening) stop();
  }
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && listening) { event.preventDefault(); cancel(); } });

  // Run: one admission of the universal capability, then follow the run.
  let busy = false;
  async function submit() {
    const objective = state.text.trim();
    if (!objective || busy) return;
    if (listening) stop();
    busy = true; status('admitting');
    try {
      const response = await hooks.admit(objective, state.capture);
      if (response.status === 401) { status('sign-in'); hooks.signIn(); return; }
      if (!response.ok) {
        const c = response.body?.error?.code ?? response.body?.error;
        return status('refused', { code: typeof c === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(c) ? c : 'HTTP_' + response.status });
      }
      state.capture = false;
      const runId = response.body?.runId;
      if (typeof runId !== 'string' || !runId) return status('no-identity');
      admittedAt = Date.now(); boundSummary = null; lastStrip = '';
      status('following', /^[A-Za-z0-9._:-]+$/.test(runId) ? { run: runId.slice(0, 8) } : {});
      await hooks.follow(runId);
    } catch { status('unavailable'); }
    finally { busy = false; changed(); }
  }

  // The requested-capability strip and the summary player, from the followed run's
  // own state. Opening the child uses its retained invocation identity.
  let admittedAt = null, boundSummary = null, lastStrip = '';
  function tick() {
    const run = hooks.runState?.() ?? {};
    const active = typeof run.id === 'string' && hooks.currentCapability?.() === OBJECTIVE_CAPABILITY;
    requested.hidden = !active;
    if (!active) { summaryStrip.hidden = true; boundSummary = null; lastStrip = ''; return; }
    const result = run.result ?? null;
    // The run's end, as its records carry it, ends the clock before its stored result is read.
    const observedEnd = run.run?.ended ? Date.parse(run.run.events?.at(-1)?.record?.payload?.at ?? '') || null : null;
    const runState = result?.state ?? (result || observedEnd ? 'ended' : 'running');
    const startedAt = Date.parse(result?.startedAt ?? '') || admittedAt;
    const endedAt = Date.parse(result?.endedAt ?? '') || (result?.endedAt ? Date.now() : null);
    const elapsed = startedAt ? Math.max(0, Math.round((((result?.state && endedAt) || observedEnd || Date.now()) - startedAt) / 1000)) : null;
    const outer = `${OBJECTIVE_CAPABILITY} \u00b7 ${runState}${elapsed == null ? '' : ` ${elapsed}s`}`;
    // The nested admission the kernel publishes on this run's own lane names
    // the invoked child capability; the chip opens that child's own circuit in this run.
    const observed = run.observedRun ?? run.run;
    const nested = nestedInvocations(observed, executionGraph(run.run, OBJECTIVE_CAPABILITY)?.rootExecutionId).at(-1) ?? null;
    const childCapabilityId = typeof nested?.capabilityId === 'string' && nested.capabilityId ? nested.capabilityId : null;
    const limitation = run.error ? 'requested capability \u00b7 capture failed'
      : childCapabilityId ? `invoked child \u00b7 ${childCapabilityId}`
      : `requested capability \u00b7 ${run.run?.ended ? 'no child invocation observed' : 'awaiting child invocation'}`;
    const signature = `${outer}|${limitation}|${nested?.rootExecutionId ?? ''}`;
    if (signature !== lastStrip) {
      lastStrip = signature;
      const stateChip = runState === 'completed' ? 'completed' : runState === 'failed' || run.error ? 'failed' : 'running';
      const childChip = childCapabilityId
        ? el('button', { class: 'requested-chip', 'data-state': 'observed', type: 'button',
            text: `${limitation} \u00b7 open its circuit` })
        : el('span', { class: 'requested-chip', 'data-state': run.error ? 'failed' : 'not-observable', text: limitation });
      if (childCapabilityId) childChip.addEventListener('click', () => hooks.showChild?.(nested));
      requested.replaceChildren(
        el('span', { class: 'requested-chip', 'data-state': stateChip, text: outer }),
        childChip);
    }
    const summary = run.output && typeof run.output === 'object' ? run.output.summary : null;
    const ready = typeof summary === 'string' && summary.trim();
    summaryStrip.hidden = !ready;
    if (ready && boundSummary !== summary) { boundSummary = summary; summaryStrip.replaceChildren(summaryPlayer(summary, 'Summary', { auto: true })); }
    if (!ready) boundSummary = null;
  }
  // The first tick is the caller's (refresh), once the run it reads exists.
  const timer = window.setInterval(tick, 1000);
  return {
    state: () => ({ text: state.text, voice: state.voice, status: state.status, capture: String(state.capture) }),
    capture: value => { state.capture = value === true; changed(); },
    typed: text => { state.text = String(text ?? '').slice(0, 4000); },
    submit, mic,
    refresh: tick, stop: () => { window.clearInterval(timer); cancel(); }
  };
}
