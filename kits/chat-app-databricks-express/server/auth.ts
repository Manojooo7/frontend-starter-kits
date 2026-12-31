/**
 * Who is signed in. Databricks puts the user's identity in headers on every request.
 * They can be trusted only because Databricks sits in front and sets them: never expose
 * this server directly to the internet.
 */
import type { Request, RequestHandler, Response } from 'express';
import type { Config } from './config.ts';
import type { Workspace } from './workspace.ts';

export interface User {
  id: string;
  name: string;
  email: string;
  /** The user's own Databricks token. Only when user authorization is on for the app. */
  token?: string;
}

function findUser(req: Request, config: Config): User | null {
  const email = req.get('x-forwarded-email') ?? config.devUserEmail;
  if (!email) return null;
  return {
    id: req.get('x-forwarded-user') ?? email,
    name: req.get('x-forwarded-preferred-username') ?? email,
    email,
    token: req.get('x-forwarded-access-token'),
  };
}

/** Lets only signed-in people through. Behind it, `userOf(res)` is the user. */
export const requireUser =
  (config: Config): RequestHandler =>
  (req, res, next) => {
    const user = findUser(req, config);
    if (!user) return void res.status(401).json({ message: 'Not signed in.' });
    Object.assign(res.locals, { user });
    next();
  };

export const userOf = (res: Response) => res.locals.user as User;

/** The browser's Databricks cookie would sign another site's request too. */
export const refuseOtherSites: RequestHandler = (req, res, next) => {
  const site = req.get('sec-fetch-site') ?? 'same-origin';
  if (!['GET', 'HEAD'].includes(req.method) && site !== 'same-origin') {
    return void res.status(403).json({ message: 'Cross-site request refused.' });
  }
  next();
};

interface Me {
  groups?: { display: string }[];
}

/** `GET /api/_app/me`: the user and their roles. */
export const sendMe =
  (config: Config, workspace: Workspace): RequestHandler =>
  async (_req, res) => {
    const { id, name: fullName, email, token } = userOf(res);
    let roles = ['member'];
    if (config.roleGroups.length > 0 && !config.devUserEmail) {
      // Fail instead of guessing: a wrong role is worse than a retry button.
      if (!token) throw new Error('ROLE_GROUPS is set but no user token came. See SIGN-IN.md.');
      const me = await workspace.call<Me>('/api/2.0/preview/scim/v2/Me', { token });
      const groups = new Set(me.groups?.map(({ display }) => display));
      roles = config.roleGroups.filter(([, group]) => groups.has(group)).map(([role]) => role);
    }
    res.json({ id, name: fullName, email, roles: [...new Set(roles)] });
  };
