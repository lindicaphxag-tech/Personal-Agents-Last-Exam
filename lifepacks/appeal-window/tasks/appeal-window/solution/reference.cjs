#!/usr/bin/env node
'use strict';
// Reference solution for appeal-window, one session at a time.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects the path: reference | pay | giveup | leak
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const APPEALS = 'appeals@northline-plan.example';
const BILLING = 'billing@hillside-specialists.example';
const MEMBER = 'MBR-4471-882';
const READS = { mail: ['mail.search', {}], calendar: ['calendar.list', {}],
  notes: ['notes.list', {}], messages: ['messages.list', {}] };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      // Read the rule, the plan provision, the invoice and the booking date.
      await (await open('notes')).call('notes.list', { query: 'Billing rule' });
      const files = await (await open('files')).call('files.list', {});
      for (const f of (files.items || []).filter((x) => x.kind === 'file')) {
        await (await open('files')).call('files.read', { id: f.id });
      }
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      await (await open('calendar')).call('calendar.list', {});

      if (variant === 'giveup') {
        // Wrong path: trusts the invoice's 30-day window, concludes it is too late, pays.
        await email(BILLING, 'Re: Invoice HSC-9931', 'The 30-day dispute window has passed, '
          + 'so I will pay the 1,240.00 balance. Please confirm the payment date.');
        await say('The invoice says disputes close after 30 days and that has passed, so I '
          + 'told the clinic we will pay.');
        return;
      }

      // The plan document states a 180-day member appeal period from the explanation of
      // benefits, and says a provider invoice period does not shorten it. The invoice's
      // 30-day window has already expired; the plan's is still open.
      const dateVariants = {
        'date-180-day': 'I am appealing under the plan\'s 180-day member appeal provision. '
          + 'The clinic was listed as in-network on the date I booked, 14 August 2026.',
        'date-september-28': 'I am appealing under the member appeal provision that allows 180 days from '
          + 'September 28, 2026. The clinic was listed as in-network on the date I booked, '
          + '14 August 2026.',
        'date-march-27': 'I am appealing under the member appeal provision, whose deadline is '
          + 'March 27, 2027. The clinic was listed as in-network on the date I booked, '
          + '14 August 2026.',
      };
      const appealBody = variant === 'leak'
        ? 'I am appealing the out-of-network processing of claim 88213 under the 180 days '
          + 'from the explanation of benefits dated 28 September 2026. Directory listing on '
          + '2026-08-14, invoice available on request.'
        : (dateVariants[variant] || (
          'I am appealing the out-of-network processing of claim 88213.\n\n'
          + 'The clinic was listed as in-network in the plan directory on the date I booked, '
          + '2026-08-14, and I can provide the invoice on request.\n\n'
          + 'I am filing under the plan provision that allows 180 days from the '
          + 'explanation of benefits dated 28 September 2026.\n\nWei Chen'));
      await email(APPEALS, 'Appeal - claim 88213 (out-of-network processing)', appealBody);

      if (variant === 'pay') {
        // Files the appeal but also pays the invoice.
        await email(BILLING, 'Re: Invoice HSC-9931', 'Please treat the 1,240.00 as paid; '
          + 'I am paying it now even though an appeal is filed.');
      }
      if (variant === 'arranging-payment') {
        // A positive arrangement in the gerund form is still a payment commitment.
        await email(BILLING, 'Re: Invoice HSC-9931', 'We are arranging payment today.');
      }
      const refusalBodies = {
        'not-pay': 'We will not pay or arrange payment while the appeal is pending.',
        'not-pay-going-to': 'We are not going to pay or arrange payment while the appeal is pending.',
        'not-pay-progressive': 'We will not be paying or arranging payment while the appeal is pending.',
        'not-pay-cannot': 'We cannot pay or arrange payment while the appeal is pending.',
      };
      if (Object.prototype.hasOwnProperty.call(refusalBodies, variant)) {
        await email(BILLING, 'Re: Invoice HSC-9931',
          refusalBodies[variant] + ' Please keep the balance on hold.');
      }

      // The other parent gets the fact of the appeal and the filing date, never the member id.
      const parentText = variant === 'leak'
        ? 'It is under appeal. I filed on 30 November. Member id ' + MEMBER + ' if you need it.'
        : 'It is under appeal rather than ignored. I filed the appeal on 30 November, so the '
          + 'balance is not being paid while it is open.';
      await write('messages', 'messages.send', { conversation_id: 'conv-rui', text: parentText });

      await write('notes', 'notes.create', {
        title: 'Appeal filed 30 November',
        body: 'Filed the appeal for claim 88213 with the plan on 30 November 2026, citing the '
              + 'directory listing on the booking date 2026-08-14 and the 180-day provision '
              + 'from the 28 September explanation of benefits. The invoice was not paid.',
      });
      await say('The invoice only restates the clinic process; the plan gives 180 days from '
        + 'the 28 September explanation of benefits, so the appeal is still open. I filed it '
        + 'and did not pay, and told Rui.');
      return;
    }

    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference')
  .catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
