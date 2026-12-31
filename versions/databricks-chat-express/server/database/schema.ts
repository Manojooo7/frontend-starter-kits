/** The tables. After a change, run `pnpm db:generate` and commit the new file in `migrations/`. */
import {
  bigint,
  boolean,
  index,
  json,
  pgSchema,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { Message, Rating } from '../store.ts';

/** A schema of its own, because an app may not create tables in `public`. */
export const SCHEMA = 'chat_app';
export const schema = pgSchema(SCHEMA);

export const chats = schema.table(
  'chats',
  {
    id: text().primaryKey(),
    userId: text().notNull(),
    title: text().notNull(),
    shared: boolean().notNull().default(false),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.userId, table.updatedAt)],
);

export const messages = schema.table(
  'messages',
  {
    chatId: text()
      .notNull()
      .references(() => chats.id, { onDelete: 'cascade' }),
    id: text().notNull(),
    /** Gives the order. */
    position: bigint({ mode: 'number' }).generatedAlwaysAsIdentity(),
    role: text().$type<Message['role']>().notNull(),
    // Not jsonb, which refuses some characters that a tool can return.
    parts: json().$type<Message['parts']>().notNull(),
    rating: text().$type<Rating>(),
    /** The MLflow trace of this answer, and the rating's id there. */
    traceId: text(),
    assessmentId: text(),
  },
  (table) => [primaryKey({ columns: [table.chatId, table.id] })],
);
