import { Types } from 'mongoose';

export type UserRole = 'attendee' | 'organizer';

export interface AuthUser {
  id: string;
  objectId: Types.ObjectId;
  email: string;
  name: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
