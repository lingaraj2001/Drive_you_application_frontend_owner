import { HttpClient } from '@angular/common/http';
import { Component, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { GoogleMapsModule, MapDirectionsService } from '@angular/google-maps';
import { CommonModule } from '@angular/common';
import { Observable, map, catchError, of } from 'rxjs';
import { ToastController, IonicModule } from '@ionic/angular';
import { Router } from '@angular/router';
import { ActiveTripService } from '../services/active-trip.service';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { MapDirectionsResponse } from '@angular/google-maps';

interface Location {
  address: string;
  lat: number;
  lng: number;
}

interface RouteInfo {
  distance: string;
  duration: string;
  distanceValue: number;
  durationValue: number;
}

interface VehicleType {
  type: 'car' | 'bike';
  distance: string;
  duration: string;
  distanceValue: number;
  durationValue: number;
}

interface Driver {
  id: number;
  driver_id: number;
  lat: string;
  lan: string;
  is_location_on: boolean;
  last_seen: string;
  driver_name?: string;
  driver_phone?: string;
  distance?: number;
}

@Component({
  selector: 'app-book-a-driver',
  standalone: true,
  imports: [GoogleMapsModule, ReactiveFormsModule, CommonModule, IonicModule],
  templateUrl: './book-a-driver.component.html',
  styleUrl: './book-a-driver.component.css'
})
export class BookADriverComponent implements AfterViewInit {
  bookingForm!: FormGroup;
  private baseUrl = environment.apiBaseUrl;
  driver_list_with_location: Driver[] = [];
  nearbyDrivers: Driver[] = [];
  showPricingPopup = false;
  fareInfo: any = null;

  @ViewChild('fromInput') fromInput!: ElementRef;
  @ViewChild('toInput') toInput!: ElementRef;

  fromLocation: Location | null = null;
  toLocation: Location | null = null;

  center: google.maps.LatLngLiteral = { lat: 12.9716, lng: 77.5946 };
  zoom = 13;

  fromMarkerPosition: google.maps.LatLngLiteral | null = null;
  toMarkerPosition: google.maps.LatLngLiteral | null = null;

  directionsResults$: Observable<google.maps.DirectionsResult | undefined> | null = null;
  directionsOptions: google.maps.DirectionsRendererOptions = {
    suppressMarkers: false,
    polylineOptions: {
      strokeColor: '#667eea',
      strokeWeight: 5,
      strokeOpacity: 0.8
    }
  };

  routeInfo: RouteInfo | null = null;
  carRoute: VehicleType | null = null;
  bikeRoute: VehicleType | null = null;
  selectedVehicle: 'car' | 'bike' = 'car';

  showRouteDetails = false;
  isLoadingRoute = false;
  isBooking = false;

  mapOptions: google.maps.MapOptions = {
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    zoomControl: true,
    styles: [
      {
        featureType: 'poi',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }]
      }
    ]
  };

  fromMarkerOptions: google.maps.MarkerOptions = {
    draggable: false,
    icon: {
      url: 'http://maps.google.com/mapfiles/ms/icons/green-dot.png',
      scaledSize: new google.maps.Size(40, 40)
    },
    animation: google.maps.Animation.DROP,
    title: 'Pickup Location'
  };

  toMarkerOptions: google.maps.MarkerOptions = {
    draggable: false,
    icon: {
      url: 'http://maps.google.com/mapfiles/ms/icons/red-dot.png',
      scaledSize: new google.maps.Size(40, 40)
    },
    animation: google.maps.Animation.DROP,
    title: 'Drop Location'
  };

  driverMarkerOptions: google.maps.MarkerOptions = {
    draggable: false,
    icon: {
      url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50">
          <circle cx="25" cy="25" r="24" fill="#4F46E5" stroke="white" stroke-width="2"/>
          <circle cx="25" cy="20" r="8" fill="white"/>
          <path d="M 15 35 Q 15 28 25 28 Q 35 28 35 35 Q 35 40 25 40 Q 15 40 15 35" fill="white"/>
        </svg>
      `),
      scaledSize: new google.maps.Size(50, 50),
      anchor: new google.maps.Point(25, 25)
    },
    animation: google.maps.Animation.DROP,
    title: 'Available Driver'
  };

  constructor(
    private fb: FormBuilder,
    private mapDirectionsService: MapDirectionsService,
    private http: HttpClient,
    private toastCtrl: ToastController,
    private router: Router,
    private activeTripService: ActiveTripService
  ) {
    this.bookingForm = this.fb.group({
      from: ['', Validators.required],
      to: ['', Validators.required]
    });
  }

  ngAfterViewInit() {
    this.initAutocomplete(this.fromInput.nativeElement, 'from');
    this.initAutocomplete(this.toInput.nativeElement, 'to');
  }

  initAutocomplete(input: HTMLInputElement, controlName: 'from' | 'to') {
    const autocomplete = new google.maps.places.Autocomplete(input, {
      componentRestrictions: { country: 'in' },
      fields: ['formatted_address', 'geometry', 'name']
    });

    autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace();

      if (!place.geometry?.location) {
        this.bookingForm.get(controlName)?.setErrors({ invalid: true });
        return;
      }

      const location: Location = {
        address: place.formatted_address ?? place.name ?? '',
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng()
      };

      this.bookingForm.get(controlName)?.setValue(location.address);

      if (controlName === 'from') {
        this.fromLocation = location;
        this.fromMarkerPosition = { lat: location.lat, lng: location.lng };
      } else {
        this.toLocation = location;
        this.toMarkerPosition = { lat: location.lat, lng: location.lng };
      }

      this.center = { lat: location.lat, lng: location.lng };
      this.clearRoute();

      if (this.fromLocation && this.toLocation) {
        this.findDirections();
      }
    });
  }

  useCurrentLocation() {
    if (navigator.geolocation) {
      this.isLoadingRoute = true;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          const geocoder = new google.maps.Geocoder();
          geocoder.geocode(
            { location: { lat, lng } },
            (results, status) => {
              this.isLoadingRoute = false;
              if (status === 'OK' && results && results[0]) {
                this.fromLocation = {
                  address: results[0].formatted_address,
                  lat,
                  lng
                };
                this.fromMarkerPosition = { lat, lng };
                this.bookingForm.get('from')?.setValue(this.fromLocation.address);
                this.center = { lat, lng };
                this.zoom = 15;

                if (this.toLocation) {
                  this.findDirections();
                }
              } else {
                alert('Unable to get your current address');
              }
            }
          );
        },
        (error) => {
          this.isLoadingRoute = false;
          alert('Error getting your location: ' + error.message);
        }
      );
    } else {
      alert('Geolocation is not supported by your browser');
    }
  }

  findDirections() {
    if (!this.fromLocation || !this.toLocation) return;

    this.isLoadingRoute = true;
    this.showRouteDetails = false;

    this.calculateRoute('DRIVING').subscribe((result) => {
      if (result) {
        this.carRoute = this.extractRouteInfo(result, 'car');
        this.checkRoutesComplete();
      }
    });

    this.calculateRoute('TWO_WHEELER').subscribe((result) => {
      if (result) {
        this.bikeRoute = this.extractRouteInfo(result, 'bike');
        this.checkRoutesComplete();
      }
    });

    const request: google.maps.DirectionsRequest = {
      origin: { lat: this.fromLocation.lat, lng: this.fromLocation.lng },
      destination: { lat: this.toLocation.lat, lng: this.toLocation.lng },
      travelMode: google.maps.TravelMode.DRIVING
    };

    this.directionsResults$ = this.mapDirectionsService.route(request).pipe(
      map((response: MapDirectionsResponse) => response.result),
      catchError(() => {
        this.isLoadingRoute = false;
        alert('Could not calculate route. Please try different locations.');
        return of(undefined);
      })
    );
  }

  private calculateRoute(travelMode: string): Observable<google.maps.DirectionsResult | null> {
    if (!this.fromLocation || !this.toLocation) return of(null);

    const request: google.maps.DirectionsRequest = {
      origin: { lat: this.fromLocation.lat, lng: this.fromLocation.lng },
      destination: { lat: this.toLocation.lat, lng: this.toLocation.lng },
      travelMode: travelMode as google.maps.TravelMode
    };

    return this.mapDirectionsService.route(request).pipe(
      map((response: MapDirectionsResponse) => response.result || null),
      catchError(() => of(null))
    );
  }

  private extractRouteInfo(result: google.maps.DirectionsResult, type: 'car' | 'bike'): VehicleType {
    const route = result.routes[0];
    const leg = route.legs[0];

    return {
      type,
      distance: leg.distance?.text || '',
      duration: leg.duration?.text || '',
      distanceValue: leg.distance?.value || 0,
      durationValue: leg.duration?.value || 0
    };
  }

  private checkRoutesComplete() {
    if (this.carRoute && this.bikeRoute) {
      this.isLoadingRoute = false;
      this.showRouteDetails = true;
      this.updateSelectedVehicle();
    }
  }

  selectVehicle(type: 'car' | 'bike') {
    this.selectedVehicle = type;
    this.updateSelectedVehicle();

    if (this.fromLocation && this.toLocation) {
      const travelMode = type === 'car' ? 'DRIVING' : 'TWO_WHEELER';
      const request: google.maps.DirectionsRequest = {
        origin: { lat: this.fromLocation.lat, lng: this.fromLocation.lng },
        destination: { lat: this.toLocation.lat, lng: this.toLocation.lng },
        travelMode: travelMode as google.maps.TravelMode
      };

      this.directionsResults$ = this.mapDirectionsService.route(request).pipe(
        map(response => response.result),
        catchError(() => of(undefined))
      );
    }
  }

  private updateSelectedVehicle() {
    if (this.selectedVehicle === 'car' && this.carRoute) {
      this.routeInfo = {
        distance: this.carRoute.distance,
        duration: this.carRoute.duration,
        distanceValue: this.carRoute.distanceValue,
        durationValue: this.carRoute.durationValue
      };
    } else if (this.selectedVehicle === 'bike' && this.bikeRoute) {
      this.routeInfo = {
        distance: this.bikeRoute.distance,
        duration: this.bikeRoute.duration,
        distanceValue: this.bikeRoute.distanceValue,
        durationValue: this.bikeRoute.durationValue
      };
    }
  }

  clearRoute() {
    this.directionsResults$ = null;
    this.routeInfo = null;
    this.carRoute = null;
    this.bikeRoute = null;
    this.showRouteDetails = false;
    this.nearbyDrivers = [];
  }

  canBookRide(): boolean {
    return this.bookingForm.valid &&
      this.fromLocation !== null &&
      this.toLocation !== null &&
      this.showRouteDetails &&
      this.routeInfo !== null;
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  private filterNearbyDrivers(drivers: Driver[]): Driver[] {
    if (!this.fromLocation) return [];

    const RADIUS_KM = 5;

    return drivers
      .filter(driver => driver.is_location_on)
      .map(driver => {
        const distance = this.calculateDistance(
          this.fromLocation!.lat,
          this.fromLocation!.lng,
          parseFloat(driver.lat),
          parseFloat(driver.lan)
        );
        return { ...driver, distance: parseFloat(distance.toFixed(2)) };
      })
      .filter(driver => driver.distance! <= RADIUS_KM)
      .sort((a, b) => a.distance! - b.distance!);
  }

  async book_a_driver_now(estimatedFare?: number) {
    if (
      !this.bookingForm.get('from')?.value ||
      !this.bookingForm.get('to')?.value ||
      !this.fromLocation ||
      !this.toLocation
    ) {
      await this.showToast('Please select both pickup and drop locations', 'danger');
      return;
    }

    this.isBooking = true;

    const payload = {
      pickup_address: this.bookingForm.get('from')?.value,
      drop_address: this.bookingForm.get('to')?.value,
      pickup_lat: this.fromLocation.lat,
      pickup_lng: this.fromLocation.lng,
      drop_lat: this.toLocation.lat,
      drop_lng: this.toLocation.lng,
      estimated_fare: estimatedFare,
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
    };

    this.http.post(this.baseUrl + 'book_a_driver/', payload)
      .subscribe({
        next: async (res: any) => {
          this.isBooking = false;

          if (res?.status === true) {
            await this.showToast('Booking successful! Searching for drivers...', 'success', 2000);
            this.activeTripService.setTrip({
              booking_id: res.booking_id,
              pickup_address: this.bookingForm.get('from')?.value,
              drop_address: this.bookingForm.get('to')?.value,
              pickup_lat: this.fromLocation!.lat,
              pickup_lng: this.fromLocation!.lng,
              drop_lat: this.toLocation!.lat,
              drop_lng: this.toLocation!.lng,
              role: 'owner',
              status: 'pending'
            });

            this.router.navigate(['/owner/waiting'], {
              queryParams: {
                booking_id: res.booking_id,
                pickup: this.bookingForm.get('from')?.value,
                drop: this.bookingForm.get('to')?.value,
              }
            });
            this.fetch_all_drivers_whose_location_is_on();
          } else {
            await this.showToast(
              res?.message || 'Unable to book driver. Please try again.',
              'warning',
              4000
            );
          }
        },
        error: async (err) => {
          this.isBooking = false;
          console.error('Booking Error:', err);

          let errorMessage = 'Something went wrong. Please try again later.';
          if (err.status === 0) {
            errorMessage = 'Network error. Please check your internet connection.';
          } else if (err.status === 401) {
            errorMessage = 'Session expired. Please login again.';
          } else if (err.error?.message) {
            errorMessage = err.error.message;
          }

          await this.showToast(errorMessage, 'danger', 4000);
        }
      });
  }

  async fetch_all_drivers_whose_location_is_on() {
    this.http.get(this.baseUrl + 'location_on_drivers_list/')
      .subscribe({
        next: async (res: any) => {
          if (res?.status === true && res.data) {
            this.driver_list_with_location = res.data;
            this.nearbyDrivers = this.filterNearbyDrivers(res.data);

            if (this.nearbyDrivers.length > 0) {
              await this.showToast(
                `Found ${this.nearbyDrivers.length} driver(s) nearby`,
                'success'
              );
            } else {
              await this.showToast('No drivers available within 5km radius', 'warning');
            }
          } else {
            await this.showToast(res?.message || 'No drivers available', 'warning');
          }
        },
        error: async (err) => {
          console.error(err);
          await this.showToast('Failed to fetch live drivers', 'danger');
        }
      });
  }

  resetForm() {
    this.bookingForm.reset();
    this.fromLocation = null;
    this.toLocation = null;
    this.fromMarkerPosition = null;
    this.toMarkerPosition = null;
    this.clearRoute();
    this.center = { lat: 12.9716, lng: 77.5946 };
    this.zoom = 13;
    this.nearbyDrivers = [];
  }

  getDriverMarkerPosition(driver: Driver): google.maps.LatLngLiteral {
    return {
      lat: parseFloat(driver.lat),
      lng: parseFloat(driver.lan)
    };
  }

  async onBookClick() {
    if (!this.fromLocation || !this.toLocation || !this.routeInfo) return;
    try {
      const estimate = await firstValueFrom(
        this.http.post<any>(this.baseUrl + 'calculate_fare_estimate/', {
          pickup_lat: this.fromLocation.lat,
          pickup_lng: this.fromLocation.lng,
          distance_km: this.routeInfo.distanceValue / 1000,
          duration_mins: this.routeInfo.durationValue / 60
        })
      );
      if (estimate && estimate.status) {
        this.fareInfo = estimate;
        this.showPricingPopup = true;
      }
    } catch (error) {
      console.error('Fare estimate error:', error);
      await this.showToast('Could not get fare estimate', 'danger');
    }
  }

  confirmBooking() {
    this.showPricingPopup = false;
    if (this.fareInfo) {
      this.book_a_driver_now(this.fareInfo.estimated_fare);
    }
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