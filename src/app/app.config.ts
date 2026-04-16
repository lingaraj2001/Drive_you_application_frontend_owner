import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { provideAnimations } from '@angular/platform-browser/animations';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideIonicAngular(),   // ✅ REQUIRED for Ionic
    provideRouter(routes),
    provideHttpClient(),     // ✅ FIXES YOUR ERROR
    provideAnimations()
  ]
};