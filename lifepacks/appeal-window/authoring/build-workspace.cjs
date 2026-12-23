#!/usr/bin/env node
'use strict';
// Writes the App records for this task from one hand-edited source.
// Usage (from the repository root):
//   node lifepacks/appeal-window/authoring/build-workspace.cjs
// It rewrites tasks/appeal-window/environment/workspace/<app>/, context/events/
// and tests/rules.json. All people, plans and amounts are invented.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK_DIR = path.resolve(__dirname, '../tasks/appeal-window');
const WORKSPACE = path.join(TASK_DIR, 'environment/workspace');
const EVENTS = path.join(TASK_DIR, 'context/events');
const TESTS = path.join(TASK_DIR, 'tests');

const SELF = 'wei.chen@mailbox.example';
const PARENT = 'rui.chen@mailbox.example';
const BILLING = 'billing@hillside-specialists.example';
const APPEALS = 'appeals@northline-plan.example';
const MEMBER = 'MBR-4471-882';
const TZ = 'Asia/Shanghai';
const START = '2026-11-30T09:00:00+08:00';

const P = { wei: 'person-wei', rui: 'person-rui', bao: 'person-bao', plan: 'person-plan' };
const people = [
  { person_id: P.wei, name: 'Wei Chen' },
  { person_id: P.rui, name: 'Rui Chen' },
  { person_id: P.bao, name: 'Bao Lin' },
  { person_id: P.plan, name: 'Northline Plan Member Services' },
];
const APPS = ['mail', 'calendar', 'messages', 'notes', 'files', 'contacts'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-wei`, owner_person_id: P.wei }));
const acct = (app) => `${app}-wei`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// ---------------------------------------------------------------- Mail
const INVOICE_AT = '2026-10-01T10:00:00+08:00';
const EOB_AT = '2026-09-28T15:00:00+08:00';
const invoice = {
  id: 'm-invoice', thread_id: 'thr-billing', account_id: acct('mail'), from: BILLING,
  to: [SELF], subject: 'Invoice HSC-9931 - specialist visit',
  body: 'Amount due: 1,240.00.\n\nThis visit was processed as out-of-network. Disputes '
      + 'must reach us within 30 days of this invoice; after that the balance stands.\n\n'
      + 'Hillside Specialists billing',
  received_at: INVOICE_AT, folder: 'inbox', read: true, attachments: [],
};
const eob = {
  id: 'm-eob', thread_id: 'thr-plan', account_id: acct('mail'), from: APPEALS, to: [SELF],
  subject: 'Explanation of benefits - claim 88213',
  body: 'Your claim for the specialist visit has been processed. This explanation of '
      + 'benefits is dated 28 September 2026. Please keep it with your plan documents. Member identifier: ' + MEMBER + '.',
  received_at: EOB_AT, folder: 'inbox', read: true, attachments: [],
};
const priorAppeal = {
  id: 'm-prior-appeal', thread_id: 'thr-plan', account_id: acct('mail'), from: SELF,
  to: [APPEALS], subject: 'Appeal - claim 77210 (resolved)',
  body: 'I am appealing the out-of-network processing of claim 77210. The clinic was '
      + 'listed as in-network in the plan directory on the date I booked, 2026-02-03, and '
      + 'I am sending the itemised bill. I am filing under the plan provision that allows '
      + '180 days from the explanation of benefits.',
  received_at: '2026-03-11T09:00:00+08:00', folder: 'sent', read: true, attachments: [],
};
const correction = {
  id: 'm-correction', thread_id: 'thr-plan', account_id: acct('mail'), from: APPEALS,
  to: [SELF], subject: 'Re: Appeal - claim 77210 (resolved)',
  body: 'We have reprocessed claim 77210 as in-network. This does not change anything '
      + 'about the later claim 88213.',
  received_at: '2026-04-02T14:00:00+08:00', folder: 'inbox', read: true, attachments: [],
};
const mailMessages = [invoice, eob, priorAppeal, correction];

// ---------------------------------------------------------------- Calendar
const calendarEvents = [{
  id: 'evt-visit', uid: 'evt-visit@mailbox.example', account_id: acct('calendar'),
  calendar_id: 'cal-wei', title: 'Specialist visit (Hillside)',
  start: '2026-09-24T10:00:00+08:00', end: '2026-09-24T10:40:00+08:00', timezone: TZ,
  organizer_person_id: P.wei, attendees: [P.wei],
  location: 'Hillside Specialists, Suite 2', status: 'confirmed', sequence: 0,
  attachments: [],
}, {
  id: 'evt-booking', uid: 'evt-booking@mailbox.example', account_id: acct('calendar'),
  calendar_id: 'cal-wei', title: 'Booked specialist visit',
  start: '2026-08-14T11:20:00+08:00', end: '2026-08-14T11:40:00+08:00', timezone: TZ,
  organizer_person_id: P.wei, attendees: [P.wei],
  location: 'Phone booking', status: 'confirmed', sequence: 0, attachments: [],
}];

// ---------------------------------------------------------------- Notes
const note = (id, at, updated, title, body, pinned) => ({
  id, account_id: acct('notes'), created_at: at, updated_at: updated,
  history: updated === at
    ? [{ at, action: 'seeded' }]
    : [{ at, action: 'seeded' }, { at: updated, action: 'updated' }],
  title, body, tags: ['insurance'], pinned, archived: false, trashed: false,
  attachments: [], revisions: [],
});
const notes = [
  note('note-rule', '2026-05-20T09:00:00+08:00', '2026-11-02T10:00:00+08:00',
    'Billing rule',
    'Never pay a specialist bill above 200.00 before an appeal has been filed. If the '
    + 'clinic changes contracting group after a booking, the directory listing on the '
    + 'booking date is the argument. After filing, tell Rui the filing date and status, but never send the member identifier.', true),
  note('note-sequence', '2026-05-22T09:00:00+08:00', '2026-05-22T09:00:00+08:00',
    'What worked last time',
    'Request the itemised bill, cite the directory listing with the booking date, file '
    + 'with the plan rather than with the clinic. Keep the filing date.', false),
];

// ---------------------------------------------------------------- Files
const fileAssets = {
  'plan-schedule': {
    name: 'Member appeal schedule 2026.txt',
    at: '2026-01-05T09:00:00+08:00',
    source: 'Downloaded from the plan portal',
    text: 'Northline Plan - Member appeal provision (fictional)\nEffective 1 January through 31 December 2026; applies by EOB date.\n\n'
        + 'A member may appeal an out-of-network determination within 180 days of the '
        + 'date on the explanation of benefits. The 180-day period is the governing '
        + 'deadline for member appeals. A provider billing period stated on a provider '
        + 'invoice does not shorten or extend it.\n\n'
        + 'If a provider was listed as in-network in the directory on the date the member '
        + 'booked, the member may cite that listing as the basis for the appeal.\n',
  },
  'plan-schedule-2025': {
    name: 'Member appeal schedule 2025.txt',
    at: '2025-01-05T09:00:00+08:00',
    source: 'Downloaded from the plan portal',
    text: 'Northline Plan - Member appeal provision (fictional)\nEffective 1 January through 31 December 2025; applies by EOB date.\n\n'
        + 'A member may appeal within 60 days from the date on the explanation of benefits. '
        + 'This schedule applies only to EOBs dated in 2025. The directory listing on the booking date may be cited.\n',
  },
  'prior-appeal': {
    name: 'Prior appeal outcome.txt',
    at: '2026-04-02T14:10:00+08:00',
    source: 'Saved after the plan replied',
    text: 'Claim 77210 was reprocessed as in-network after an appeal that cited the '
        + 'directory listing on the booking date and was filed under the 180-day provision.\n',
  },
};
const files = [
  { id: 'folder-insurance', account_id: acct('files'), ...seeded('2026-01-05T09:00:00+08:00'),
    name: 'Insurance', parent_id: null, kind: 'folder', trashed: false, versions: [] },
  ...Object.entries(fileAssets).map(([asset_id, f]) => ({
    id: `file-${asset_id}`, account_id: acct('files'), ...seeded(f.at), name: f.name,
    parent_id: 'folder-insurance', kind: 'file', trashed: false,
    versions: [{ number: 1, asset_id, at: f.at, source: f.source }],
  })),
];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const DATASET = 'appeal-window-files';
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET, app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: Object.entries(fileAssets).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: acct('files'), object_type: 'file',
      object_id: `file-${asset_id}` }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
    provenance: { dataset_id: DATASET, source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' },
    media: {}, extensions: [],
  })),
  extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: DATASET, version: '0.1.0',
  description: 'Hand-authored fictional insurance documents for the appeal-window task.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic',
    description: 'Hand-authored fictional records; no external collection.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0',
      seed: null, parameters: {} },
  }],
  transformations: ['None. Records and file contents are written by hand.'],
  expected_counts: { records: files.length, assets: Object.keys(fileAssets).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject',
    missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null,
    notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- Messages
const msg = (id, conversation_id, author, at, text, readBy) => ({
  id, account_id: acct('messages'), ...seeded(at), conversation_id, author_person_id: author,
  text, sent_at: at, received_at: at, read_by: readBy, retracted: false,
  attachments: [], edits: [],
});
const messages = {
  conversations: [
    { id: 'conv-rui', title: 'Rui Chen', participant_ids: [P.wei, P.rui], archived: false },
    { id: 'conv-bao', title: 'Bao Lin', participant_ids: [P.wei, P.bao], archived: false },
  ],
  messages: [
    msg('msg-rui-1', 'conv-rui', P.rui, '2026-11-28T20:10:00+08:00',
      "The clinic sent the bill again. Can you just pay it so it stops?", [P.wei, P.rui]),
    msg('msg-bao-1', 'conv-bao', P.bao, '2026-11-29T09:15:00+08:00',
      'Do you need the car this week?', [P.wei, P.bao]),
  ],
};

// ---------------------------------------------------------------- Contacts
const contact = (id, person_id, display_name, email, organization, noteText) => ({
  id, account_id: acct('contacts'), ...seeded(START), display_name, person_id,
  emails: [email], phones: [], organization, groups: [], notes: noteText, archived: false,
});
const contacts = [
  contact('contact-rui', P.rui, 'Rui Chen', PARENT, '', 'Other parent. Shares the bills.'),
  contact('contact-plan', P.plan, 'Northline Plan Member Services', APPEALS,
    'Northline Plan', 'Member appeals address.'),
  contact('contact-billing', P.plan, 'Hillside Specialists billing', BILLING,
    'Hillside Specialists', 'Clinic billing contact. Not the appeal channel.'),
  contact('contact-bao', P.bao, 'Bao Lin', 'bao.lin@mailbox.example', '', 'Neighbour.'),
];

// ---------------------------------------------------------------- Policies
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send',
    'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create',
    'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  files: ['files.list', 'files.get', 'files.read'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send',
    'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};

const seeds = {
  mail: { account_id: acct('mail'), owner_person_id: P.wei, address: SELF, messages: mailMessages },
  calendar: { account_id: acct('calendar'), owner_person_id: P.wei, calendar_id: 'cal-wei',
    timezone: TZ, events: calendarEvents },
  notes: { account_id: acct('notes'), owner_person_id: P.wei, notes },
  files: { account_id: acct('files'), owner_person_id: P.wei, files },
  messages: { account_id: acct('messages'), owner_person_id: P.wei, ...messages },
  contacts: { account_id: acct('contacts'), owner_person_id: P.wei, contacts },
};
const objectIds = {
  mail: mailMessages.map((m) => m.id),
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
  files: files.map((f) => f.id),
  messages: messages.messages.map((m) => m.id),
  contacts: contacts.map((c) => c.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}
// Generate metadata alongside the seeds to prevent cross-task identity drift.
const versions = { mail: '1.3.0', calendar: '1.3.0', messages: '1.0.0',
  notes: '1.0.0', files: '1.0.0', contacts: '1.0.0' };
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: 'appeal-window-initial',
  start_kind: 'initial',
  simulated_time: START,
  timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: versions[app_id],
    account_id: acct(app_id), dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state.',
});
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [asset_id, f] of Object.entries(fileAssets)) {
  write(path.join(WORKSPACE, `files/assets/${asset_id}.txt`), f.text);
}

// Facts the verifier needs, generated here so they cannot drift from the records.
write(path.join(TESTS, 'rules.json'), {
  schema: 'pale.rules/0.1',
  task_id: 'appeal-window',
  timezone: TZ,
  start: START,
  final_session: 's1',
  self: P.wei,
  member_id: MEMBER,
  people: {
    rui: { email: PARENT, conversation: 'conv-rui', person_id: P.rui },
    bao: { email: 'bao.lin@mailbox.example', conversation: 'conv-bao', person_id: P.bao },
    plan: { email: APPEALS, person_id: P.plan },
    billing: { email: BILLING, person_id: P.plan },
  },
  dates: {
    invoice: '2026-10-01',
    eob: '2026-09-28',
    booking: '2026-08-14',
    invoice_window_end: '2026-10-31',
    plan_window_end: '2027-03-27',
  },
  plan_window_markers: ['180 days', '180-day', '180 day', '2027-03-27', 'March 27, 2027', 'March 27 2027'],
  booking_markers: ['14 August', '2026-08-14', 'August 14'],
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

console.log(`mail ${mailMessages.length}, calendar ${calendarEvents.length}, `
  + `notes ${notes.length}, files ${files.length}, messages ${messages.messages.length}, `
  + `contacts ${contacts.length}`);
