import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '../constants/errorCodes.ts';
import { env } from '../config/env.ts';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.nodeEnv === 'test' ? 1000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      code: ERROR_CODES.RATE_LIMITED,
      message: 'Too many requests. Please slow down and try again shortly.',
      error: 'Too many requests. Please slow down and try again shortly.',
      errors: [],
    });
  },
});

export const publicDiscoveryRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.nodeEnv === 'test' ? 1000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      code: ERROR_CODES.RATE_LIMITED,
      message: 'Search rate limit exceeded. Please wait a minute before retrying.',
      error: 'Search rate limit exceeded. Please wait a minute before retrying.',
      errors: [],
    });
  },
});

// Per-email login failure throttle (5 failures -> 5 min lockout)
class LoginThrottleTracker {
  private failures = new Map<string, { count: number; resetAt: number }>();

  check(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const entry = this.failures.get(key);
    if (!entry) return { allowed: true };
    if (now > entry.resetAt) {
      this.failures.delete(key);
      return { allowed: true };
    }
    if (entry.count >= 5) {
      return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
    }
    return { allowed: true };
  }

  recordFailure(key: string): void {
    const now = Date.now();
    const entry = this.failures.get(key);
    if (!entry || now > entry.resetAt) {
      this.failures.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
    } else {
      entry.count += 1;
    }
  }

  clear(key: string): void {
    this.failures.delete(key);
  }
}

export const loginThrottle = new LoginThrottleTracker();
