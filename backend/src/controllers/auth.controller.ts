import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { clearAuthCookie, setAuthCookie } from '../utils/jwt';
import * as authService from '../services/auth.service';

export const register = asyncHandler(async (req, res: Response) => {
  const result = await authService.registerUser(req.body);
  setAuthCookie(res, result.token);
  const { token: _token, ...payload } = result;
  return sendSuccess(res, payload, 'Account created successfully.', 201);
});

export const login = asyncHandler(async (req, res: Response) => {
  const result = await authService.loginUser(req.body);
  setAuthCookie(res, result.token);
  const { token: _token, ...payload } = result;
  return sendSuccess(res, payload, 'Signed in successfully.');
});

export const logout = asyncHandler(async (_req, res: Response) => {
  clearAuthCookie(res);
  return sendSuccess(res, null, 'Signed out successfully.');
});

export const me = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const session = await authService.getSessionData(req.auth.userId, req.auth.businessId);
  return sendSuccess(res, session, 'Session loaded.');
});

export const switchBusiness = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const result = await authService.switchBusiness(req.auth.userId, req.body.businessId);
  setAuthCookie(res, result.token);
  const { token: _token, ...payload } = result;
  return sendSuccess(res, payload, 'Switched business successfully.');
});

export const forgotPassword = asyncHandler(async (req, res: Response) => {
  const result = await authService.requestPasswordReset(req.body.email);
  return sendSuccess(res, result, result.message);
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
  const result = await authService.resetPassword(req.body.token, req.body.password);
  return sendSuccess(res, result, result.message);
});

export const updateProfile = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const user = await authService.updateProfile(req.auth.userId, req.body);
  return sendSuccess(res, user, 'Profile updated successfully.');
});
