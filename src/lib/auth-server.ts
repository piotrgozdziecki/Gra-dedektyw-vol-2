import { getAdminAuth } from './firebase-admin.ts';

export interface VerifiedAuthUser {
  uid: string;
  email: string | null;
  name: string | null;
}

export type VerifyAuthResult =
  | { ok: true; user: VerifiedAuthUser }
  | { ok: false; status: 401 | 403; error: string };

export async function verifyBearerRequest(req: Request): Promise<VerifyAuthResult> {
  const header = req.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Wymagane logowanie, aby uzyskać dostęp do archiwum.',
    };
  }

  const token = header.slice(7).trim();
  if (!token || token.length > 8192) {
    return {
      ok: false,
      status: 401,
      error: 'Nieprawidłowy token sesji.',
    };
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return {
      ok: true,
      user: {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        name: typeof decoded.name === 'string' ? decoded.name : null,
      },
    };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Sesja wygasła lub jest nieprawidłowa. Zaloguj się ponownie.',
    };
  }
}
