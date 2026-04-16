import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ToastController, IonicModule } from '@ionic/angular';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-active-trip',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './active-trip.component.html',
  styleUrl: './active-trip.component.css'
})
export class ActiveTripComponent implements OnInit, OnDestroy {

  private baseUrl = environment.apiBaseUrl;

  // Trip data
  tripData: any = null;
  bookingId: number = 0;

  // OTP
  otpInput: string = '';
  showOtpDialog: boolean = false;

  // Trip states
  tripStatus: 'navigating_to_pickup' | 'waiting_for_otp' | 'trip_started' | 'completed' = 'navigating_to_pickup';

  // Map
  map: any;
  directionsService: any;
  directionsRenderer: any;
  driverMarker: any;

  // Location tracking
  locationInterval: any;
  currentLat: number = 0;
  currentLng: number = 0;

  // UI states
  isLoading: boolean = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {
    // Get trip data from navigation state or route params
    this.tripData = history.state.tripData;
    this.bookingId = this.tripData?.booking_id;

    if (!this.tripData) {
      this.showToast('No trip data found', 'danger');
      this.router.navigate(['/driver/dashboard']);
      return;
    }

    console.log('📋 Active trip data:', this.tripData);

    // Initialize map
    this.initializeMap();

    // Start location tracking
    this.startLocationTracking();

    // Set initial status
    this.tripStatus = 'navigating_to_pickup';
  }

  ngOnDestroy() {
    // Stop location tracking
    if (this.locationInterval) {
      clearInterval(this.locationInterval);
    }
  }

  initializeMap() {
    // Get current location
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          this.currentLat = position.coords.latitude;
          this.currentLng = position.coords.longitude;

          // Initialize map centered on current location
          this.map = new google.maps.Map(document.getElementById('map')!, {
            center: { lat: this.currentLat, lng: this.currentLng },
            zoom: 14,
            styles: [
              {
                featureType: 'poi',
                stylers: [{ visibility: 'off' }]
              }
            ]
          });

          // Add driver marker
          this.driverMarker = new google.maps.Marker({
            position: { lat: this.currentLat, lng: this.currentLng },
            map: this.map,
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: 10,
              fillColor: '#4285F4',
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 2
            },
            title: 'Your Location'
          });

          // Initialize directions
          this.directionsService = new google.maps.DirectionsService();
          this.directionsRenderer = new google.maps.DirectionsRenderer({
            map: this.map,
            suppressMarkers: false
          });

          // Show route to pickup
          this.showRouteToPickup();
        },
        (error) => {
          console.error('GPS error:', error);
          this.showToast('Location access required', 'danger');
        },
        { enableHighAccuracy: true }
      );
    }
  }

  showRouteToPickup() {
    const pickupLat = parseFloat(this.tripData.pickup_location.lat);
    const pickupLng = parseFloat(this.tripData.pickup_location.lng);

    const request = {
      origin: { lat: this.currentLat, lng: this.currentLng },
      destination: { lat: pickupLat, lng: pickupLng },
      travelMode: google.maps.TravelMode.DRIVING
    };

    this.directionsService.route(request, (result: any, status: any) => {
      if (status === 'OK') {
        this.directionsRenderer.setDirections(result);
        console.log('🗺️ Route to pickup displayed');
      } else {
        console.error('Directions request failed:', status);
      }
    });
  }

  showRouteToDrop() {
    const dropLat = parseFloat(this.tripData.drop_location.lat);
    const dropLng = parseFloat(this.tripData.drop_location.lng);

    const request = {
      origin: { lat: this.currentLat, lng: this.currentLng },
      destination: { lat: dropLat, lng: dropLng },
      travelMode: google.maps.TravelMode.DRIVING
    };

    this.directionsService.route(request, (result: any, status: any) => {
      if (status === 'OK') {
        this.directionsRenderer.setDirections(result);
        console.log('🗺️ Route to drop-off displayed');
      }
    });
  }

  startLocationTracking() {
    // Update location every 30 seconds
    this.locationInterval = setInterval(() => {
      this.updateDriverLocation();
    }, 30000); // 30 seconds

    // Also track in real-time for map updates
    if ('geolocation' in navigator) {
      navigator.geolocation.watchPosition(
        (position) => {
          this.currentLat = position.coords.latitude;
          this.currentLng = position.coords.longitude;

          // Update driver marker on map
          if (this.driverMarker) {
            this.driverMarker.setPosition({
              lat: this.currentLat,
              lng: this.currentLng
            });
          }
        },
        (error) => console.error('Location watch error:', error),
        { enableHighAccuracy: true, maximumAge: 10000 }
      );
    }
  }

  updateDriverLocation() {
    const payload = {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: this.bookingId,
      lat: this.currentLat,
      lng: this.currentLng
    };

    this.http.post(this.baseUrl + 'update_driver_location/', payload)
      .subscribe({
        next: (res: any) => {
          console.log('📍 Location updated');
        },
        error: (err) => {
          console.error('❌ Location update error:', err);
        }
      });
  }

  arrivedAtPickup() {
    // Show OTP dialog
    this.showOtpDialog = true;
    this.tripStatus = 'waiting_for_otp';

    this.showToast('Ask customer for OTP to start trip', 'warning', 5000);
  }

  async verifyOTPAndStartTrip() {
    if (!this.otpInput || this.otpInput.length !== 6) {
      await this.showToast('Please enter a valid 6-digit OTP', 'warning');
      return;
    }

    this.isLoading = true;

    const payload = {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: this.bookingId,
      otp: this.otpInput
    };

    this.http.post(this.baseUrl + 'verify_otp_and_start_trip/', payload)
      .subscribe({
        next: async (res: any) => {
          console.log('✅ OTP verified:', res);

          if (res?.status === true) {
            await this.showToast('Trip started successfully!', 'success');

            // Update state
            this.showOtpDialog = false;
            this.tripStatus = 'trip_started';

            // Show route to drop-off
            this.showRouteToDrop();
          } else {
            await this.showToast(res?.error || 'Invalid OTP', 'danger');
          }

          this.isLoading = false;
        },
        error: async (err) => {
          console.error('❌ OTP verification error:', err);
          await this.showToast('Invalid OTP. Please try again.', 'danger');
          this.isLoading = false;
        }
      });
  }

  async completeTrip() {
    if (confirm('Are you sure you want to complete this trip?')) {
      this.isLoading = true;

      const payload = {
        token: sessionStorage.getItem('Drive_you_applicationUser_token'),
        booking_id: this.bookingId
      };

      this.http.post(this.baseUrl + 'complete_trip/', payload)
        .subscribe({
          next: async (res: any) => {
            console.log('✅ Trip completed:', res);

            if (res?.status === true) {
              await this.showToast('Trip completed successfully!', 'success');

              this.tripStatus = 'completed';

              // Navigate back to dashboard after 2 seconds
              setTimeout(() => {
                this.router.navigate(['/driver/dashboard']);
              }, 2000);
            }

            this.isLoading = false;
          },
          error: async (err) => {
            console.error('❌ Complete trip error:', err);
            await this.showToast('Failed to complete trip', 'danger');
            this.isLoading = false;
          }
        });
    }
  }

  callCustomer() {
    window.location.href = `tel:${this.tripData.customer_phone}`;
  }

  // ── Toast Helper (replaces MatSnackBar) ─────────────────────────────────
  private async showToast(
    message: string,
    color: 'success' | 'danger' | 'warning' = 'success',
    duration = 3000
  ) {
    const toast = await this.toastCtrl.create({
      message,
      duration,
      color,
      position: 'top',
      cssClass: 'ionic-toast',
      buttons: [{ text: 'OK', role: 'cancel' }]
    });
    await toast.present();
  }
}