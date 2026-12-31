import { HttpInterceptorFn } from '@angular/common/http';

// Attaches the JWT as an Authorization Bearer header on outgoing API calls (excluding the login request).
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.endsWith('/auth') || req.url.endsWith('/auth/register')) {
    return next(req);
  }

  const token = sessionStorage.getItem('token');
  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    }),
  );
};
