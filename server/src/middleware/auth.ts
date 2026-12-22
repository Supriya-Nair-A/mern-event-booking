import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { UserRole } from '../types/express';
import { ApiError } from '../utils/ApiError';
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/jwt';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = req.cookies?.[ACCESS_COOKIE] || bearer;

    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }

    const payload = verifyAccessToken(token);
    if (!mongoose.Types.ObjectId.isValid(payload.sub)) {
      throw new ApiError(401, 'Invalid session');
    }

    const user = await User.findById(payload.sub).lean();
    if (!user) {
      throw new ApiError(401, 'Account not found');
    }

    req.user = {
      id: user._id.toString(),
      objectId: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(new ApiError(401, 'Invalid or expired access token'));
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}
