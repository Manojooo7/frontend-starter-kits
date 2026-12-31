import { addDays, subDays } from 'date-fns';
import { MockError, type MockRequest, type MockRoute } from '@/shared/mocks/mockApi';
import { toIsoDate } from '@/shared/utils/dateInput';
import { requestTotal, toDraft } from './draft';
import { requestSchema } from './schema';
import {
  DEPARTMENTS,
  type RequestDraft,
  type RequestItem,
  type RequestRecord,
  type RequestRow,
  type RequestStatus,
} from './types';

const SAMPLES = [
  { title: 'Laptops for new starters', category: 'Hardware', name: 'Laptop', unitPrice: 1450 },
  { title: 'Design tool licences', category: 'Software', name: 'Yearly seat', unitPrice: 180 },
  { title: 'Security review', category: 'Services', name: 'Day of work', unitPrice: 950 },
  { title: 'Customer visit in Berlin', category: 'Travel', name: 'Flight', unitPrice: 320.5 },
  { title: 'Desk monitors', category: 'Hardware', name: '27-inch monitor', unitPrice: 289.99 },
  { title: 'Stand at the trade fair', category: 'Other', name: 'Stand', unitPrice: 2400 },
  { title: 'Error tracking', category: 'Software', name: 'Month of use', unitPrice: 99 },
];
const PEOPLE = ['Amara Okafor', 'Ben Carter', 'Chen Wei', 'Diana Lopez'];
const NOW = new Date();

function sampleStatus(index: number): RequestStatus {
  if (index < 2) return 'draft';
  if (index < 7) return 'submitted';
  return index % 5 === 0 ? 'rejected' : 'approved';
}

/** One request every nine days or so, back from today, so the dashboard always has data. */
function sample(index: number): RequestRecord {
  const { title, category, name, unitPrice } = SAMPLES[index % SAMPLES.length]!;
  const status = sampleStatus(index);
  const submitted = subDays(NOW, index * 9 + (index % 4));
  const items: RequestItem[] = [{ name, quantity: (index % 6) + 1, unitPrice }];
  const isDecided = status === 'approved' || status === 'rejected';
  return {
    id: `request-${index + 1}`,
    number: `REQ-${1080 - index}`,
    title,
    category,
    otherCategory: category === 'Other' ? 'Events' : '',
    department: DEPARTMENTS[(index * 3) % DEPARTMENTS.length]!,
    priority: ['Normal', 'High', 'Low', 'Normal'][index % 4]!,
    neededBy: toIsoDate(addDays(submitted, 30)),
    reason: 'Needed for the work planned this quarter.',
    items,
    status,
    requestedBy: PEOPLE[index % PEOPLE.length]!,
    total: requestTotal(items),
    updatedAt: submitted.toISOString(),
    submittedAt: status === 'draft' ? null : submitted.toISOString(),
    decidedAt: isDecided ? addDays(submitted, (index % 5) + 2).toISOString() : null,
  };
}

const requests = Array.from({ length: 80 }, (_, index) => sample(index));
let nextNumber = 1081;

export const mockRequests = () => requests;

function find({ params }: MockRequest) {
  const record = requests.find((request) => request.id === params.get('id'));
  if (!record) throw new MockError(404, { message: 'This request does not exist.' });
  return record;
}

function findDraft(request: MockRequest) {
  const record = find(request);
  if (record.status !== 'draft') {
    throw new MockError(409, { message: 'This request was already submitted.' });
  }
  return record;
}

const changed = (draft: RequestDraft) => ({
  ...draft,
  total: requestTotal(draft.items),
  updatedAt: new Date().toISOString(),
});

function toRow(record: RequestRecord): RequestRow {
  const { id, number, title, department, priority, status, requestedBy, total } = record;
  const { updatedAt, submittedAt, decidedAt } = record;
  return {
    ...{ id, number, title, department, priority, status, requestedBy, total },
    ...{ updatedAt, submittedAt, decidedAt },
  };
}

export const requestMocks: MockRoute[] = [
  { method: 'get', path: '/requests', handle: () => requests.map(toRow) },
  { method: 'get', path: '/requests/:id', handle: find },
  {
    method: 'post',
    path: '/requests',
    handle: ({ body }) => {
      const record: RequestRecord = {
        ...changed(body as RequestDraft),
        id: crypto.randomUUID(),
        number: `REQ-${nextNumber++}`,
        status: 'draft',
        requestedBy: 'You',
        submittedAt: null,
        decidedAt: null,
      };
      requests.unshift(record);
      return record;
    },
  },
  {
    method: 'put',
    path: '/requests/:id',
    handle: (request) => Object.assign(findDraft(request), changed(request.body as RequestDraft)),
  },
  {
    method: 'post',
    path: '/requests/:id/submit',
    handle: (request) => {
      const record = findDraft(request);
      if (!requestSchema.safeParse(toDraft(record)).success) {
        throw new MockError(422, { message: 'This request is not complete yet.' });
      }
      return Object.assign(record, { status: 'submitted', submittedAt: new Date().toISOString() });
    },
  },
  {
    method: 'delete',
    path: '/requests/:id',
    handle: (request) => {
      requests.splice(requests.indexOf(findDraft(request)), 1);
      return null;
    },
  },
];
