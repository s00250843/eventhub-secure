import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthCustomService } from './auth-custom.service';

export const analyticsGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthCustomService);
  const router = inject(Router);

  if (!authService.isAuthenticated$.value) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  const role = authService.currentUser$.value?.role;
  if (role === 'organiser' || role === 'admin') {
    return true;
  }

  return router.createUrlTree(['/events']);
};
