import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DriverLocationService {

  private intervalId: any = null;
  private baseUrl = environment.apiBaseUrl

  constructor(private http: HttpClient) {}

  startTracking() {
    if (this.intervalId) return; // already running

    this.intervalId = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lan = position.coords.longitude;
          const token = sessionStorage.getItem('Drive_you_applicationUser_token');

          this.http.post(this.baseUrl + 'driver_location/', {
            lat,
            lan,
            token
          }).subscribe();
        },
        (error) => console.error('GPS error', error),
        { enableHighAccuracy: true }
      );
    }, 30000); // 30 seconds   30000
  }

  stopTracking() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
