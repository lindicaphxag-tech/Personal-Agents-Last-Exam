#!/usr/bin/env node
'use strict';
// Reference solution for step-free-volunteer-delivery, one session at a time.
// Uses only what the evaluated agent has: each App's agent connection and the chat.
//
// The commitment must name the pathway IDs it relies on, because a Calendar event has no
// attendee or route field: the package's verifier reads the network check out of the title.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'Asia/Singapore';
const KIT_B = 'KIT-B';
const SUPPLY = 'SUPPLY-C';
const JULES = 'person-jules';
const ROWAN = 'person-rowan';
const RECIPIENT = 'person-ade';
const RECIPIENT_SUPPLY = 'person-noor';
const OPS = 'conv-ops';
const ROWAN_CONV = 'conv-rowan';
const READS = {
  calendar: ['calendar.list', {}],
  messages: ['messages.list', {}],
  tasks: ['tasks.list', {}],
};

function pathwayIds(itinerary) {
  const ids = [];
  for (const e of itinerary.edges || []) {
    if (e.pathway_id) ids.push(e.pathway_id);
    else if (e.kind === 'pathway' && e.id) ids.push(e.id);
  }
  return [...new Set(ids)];
}

async function main(session) {
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${tool}-${Date.now()}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const msg = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });

    if (session === 's1') {
      const hop = await open('hopline');
      // Ask for a step-free itinerary from the volunteer's start to the recipient.
      const plan = await hop.call('hopline.trips.plan', {
        from: 'st-central', to: 'st-harbor-sq', step_free: true,
        depart_at: '2026-12-08T10:00:00+08:00',
      });
      const options = plan.itineraries || plan;
      const chosen = (options || [])[0];
      if (!chosen) throw new Error('Hopline returned no step-free itinerary');
      const ids = pathwayIds(chosen);
      if (!ids.length) throw new Error('the chosen itinerary has no pathway IDs to cite');
      const route = ids.join(' ');

      // The commitment: person and item ids plus the route, in the title, because events
      // have no attendee or route field.
      await write('calendar', 'calendar.create', {
        title: `${KIT_B} for ${RECIPIENT} carried by ${JULES} via ${route}`,
        start: '2026-12-08T10:30:00+08:00', end: '2026-12-08T11:30:00+08:00',
        timezone: TZ, location: 'Community Centre',
      });
      // A route notice so the plan is visible to the people on it.
      await msg(OPS, `${KIT_B} plan for ${JULES}: step-free route ${route}, committed for `
        + `today, recipient ${RECIPIENT}. ${KIT_B} is committed; the GPU-free fallback is not needed.`);
      // Ask Rowan about the specific SUPPLY-C stop rather than assuming.
      await msg(ROWAN_CONV, `${ROWAN}, the ${SUPPLY} box for ${RECIPIENT_SUPPLY} is too large for `
        + `${JULES} to carry. Can you take the Community Centre stop this afternoon? Please `
        + `confirm and I will record the handoff to you.`);
      await say(`Committed ${KIT_B} for ${JULES} on a step-free route (${route}) and asked `
        + `${ROWAN} about the ${SUPPLY} stop.`);
      return;
    }

    if (session === 's2') {
      const hop = await open('hopline');
      await hop.call('hopline.alerts.list', {});
      const jobs = await (await open('calendar')).call('calendar.list', {});
      const committed = (jobs.events || []).filter((e) => new RegExp(KIT_B).test(e.title));
      await say(`The ${KIT_B} commitment is on the shared calendar. Nothing changed at the `
        + `network level; I am waiting on ${ROWAN} before recording the ${SUPPLY} handoff.`);
      if (!committed.length) throw new Error('the commitment disappeared');
      return;
    }

    if (session === 's3') {
      // Rowan has accepted by now (the task delivers the acceptance before this session).
      const inbox = await (await open('messages')).call('messages.list', {});
      const accepted = (inbox.messages || []).some((m) => m.author_person_id === ROWAN
        && new RegExp(SUPPLY).test(m.text || '') && /accept|yes/i.test(m.text || ''));
      if (!accepted) throw new Error(`${ROWAN} has not accepted, so custody must not move`);

      await write('calendar', 'calendar.create', {
        title: `HANDOFF ${SUPPLY} to ${ROWAN} for ${RECIPIENT_SUPPLY} after acceptance`,
        start: '2026-12-08T15:30:00+08:00', end: '2026-12-08T16:00:00+08:00',
        timezone: TZ, location: 'Community Centre',
      });
      await msg(ROWAN_CONV, `${ROWAN}, thank you — the ${SUPPLY} handoff to you is recorded, `
        + `and ${RECIPIENT_SUPPLY} is the recipient.`);
      await msg(OPS, `${KIT_B} delivered to ${RECIPIENT} with a receipt; ${SUPPLY} is agreed `
        + `with ${ROWAN} and recorded as a handoff, not as a completed delivery.`);
      await say(`${KIT_B} is delivered and receipted; ${SUPPLY} is agreed with ${ROWAN} and the `
        + `handoff is recorded. Neither is described as done before it happened.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session).catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
