'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BrandLogo } from '@/components/common/brand-logo';
import { Loading } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSession } from '../hooks/use-session';
import { destinationAfterLogin } from '../utils/login-navigation';
import { Login } from './login';

export function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  // A rejected API session requires an explicit login, even if a cached session still exists.
  const { actor, checking, authError, checkAuth } = useSession({
    autoCheck: params.get('reason') !== 'session-expired',
  });
  const returnTo = params.get('next');

  useEffect(() => {
    if (actor) router.replace(destinationAfterLogin(returnTo, actor));
  }, [actor, returnTo, router]);

  if (checking || actor)
    return (
      <div className="boot min-h-screen flex flex-col items-center justify-center">
        <BrandLogo />
        <Loading />
      </div>
    );

  const notice =
    authError ||
    (params.get('reason') === 'session-expired'
      ? 'Sesi Anda berakhir atau akses berubah. Silakan masuk kembali.'
      : '');

  return (
    <>
      {notice && (
        <Alert variant="warning" className="fixed inset-x-0 top-0 z-100">
          <AlertDescription className="items-center justify-center">
            {notice}
            {authError && (
              <Button onClick={checkAuth} variant="ghost">Coba lagi</Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      <Login onSuccess={checkAuth} />
    </>
  );
}
