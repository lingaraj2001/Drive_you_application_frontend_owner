import { CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { inject, PLATFORM_ID  } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export const authGuard: CanActivateFn = (route, state) => {

  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  // 🚨 Guard against SSR
  if (!isPlatformBrowser(platformId)) {  // this isPlatformBrowser ensure that the code is run only on the browser not in local.
    return false; // or true based on your requirement
  }

  const token = sessionStorage.getItem('Drive_you_applicationUser_token');

  if (token) {
    return true;
  }

  router.navigate(['/user-login'],{
    queryParams: { returnUrl: state.url }
  });
  return false;
};
