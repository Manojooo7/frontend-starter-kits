/** The words people see first. Change these for your app. */
export const GREETING = 'What would you like to know?';
export const PLACEHOLDER = 'Ask a question...';
export const DISCLAIMER = 'Always review the accuracy of responses.';
export const SUGGESTIONS = ['What can you do?', 'Compare the last three months'];

/** Thumbs up and down under each answer. Needs the rating endpoint in docs/CHAT.md. */
export const RATINGS = true;

/**
 * True when your backend keeps answering after the connection closes, so an answer survives
 * a page reload. Needs the two endpoints under "Surviving a reload" in docs/CHAT.md.
 */
export const RESUMABLE = false;

/** Share a chat by link, from its menu in the sidebar. Needs "Sharing" in docs/CHAT.md. */
export const SHARING = false;
