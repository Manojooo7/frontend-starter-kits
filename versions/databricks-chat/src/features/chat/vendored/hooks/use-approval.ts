// From databricks/app-templates, changed for this kit. License: ../LICENSE (Databricks use only).
import type { UseChatHelpers } from '@ai-sdk/react';
import { useMemo, useState } from 'react';
import type { ChatMessage } from '../../types';

type Helpers = Pick<UseChatHelpers<ChatMessage>, 'addToolApprovalResponse' | 'sendMessage'> & {
  readOnly: boolean;
};

export interface Approval {
  submit: (id: string, approved: boolean) => Promise<void>;
  /** The request being answered right now. */
  pendingId: string | null;
  readOnly: boolean;
}

/** Lets the user allow or deny a tool before it runs. */
export function useApproval({ addToolApprovalResponse, sendMessage, readOnly }: Helpers): Approval {
  const [pendingId, setPendingId] = useState<string | null>(null);

  return useMemo(
    () => ({
      readOnly,
      pendingId,
      submit: async (id, approved) => {
        setPendingId(id);
        try {
          await addToolApprovalResponse({ id, approved });
          // Without a message this sends the conversation as it is, so the agent
          // can go on. After a "no" there is nothing left to run.
          if (approved) await sendMessage();
        } finally {
          setPendingId(null);
        }
      },
    }),
    [readOnly, pendingId, addToolApprovalResponse, sendMessage],
  );
}
