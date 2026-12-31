/**
 * Answers being written right now. They belong to the server, not to a connection: a
 * reloaded page picks its answer up again, and only Stop ends one early.
 *
 * Kept in memory, so this works for one server. A Databricks app is one server.
 */
import type { Response } from 'express';
import { UI_MESSAGE_STREAM_HEADERS, type UIMessageChunk } from 'ai';
import type { Message } from './store.ts';

const KEEP_MS = 60_000;
const PING_MS = 15_000;

export class RunningAnswer {
  /** The conversation up to this answer. Set once the question is saved. */
  messages?: Message[];
  isRunning = true;
  /** Settles once the answer is saved, or given up. */
  readonly ended: Promise<void>;
  readonly #stopper = new AbortController();
  readonly #events: string[] = [];
  readonly #readers = new Set<(event: string | null) => void>();
  #settle: () => void = () => undefined;

  constructor() {
    this.ended = new Promise((resolve) => {
      this.#settle = resolve;
    });
  }

  /** Fires when the user presses Stop. */
  get signal() {
    return this.#stopper.signal;
  }

  stop() {
    this.#stopper.abort();
  }

  send(chunk: UIMessageChunk) {
    const event = `data: ${JSON.stringify(chunk)}\n\n`;
    this.#events.push(event);
    for (const read of this.#readers) read(event);
  }

  end() {
    this.isRunning = false;
    for (const read of this.#readers) read(null);
    this.#settle();
  }

  /** Sends the whole answer so far, then the rest as it is written. */
  pipe(res: Response) {
    res.writeHead(200, UI_MESSAGE_STREAM_HEADERS);
    res.write(this.#events.join(''));
    if (!this.isRunning) return void res.end();

    // Keeps proxies from closing a connection that is quiet for a while.
    const ping = setInterval(() => res.write(': ping\n\n'), PING_MS);
    const read = (event: string | null) => (event === null ? res.end() : res.write(event));
    this.#readers.add(read);
    res.on('close', () => {
      clearInterval(ping);
      this.#readers.delete(read);
    });
  }
}

export class RunningAnswers {
  readonly #answers = new Map<string, RunningAnswer>();

  // The user is part of the key, so nobody can reach someone else's answer.
  static readonly #key = (userId: string, chatId: string) => JSON.stringify([userId, chatId]);

  get(userId: string, chatId: string) {
    return this.#answers.get(RunningAnswers.#key(userId, chatId));
  }

  /** A chat has one answer at a time: starting another stops the first. */
  start(userId: string, chatId: string) {
    const key = RunningAnswers.#key(userId, chatId);
    this.#answers.get(key)?.stop();
    const answer = new RunningAnswer();
    this.#answers.set(key, answer);
    // For a page that lost its connection just before the end.
    const forget = () => {
      if (this.#answers.get(key) === answer) this.#answers.delete(key);
    };
    void answer.ended.then(() => setTimeout(forget, KEEP_MS).unref());
    return answer;
  }

  /** Before the server exits: ends every answer and waits until they are saved. */
  async stopAll() {
    const running = [...this.#answers.values()].filter(({ isRunning }) => isRunning);
    for (const answer of running) answer.stop();
    await Promise.all(running.map(({ ended }) => ended));
  }
}
