import express from 'express';
import { getRequestUser } from './middleware';

export const getActor = (req: express.Request) => {
  const user = getRequestUser(req);

  return {
    actorUserId: user && typeof user === 'object' && 'id' in user ? Number(user.id) : null,
    actorRole: user && typeof user === 'object' && 'type' in user ? String(user.type) : null,
  };
};
