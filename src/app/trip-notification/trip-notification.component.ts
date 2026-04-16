import { Component } from '@angular/core';
import { DriverSocketService } from '../services/driver-socket.service';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-trip-notification',
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
  ],
  templateUrl: './trip-notification.component.html',
  styleUrl: './trip-notification.component.css'
})
export class TripNotificationComponent {

  trip: any = null;
  private baseUrl = environment.apiBaseUrl;
  isProcessing = false;

  constructor(
    private socketService: DriverSocketService,
    private http: HttpClient
  ) {
    this.socketService.currentTrip$.subscribe(trip => {
      this.trip = trip;
    });
  }

  acceptTrip() {
    if (!this.trip) return;

    this.isProcessing = true;

    const payload = {
      booking_id: this.trip.booking_id,
      token: sessionStorage.getItem('Drive_you_applicationUser_token')
    };

    this.http.post(this.baseUrl + 'accept_trip/', payload)
      .subscribe({
        next: () => {
          this.closeAndShowNext();
        },
        error: () => {
          this.closeAndShowNext();
        }
      });
  }

  cancelTrip() {
    this.closeAndShowNext();
  }

  private closeAndShowNext() {
    this.isProcessing = false;
    this.socketService.clearCurrentTrip();
    this.socketService.showNextTrip();
  }
}