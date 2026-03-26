import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules, withHashLocation } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import Swal from 'sweetalert2';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { tokenInterceptor } from './app/core/interceptors/token.interceptor';

// --- SWEETALERT IONIC FIX ---
// Globally override Swal.fire to always use .
// This prevents SweetAlert from collapsing the Ionic layout framework to 0px.
const originalSwalFire = Swal.fire.bind(Swal);
(Swal as any).fire = function(...args: any[]) {
  if (args.length > 0 && typeof args[0] === 'string') {
    return originalSwalFire({
      title: args[0],
      html: args[1] || '',
      icon: args[2] || undefined, });
  } else if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
    args[0].heightAuto = false;
    return originalSwalFire(args[0]);
  }
  return originalSwalFire(...args);
};

// Function to provide router with HashLocationStrategy (Fixes 404 on refresh)
const provideAppRouter = () => provideRouter(
  routes, 
  withPreloading(PreloadAllModules), 
  withHashLocation()
);

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular({
      mode: 'md',
    }),
    provideAppRouter(),
    provideHttpClient(withInterceptors([tokenInterceptor]))
  ],
});

