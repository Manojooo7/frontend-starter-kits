/** A pretend Databricks workspace for the tests: sign-in, a model, an agent and MLflow. */
import http, { type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface Call {
  method: string;
  path: string;
  token?: string;
  body: Record<string, unknown>;
}

const open: Server[] = [];

export async function listen(server: Server) {
  open.push(server);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

export function closeServers() {
  for (const server of open.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
}

type Event = Record<string, unknown>;
const send = (res: ServerResponse, event: Event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

/** What a model answers with, in the OpenAI-style format Databricks uses. */
export const chunk = (delta: Event, finish: string | null = null): Event => ({
  id: 'c',
  created: 1,
  model: 'm',
  object: 'chat.completion.chunk',
  choices: [{ index: 0, delta, finish_reason: finish }],
});
export const words = (...texts: string[]) => [
  ...texts.map((content) => chunk({ content })),
  chunk({}, 'stop'),
];
const item = (value: Event, more: Event = {}): Event => ({
  type: 'response.output_item.done',
  item: value,
  ...more,
});
/** The same for an agent. */
export const agentText = (text: string, traceId?: string) =>
  item(
    { type: 'message', role: 'assistant', id: 'msg', content: [{ type: 'output_text', text }] },
    traceId ? { databricks_output: { trace: { info: { trace_id: traceId } } } } : {},
  );
export const agentItem = item;

export interface FakeWorkspace {
  url: string;
  calls: Call[];
  /** One entry for each time the model is asked. A number is an error status. */
  answers: (Event[] | number)[];
  /** Holds every answer after its first event until called. */
  hold: () => () => void;
  /** Settles when a held answer's connection is closed from the other side. */
  hungUp: Promise<void>;
}

export async function fakeWorkspace(task = 'llm/v1/chat'): Promise<FakeWorkspace> {
  const calls: Call[] = [];
  const answers: FakeWorkspace['answers'] = [];
  let gate = Promise.resolve();
  let noteHangUp: () => void = () => undefined;
  const hungUp = new Promise<void>((resolve) => {
    noteHangUp = resolve;
  });

  const answer = async (res: ServerResponse) => {
    const events = answers.shift() ?? words('Hello');
    if (typeof events === 'number') {
      res.writeHead(events, { 'Content-Type': 'application/json' });
      return void res.end('{"message":"secret detail"}');
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.on('close', () => !res.writableEnded && noteHangUp());
    for (const [index, event] of events.entries()) {
      send(res, event);
      if (index === 0) await gate;
    }
    res.end('data: [DONE]\n\n');
  };

  const replies: Record<string, unknown> = {
    '/oidc/v1/token': { access_token: 'app-token', expires_in: 3600 },
    '/api/2.0/serving-endpoints/bot': { task },
    '/api/2.0/preview/scim/v2/Me': { groups: [{ display: 'app-admins' }, { display: 'other' }] },
  };
  const url = await listen(
    http.createServer((req, res) => {
      let text = '';
      req.on('data', (part: Buffer) => (text += part.toString()));
      req.on('end', () => {
        const path = req.url ?? '';
        const json = req.headers['content-type']?.includes('json');
        const token = req.headers.authorization?.replace('Bearer ', '');
        const body = json && text ? (JSON.parse(text) as Event) : {};
        calls.push({ method: req.method ?? '', path, token, body });
        if (path.startsWith('/serving-endpoints/')) return void answer(res);
        const reply = path.includes('/assessments')
          ? { assessment: { assessment_id: 'as1' } }
          : replies[path];
        res.writeHead(reply ? 200 : 404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(reply ?? {}));
      });
    }),
  );

  return {
    url,
    calls,
    answers,
    hungUp,
    hold: () => {
      let release: () => void = () => undefined;
      gate = new Promise((resolve) => {
        release = resolve;
      });
      return release;
    },
  };
}
