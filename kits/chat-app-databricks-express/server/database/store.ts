import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import type { Sql } from 'postgres';
import { LIST_LIMIT, titleOf, type Store } from '../store.ts';
import { chats, messages, SCHEMA } from './schema.ts';

const summary = {
  id: chats.id,
  title: chats.title,
  shared: chats.shared,
  updatedAt: chats.updatedAt,
};
const ownChat = (userId: string, chatId: string) =>
  and(eq(chats.id, chatId), eq(chats.userId, userId));
const oneMessage = (chatId: string, id: string) =>
  and(eq(messages.chatId, chatId), eq(messages.id, id));

/** Saved chats in Postgres. Creates or updates the tables first. */
export async function createDatabaseStore(sql: Sql, migrationsFolder: string): Promise<Store> {
  const db = drizzle(sql, { casing: 'snake_case' });
  await migrate(db, { migrationsFolder, migrationsSchema: SCHEMA });

  type Reader = Pick<typeof db, 'select'>;
  const messagesOf = async (chatId: string, from: Reader = db) => {
    const rows = await from
      .select()
      .from(messages)
      .where(eq(messages.chatId, chatId))
      .orderBy(asc(messages.position));
    return rows.map(({ id, role, parts, rating }) => ({
      id,
      role,
      parts,
      ...(rating ? { metadata: { rating } } : {}),
    }));
  };
  /** Until the transaction ends, no one else can add to this chat. */
  const lock = async (tx: Reader, chatId: string) => {
    const [chat] = await tx.select().from(chats).where(eq(chats.id, chatId)).for('update');
    return chat;
  };

  return {
    list: async (userId) => {
      const rows = await db
        .select(summary)
        .from(chats)
        .where(eq(chats.userId, userId))
        .orderBy(desc(chats.updatedAt))
        .limit(LIST_LIMIT);
      return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
    },

    find: async (chatId) => {
      const [chat] = await db.select().from(chats).where(eq(chats.id, chatId));
      if (!chat) return null;
      const updatedAt = chat.updatedAt.toISOString();
      return { ...chat, updatedAt, messages: await messagesOf(chatId) };
    },

    addQuestion: (userId, chatId, question) =>
      db.transaction(async (tx) => {
        await tx
          .insert(chats)
          .values({ id: chatId, userId, title: titleOf(question) })
          .onConflictDoNothing();
        const chat = await lock(tx, chatId);
        if (chat?.userId !== userId) return null;

        const [known] = await tx.select().from(messages).where(oneMessage(chatId, question.id));
        if (known) {
          const later = gte(messages.position, known.position);
          await tx.delete(messages).where(and(eq(messages.chatId, chatId), later));
        }
        const { id, role, parts } = question;
        await tx.insert(messages).values({ chatId, id, role, parts });
        await tx.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chatId));
        return messagesOf(chatId, tx);
      }),

    saveAnswer: (chatId, afterId, { id, role, parts }, traceId) =>
      db.transaction(async (tx) => {
        if (!(await lock(tx, chatId))) return;
        const last = (await messagesOf(chatId, tx)).at(-1);
        if (last?.id !== afterId) return;
        await tx
          .insert(messages)
          .values({ chatId, id, role, parts, traceId })
          .onConflictDoUpdate({
            target: [messages.chatId, messages.id],
            set: { parts, traceId },
          });
        await tx.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chatId));
      }),

    rate: async (userId, chatId, messageId, rating) => {
      const [chat] = await db.select().from(chats).where(ownChat(userId, chatId));
      if (!chat) return null;
      const [rated] = await db
        .update(messages)
        .set({ rating })
        .where(and(oneMessage(chatId, messageId), eq(messages.role, 'assistant')))
        .returning({ traceId: messages.traceId, assessmentId: messages.assessmentId });
      return rated ?? null;
    },

    saveAssessment: async (chatId, messageId, assessmentId) => {
      await db.update(messages).set({ assessmentId }).where(oneMessage(chatId, messageId));
    },

    share: async (userId, chatId, shared) => {
      const found = await db
        .update(chats)
        .set({ shared })
        .where(ownChat(userId, chatId))
        .returning({ id: chats.id });
      return found.length > 0;
    },

    remove: async (userId, chatId) => {
      await db.delete(chats).where(ownChat(userId, chatId));
    },

    close: () => sql.end({ timeout: 5 }),
  };
}
