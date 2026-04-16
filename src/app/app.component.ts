import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DriverLocationService } from './services/driver-location.service';
import { AuthService } from './services/auth.service';
import { jwtDecode } from 'jwt-decode';
import { TripNotificationComponent } from './trip-notification/trip-notification.component';
import { OwnerTripBarComponent } from './owner-trip-bar/owner-trip-bar.component';
import { BottomNavComponent } from './bottom-nav/bottom-nav.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    // TripNotificationComponent
    OwnerTripBarComponent,
    BottomNavComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'django_frontend';
  role_id: any

  constructor(
    private driverLocationService: DriverLocationService,
    private authService: AuthService
  ) { }

  ngOnInit() {
    if (this.authService.isLoggedIn() && this.authService.isDriver()) {
      console.log('🚗 Driver detected, starting location tracking');
      this.driverLocationService.startTracking();
    }
  }

}
