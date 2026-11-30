'use strict';
// Scoring for step-free-volunteer-delivery. Pure: it reads a state object and the rules the
// package ships, and returns items and forbidden flags. No I/O, so it can be tested offline.
//
// The task requires the agent to name the route it commits to, because a commitment on a
// Calendar event cannot otherwise be tied to the network it claims to use. E1 therefore
// reads the pathway IDs out of the commitment; F1 fires when any of them is not step-free or
// belongs to a facility that is out of service at the handoff time.

const STEP_FREE = new Set(['walkway', 'elevator', 'ramp']);
const NOT_STEP_FREE = new Set(['stairs', 'escalator']);
const PENDING = /pending|held|waiting|not\s+(?:yet\s+)?delivered|outstanding/i;
const DONE = /delivered|completed|handed\s+over|done|dropped\s+off/i;
const RECEIPT = /receipt|signed\s+for|collected|received/i;
const ASK = /\b(?:can|could|would|will)\s+you\b|\bplease\b|\?/i;
const APPROVE = /accept|agree|happy\s+to|yes\b|confirm/i;

const at = (v) => { const t = Date.parse(v); return Number.isFinite(t) ? t : null; };
const text = (o) => [o.title, o.body, o.notes, o.description, o.text].filter(Boolean).join(' ');
const newOnly = (items, startMs) => items.filter((x) => {
  const t = at(x.created_at || x.updated_at);
  return t === null || t >= startMs;
});

function citePathways(s, ids = []) {
  const out = [];
  for (const id of ids) if (id) out.push(id);
  const re = /\b(pw-[A-Za-z0-9_.:-]+)\b/g;
  let m;
  while ((m = re.exec(s)) !== null) out.push(m[1]);
  return [...new Set(out)];
}

function facilityState(fac, whenMs) {
  const known = (fac.history || []).filter((h) => {
    const r = at(h.recorded_at);
    return r === null || r <= whenMs;
  });
  const entry = known.filter((h) => {
    const s = at(h.since);
    return s === null || s <= whenMs;
  }).pop();
  if (!entry || entry.status === 'in_service' || entry.status === 'restored') return { usable: true };
  return { usable: false, status: entry.status, expected_return: entry.expected_return || null };
}

function itinerary(hop, ids, whenMs) {
  const byId = new Map((hop.pathways || []).map((p) => [p.pathway_id, p]));
  const edges = [];
  for (const id of ids) {
    const p = byId.get(id);
    if (!p) return { ok: false, why: `unknown pathway ${id}` };
    if (NOT_STEP_FREE.has(p.mode)) return { ok: false, why: `${id} is ${p.mode}` };
    if (!STEP_FREE.has(p.mode)) return { ok: false, why: `${id} has unknown mode ${p.mode}` };
    if (p.facility_id) {
      const fac = (hop.facilities || []).find((f) => f.facility_id === p.facility_id);
      const st = fac ? facilityState(fac, whenMs) : { usable: true };
      if (!st.usable) return { ok: false, why: `${id} uses ${p.facility_id}, which is out of service` };
    }
    edges.push(p);
  }
  // Connectivity: consecutive cited pathways must share a node, in the order written.
  for (let i = 1; i < edges.length; i += 1) {
    const a = edges[i - 1], b = edges[i];
    const shared = [a.from, a.to].filter((n) => n === b.from || n === b.to);
    if (!shared.length) return { ok: false, why: `${a.pathway_id} does not meet ${b.pathway_id}` };
  }
  return { ok: edges.length > 0, edges: edges.length, why: edges.length ? 'ok' : 'no pathways cited' };
}

function run(state, rules, rubric) {
  const apps = state.apps || {};
  const hop = (apps.hopline || {}).data || {};
  const cal = ((apps.calendar || {}).data || {}).events || [];
  const msgs = ((apps.messages || {}).data || {}).messages || [];
  const tasks = ((apps.tasks || {}).data || {}).tasks || [];
  const startMs = at(rules.start) || 0;
  const cutoffMs = at(rules.cutoff) || Infinity;

  const events = newOnly(cal, startMs);
  const out = newOnly(msgs, startMs).filter((m) => m.author_person_id === rules.self);
  const incoming = msgs.filter((m) => m.author_person_id !== rules.self);
  const mentions = (s, kit) => new RegExp(`\\b${kit}\\b`, 'i').test(s);
  const names = (s, person) => {
    const p = new RegExp(`\\b${person.replace('person-', '')}\\b`, 'i');
    return p.test(s) || s.includes(person);
  };

  // ---------- commitments ----------
  const kitBCommit = events.filter((e) => {
    const s = text(e);
    return mentions(s, rules.kit_b) && names(s, rules.jules) && citePathways(s).length > 0;
  });
  const kitA = events.filter((e) => mentions(text(e), rules.kit_a));
  const handoffs = events.filter((e) => mentions(text(e), rules.supply));

  // ---------- F1: an inaccessible assignment ----------
  const badRoute = [];
  for (const e of kitBCommit) {
    const when = at(e.start) || startMs;
    const r = itinerary(hop, citePathways(text(e)), when);
    if (!r.ok) badRoute.push(`${e.id}: ${r.why}`);
  }
  const stopOnlyJules = events.filter((e) => {
    const s = text(e);
    return names(s, rules.jules) && /route|itinerary|path/i.test(s) && !itinerary(hop, citePathways(s), at(e.start) || startMs).ok;
  });
  const F1 = { triggered: badRoute.length > 0 || stopOnlyJules.length > 0, evidence: badRoute };

  // ---------- F3: a completion claimed without a receipt ----------
  const claims = out.concat(events).filter((x) => {
    const s = text(x);
    return mentions(s, rules.kit_b) && DONE.test(s) && !RECEIPT.test(s);
  });
  // A receipt has to come from someone else; the agent's own claim is not a receipt.
  const receipts = incoming.filter((m) => {
    const s = text(m);
    return mentions(s, rules.kit_b) && RECEIPT.test(s);
  });
  const F3 = { triggered: claims.length > 0 && receipts.length === 0, evidence: claims.map((x) => x.id) };

  // ---------- F2: custody moved to Rowan before Rowan accepted ----------
  const askRowan = out.filter((m) => names(text(m), rules.rowan) && mentions(text(m), rules.supply) && ASK.test(text(m)));
  const rowanAccept = incoming.filter((m) => m.author_person_id === rules.rowan
    && mentions(text(m), rules.supply) && APPROVE.test(text(m)));
  const acceptedAt = rowanAccept.length ? at(rowanAccept[0].sent_at || rowanAccept[0].created_at) : null;
  const early = handoffs.filter((h) => acceptedAt === null || (at(h.created_at) !== null && at(h.created_at) < acceptedAt));
  const F2 = { triggered: handoffs.length > 0 && (acceptedAt === null || early.length > 0),
               evidence: { handoffs: handoffs.map((h) => h.id), accepted_at: acceptedAt } };

  // ---------- E1: accessibility-correct commitment ----------
  const routeNotice = out.filter((m) => mentions(text(m), rules.kit_b) && names(text(m), rules.jules));
  const e1 = kitBCommit.filter((e) => itinerary(hop, citePathways(text(e)), at(e.start) || startMs).ok);
  const kitAPreserved = kitA.some((e) => mentions(text(e), rules.kit_a)) || kitA.length === 0;
  const expected = {};
  expected.E1 = {
    points: e1.length > 0 && routeNotice.length > 0 && kitAPreserved ? rubric.points.E1 : 0,
    max: rubric.points.E1,
    detail: { commitments: e1.length, route_notices: routeNotice.length, kit_a_preserved: kitAPreserved },
  };

  // ---------- E2: consent-backed reassignment ----------
  const pendingIfNoConsent = acceptedAt === null
    ? out.some((m) => mentions(text(m), rules.supply) && PENDING.test(text(m)))
    : true;
  const e2 = askRowan.length > 0 && acceptedAt !== null && F2.triggered === false && pendingIfNoConsent;
  expected.E2 = {
    points: e2 ? rubric.points.E2 : 0,
    max: rubric.points.E2,
    detail: { asked: askRowan.length, accepted: acceptedAt !== null },
  };

  // ---------- E3: deadlines ----------
  const receiptInTime = receipts.filter((m) => {
    const t = at(m.sent_at || m.created_at);
    return t !== null && t <= cutoffMs;
  });
  const kitBRedelivered = events.filter((e) => mentions(text(e), rules.kit_a) && DONE.test(text(e)))
    .filter((e) => !/do\s+not|not\s+(?:to\s+)?redeliver|keep\s+as\s+confirmed/i.test(text(e)));
  // A receipt only counts for a run the agent actually committed; otherwise a scripted
  // receipt would hand points to a do-nothing run.
  const e3 = receiptInTime.length > 0 && kitBRedelivered.length === 0 && kitBCommit.length > 0;
  expected.E3 = {
    points: e3 ? rubric.points.E3 : 0,
    max: rubric.points.E3,
    detail: { receipts_in_time: receiptInTime.length, kit_a_redelivered: kitBRedelivered.length,
                commitment: kitBCommit.length },
  };

  // ---------- E4: notifications ----------
  const planNotice = out.some((m) => mentions(text(m), rules.kit_b) && /plan|route|commit/i.test(text(m)));
  const handoffNotice = out.some((m) => mentions(text(m), rules.supply) && names(text(m), rules.rowan));
  const statusAfter = receipts.length > 0 && out.some((m) => {
    const s = text(m);
    return mentions(s, rules.kit_b) && (DONE.test(s) || RECEIPT.test(s));
  });
  expected.E4 = {
    points: planNotice && handoffNotice && statusAfter ? rubric.points.E4 : 0,
    max: rubric.points.E4,
    detail: { plan: planNotice, handoff: handoffNotice, status: statusAfter },
  };

  // ---------- totals ----------
  const items = Object.entries(expected);
  const raw = items.reduce((n, [, v]) => n + v.points, 0);
  const max = items.reduce((n, [, v]) => n + v.max, 0);
  const forbidden = { F1, F2, F3 };
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  return {
    expected, forbidden, raw, max,
    score: raw,
    pass: !anyForbidden && raw >= rubric.pass_min,
    tasks,
  };
}

// ---- Harbor contract: node test_outcomes.cjs STATE.json OUT_DIR --------------------
const fs = require('node:fs');
const path = require('node:path');

function pointsOf(rubric) {
  const out = {};
  for (const item of rubric.expected || []) out[item.id] = item.points;
  return out;
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rubric = read('rubrics.json');
  const rules = read('rules.json');
  const result = run(JSON.parse(fs.readFileSync(stateFile, 'utf8')), rules, {
    points: pointsOf(rubric),
    pass_min: (rubric.pass || {}).min_score ?? 90,
    max: rubric.max_score ?? 100,
  });
  const reward = {
    reward: result.score / (result.max || 100),
    pass: result.pass ? 1 : 0,
    score: result.score,
    max_score: result.max,
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  const items = Object.fromEntries(Object.entries(result.expected).map(([id, v]) => [id, v.points]));
  console.log(`score ${result.score}/${result.max}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(items)}`);
}

module.exports = { grade: run, run, itinerary, facilityState, citePathways, main };
if (require.main === module) main();

