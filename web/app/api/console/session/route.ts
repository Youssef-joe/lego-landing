import { isAdminRequest } from '@/lib/waitlist/admin-auth';

export const dynamic = 'force-dynamic';

/** Whether this browser holds an admin session. Signing in reuses /api/admin/login. */
export async function GET(req: Request) {
  return Response.json({ authed: isAdminRequest(req) });
}
