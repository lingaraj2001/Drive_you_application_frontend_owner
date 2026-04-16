import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ActiveTripService } from '../services/active-trip.service';
import { catchError, map, Observable, of, Subscription } from 'rxjs';
import { GoogleMapsModule, MapDirectionsService } from '@angular/google-maps';
import { OwnerSocketService } from '../services/owner-socket.service';
import { IonicModule, ToastController } from '@ionic/angular';
import { environment } from 'src/environments/environment';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';


type WaitingPhase =
  | 'searching'       // Polling, timer running (first 3 min)
  | 'retry'           // Extra 2 min after first timeout
  | 'driver_accepted' // Driver accepted, show driver info
  | 'driver_arriving' // Driver is on the way
  | 'otp_received'    // OTP generated, show to owner
  | 'trip_started'    // Trip in progress
  | 'trip_completed'  // Trip done, show fare
  | 'cancelled';      // No driver found / manually cancelled


@Component({
  selector: 'app-owner-trip-waiting',
  standalone: true,
  imports: [CommonModule, GoogleMapsModule, IonicModule],
  templateUrl: './owner-trip-waiting.component.html',
  styleUrl: './owner-trip-waiting.component.css'
})
export class OwnerTripWaitingComponent implements OnInit, OnDestroy {

  driverPosition: google.maps.LatLngLiteral | null = null;
  ownerPosition: google.maps.LatLngLiteral | null = null;
  directionsResults$: Observable<google.maps.DirectionsResult | undefined> | null = null;
  showMap = false;

  private baseUrl = environment.apiBaseUrl;

  // Trip data
  bookingId!: number;
  pickupAddress = '';
  dropAddress = '';

  // Phase
  phase: WaitingPhase = 'searching';

  // Timer — 3 min first, then 2 min retry
  timerSeconds = 180; // 3 minutes
  timerInterval: any;
  private paymentInitiated = false;

  // Polling
  pollingInterval: any;
  readonly POLL_INTERVAL_MS = 5000;
  driverMarkerOptions: any = {};
  ownerMarkerOptions: any = {};
  mapOptions: any = {};
  directionsOptions: any = {
    suppressMarkers: true,
    polylineOptions: { strokeColor: '#4F46E5', strokeWeight: 5 }
  };
  showPaymentScreen = false;
  paymentData: any = null;
  isPaymentProcessing = false;

  // Driver info (once accepted)
  driverName = '';
  driverPhone = '';

  // OTP (shown to owner when driver arrives)
  otp = '';

  // Fare (shown at completion)
  fareData: any = null;
  isFetchingFare = false;
  private subs = new Subscription();
  eta: string = '';

  constructor(
    private router: Router,
    private http: HttpClient,
    private toastCtrl: ToastController,
    private route: ActivatedRoute,
    private activeTripService: ActiveTripService,
    private ownerSocketService: OwnerSocketService,
    private mapDirectionsService: MapDirectionsService,
  ) {
    this.route.queryParams.subscribe(params => {
      if (params['booking_id']) {
        this.bookingId = parseInt(params['booking_id']);
        this.pickupAddress = params['pickup'] || '';
        this.dropAddress = params['drop'] || '';
      } else {
        this.router.navigate(['/book-a-driver']);
      }
    });
  }

  center: google.maps.LatLngLiteral = { lat: 12.9716, lng: 77.5946 };
  zoom = 14;

  ngOnInit() {

    this.driverMarkerOptions = {
      icon: {
        url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="20" fill="#4F46E5" stroke="white" stroke-width="3"/>
          <text x="22" y="29" text-anchor="middle" font-size="18" fill="white">🚗</text>
        </svg>`),
        scaledSize: new google.maps.Size(44, 44),
        anchor: new google.maps.Point(22, 22)
      },
      title: 'Your Driver'
    };

    this.ownerMarkerOptions = {
      icon: {
        url: 'http://maps.google.com/mapfiles/ms/icons/green-dot.png',
        scaledSize: new google.maps.Size(44, 44)
      },
      title: 'Your Location'
    };

    this.mapOptions = {
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      zoomControl: false,
      gestureHandling: 'greedy',
    };


    this.startTimer(180);
    this.startPolling();

    // ✅ Connect owner WebSocket
    this.ownerSocketService.connect();

    // ✅ Subscribe to WebSocket messages
    this.subs.add(
      this.ownerSocketService.message$.subscribe(msg => {
        if (msg) this.handleSocketMessage(msg);
      })
    );

    // ✅ Subscribe to live driver location
    this.subs.add(
      this.ownerSocketService.driverLocation$.subscribe(loc => {
        if (loc && this.ownerPosition) {
          this.driverPosition = { lat: loc.lat, lng: loc.lng };

          this.mapDirectionsService.route({
            origin: this.driverPosition,
            destination: this.ownerPosition,
            travelMode: google.maps.TravelMode.DRIVING
          }).subscribe(res => {
            this.directionsResults$ = of(res.result);

            // --- NEW: Extract ETA ---
            if (res.result?.routes[0].legs[0]) {
              this.eta = res.result.routes[0].legs[0].duration?.text || '';
            }
          });
        }
      })
    );

    // ✅ Get owner's current location
    navigator.geolocation?.getCurrentPosition(pos => {
      this.ownerPosition = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      this.center = { ...this.ownerPosition };
    });

  }

  ngOnDestroy() {
    this.clearAll();
  }

  // ── Timer ────────────────────────────────────────────────────────────────

  private startTimer(seconds: number) {
    this.timerSeconds = seconds;
    clearInterval(this.timerInterval);

    this.timerInterval = setInterval(() => {
      this.timerSeconds--;

      if (this.timerSeconds <= 0) {
        clearInterval(this.timerInterval);
        this.onTimerExpired();
      }
    }, 1000);
  }

  private async onTimerExpired() {
    if (this.phase === 'searching') {
      // First timeout → offer retry for 2 more minutes
      this.phase = 'retry';
      const toast = await this.toastCtrl.create({ message: 'No driver found yet. Searching for 2 more minutes...', duration: 4000, position: 'top' });
      await toast.present();
      this.startTimer(120); // 2 more minutes
    } else if (this.phase === 'retry') {
      // Second timeout → cancel booking
      this.cancelBookingAndRedirect('No drivers available. Your booking has been cancelled.');
    }
  }

  async retryNow() {
    // Owner manually clicks retry before first timer even expires
    this.phase = 'retry';
    clearInterval(this.timerInterval);
    this.startTimer(120);
    const toast = await this.toastCtrl.create({ message: 'Searching for 2 more minutes...', duration: 3000, position: 'top' });
    await toast.present();
  }

  get timerDisplay(): string {
    const m = Math.floor(this.timerSeconds / 60);
    const s = this.timerSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  get timerPercent(): number {
    const total = this.phase === 'retry' ? 120 : 180;
    return (this.timerSeconds / total) * 100;
  }

  // ── Polling ──────────────────────────────────────────────────────────────

  private startPolling() {
    this.pollBookingStatus(); // immediate first call

    this.pollingInterval = setInterval(() => {
      this.pollBookingStatus();
    }, this.POLL_INTERVAL_MS);
  }

  private pollBookingStatus() {
    // Don't poll if trip is in terminal state
    if (['trip_completed', 'cancelled'].includes(this.phase)) {
      clearInterval(this.pollingInterval);
      return;
    }

    this.http.post(this.baseUrl + 'booking_status/', {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: this.bookingId
    }).subscribe({
      next: (res: any) => {
        if (res?.status === true) {
          this.handleStatusUpdate(res);
        }
      },
      error: (err) => console.error('Polling error:', err)
    });
  }

  private async handleStatusUpdate(res: any) {
    const bookingStatus: string = res.booking_status;
    this.activeTripService.updateStatus(bookingStatus);

    switch (bookingStatus) {

      case 'accepted':
        // Transition phase if needed
        if (this.phase === 'searching' || this.phase === 'retry') {
          this.phase = 'driver_accepted';
          clearInterval(this.timerInterval);
          this.driverName = res.driver?.name?.trim() || 'Your Driver';
          this.driverPhone = res.driver?.phone || '';
          const t1 = await this.toastCtrl.create({ message: '🎉 Driver accepted your trip!', duration: 4000, position: 'top', color: 'success' });
          await t1.present();
        }
        // ✅ Always enable map when accepted — handles missed WS message
        this.showMap = true;

        // Check if OTP already generated
        if (res.otp && this.phase !== 'otp_received') {
          this.phase = 'otp_received';
          this.otp = res.otp;
          const t2 = await this.toastCtrl.create({ message: '🔔 Your driver has arrived!', duration: 5000, position: 'top' });
          await t2.present();
        }
        break;

      case 'on_trip':
        if (this.phase !== 'trip_started') {
          this.phase = 'trip_started';
          this.otp = '';
          const t3 = await this.toastCtrl.create({ message: '🚀 Trip has started!', duration: 3000, position: 'top', color: 'success' });
          await t3.present();
        }
        // ✅ Always enable map during trip
        this.showMap = true;
        break;

      // ✅ FIXED
      case 'completed':
        if (this.phase !== 'trip_completed') {
          this.phase = 'trip_completed';
          this.showMap = false;
          clearInterval(this.pollingInterval);
          this.activeTripService.clearTrip();
          this.initiatePayment(this.bookingId); // ✅ Open Razorpay!
          const t4 = await this.toastCtrl.create({ message: '✅ Trip completed! Please pay.', duration: 3000, position: 'top', color: 'success' });
          await t4.present();
        }
        break;


      case 'reject_trip':
        if (!['cancelled', 'trip_completed'].includes(this.phase)) {
          this.phase = 'cancelled';
          this.showMap = false;
          clearInterval(this.pollingInterval);
          clearInterval(this.timerInterval);
          this.activeTripService.clearTrip();
        }
        break;

      case 'pending':
        // Driver cancelled — reset to searching
        if (!['cancelled', 'trip_completed'].includes(this.phase)) {
          this.phase = 'searching';
          this.showMap = false;
          this.driverName = '';
          this.driverPhone = '';
          this.otp = '';
          this.driverPosition = null;
          this.startTimer(180);
          this.activeTripService.updateStatus('pending');
          const t5 = await this.toastCtrl.create({ message: '⚠️ Driver cancelled. Searching again...', duration: 5000, position: 'top', color: 'warning' });
          await t5.present();
        }
        break;
    }
  }

  // ── Fare ─────────────────────────────────────────────────────────────────

  private fetchFareDetails() {
    this.isFetchingFare = true;

    this.http.post(this.baseUrl + 'generate_fare/', {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: this.bookingId
    }).subscribe({
      next: (res: any) => {
        this.isFetchingFare = false;
        if (res?.status === true) {
          this.fareData = res.data || res;
        }
      },
      error: (err) => {
        this.isFetchingFare = false;
        console.error('Fare fetch error:', err);
      }
    });
  }

  // ── Cancel ───────────────────────────────────────────────────────────────

  cancelBookingAndRedirect(message?: string) {
    this.clearAll();
    this.phase = 'cancelled';

    this.http.post(this.baseUrl + 'cancel_booking/', {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: this.bookingId
    }).subscribe({
      next: async () => {
        const toast = await this.toastCtrl.create({ message: message || 'Booking cancelled.', duration: 4000, position: 'top' });
        await toast.present();
        setTimeout(() => this.router.navigate(['/book-a-driver']), 3000);
      },
      error: () => {
        // Even if API fails, redirect
        setTimeout(() => this.router.navigate(['/book-a-driver']), 3000);
      }
    });
  }

  bookAgain() {
    this.router.navigate(['/book-a-driver']);
  }

  callDriver() {
    if (this.driverPhone) {
      window.location.href = `tel:${this.driverPhone}`;
    }
  }

  // ── WebSocket (ready to plug in) ─────────────────────────────────────────
  // When you set up ws://127.0.0.1:8000/ws/users/ on Django side,
  // connect here and call handleStatusUpdate() with incoming messages
  // instead of / in addition to polling. Just stop pollingInterval once WS works.

  private clearAll() {
    clearInterval(this.timerInterval);
    clearInterval(this.pollingInterval);
  }


  private async handleSocketMessage(msg: any) {
    console.log('📨 Owner WS:', msg.type, msg);

    switch (msg.type) {

      case 'trip_accepted':
        if (this.phase === 'searching' || this.phase === 'retry') {
          this.phase = 'driver_accepted';
          clearInterval(this.timerInterval);
          this.driverName = msg.driver_name?.trim() || 'Your Driver';
          this.driverPhone = msg.driver_phone || '';
          this.showMap = true; // ✅ Show map now
          this.activeTripService.updateStatus('accepted');
          const t1 = await this.toastCtrl.create({ message: '🎉 Driver accepted your trip!', duration: 4000, position: 'top', color: 'success' });
          await t1.present();
        }
        break;

      case 'driver_arrived':
        if (this.phase === 'driver_accepted') {
          this.phase = 'otp_received';
          this.otp = msg.otp || '';
          this.activeTripService.updateStatus('accepted');
          const t2 = await this.toastCtrl.create({ message: '🔔 Your driver has arrived!', duration: 5000, position: 'top' });
          await t2.present();
        }
        break;

      case 'trip_started':
        this.phase = 'trip_started';
        this.otp = '';
        this.activeTripService.updateStatus('on_trip');
        const t3 = await this.toastCtrl.create({ message: '🚀 Trip has started!', duration: 3000, position: 'top', color: 'success' });
        await t3.present();
        break;

      // ✅ FIXED
      case 'trip_completed':
        this.phase = 'trip_completed';
        this.showMap = false;
        clearInterval(this.pollingInterval);
        this.activeTripService.clearTrip();
        this.initiatePayment(this.bookingId); // ✅ Open Razorpay!
        const t4 = await this.toastCtrl.create({ message: '✅ Trip completed! Please pay to finish.', duration: 3000, position: 'top', color: 'success' });
        await t4.present();
        break;


      case 'driver_cancelled':
        if (!['cancelled', 'trip_completed'].includes(this.phase)) {
          this.phase = 'searching';
          this.driverName = '';
          this.driverPhone = '';
          this.otp = '';
          this.driverPosition = null;
          this.showMap = false;
          this.startTimer(180);
          this.activeTripService.updateStatus('pending');
          const t5 = await this.toastCtrl.create({ message: '⚠️ Driver cancelled. Searching again...', duration: 5000, position: 'top', color: 'warning' });
          await t5.present();
        }
        break;

      case 'payment_pending':
        // ✅ Trip ended, driver waiting for owner to pay
        if (this.phase === 'trip_started') {
          this.initiatePayment(this.bookingId);
        }
        break;

      case 'payment_required':
        this.phase = 'trip_started';
        this.initiatePayment(msg.booking_id);  // ✅ just call it here
        break;
    }
  }

  private calculateRoute(
    fromLat: number, fromLng: number,
    toLat: number, toLng: number
  ) {
    this.directionsResults$ = this.mapDirectionsService.route({
      origin: { lat: fromLat, lng: fromLng },
      destination: { lat: toLat, lng: toLng },
      travelMode: google.maps.TravelMode.DRIVING
    }).pipe(
      map(r => r.result),
      catchError(() => of(undefined))
    );
  }

  initiatePayment(bookingId: number) {
    if (this.paymentInitiated) return; // ← PREVENT REOPENING
    this.paymentInitiated = true;
    this.http.post(this.baseUrl + 'create_payment_order/', {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: bookingId
    }).subscribe({
      next: (res: any) => {
        if (res?.status === true) {
          this.openRazorpay(res);
        } else {
          this.paymentInitiated = false; // Reset if order creation fails
        }
      },
      error: (err) => {
        console.error('Payment order error:', err);
        this.paymentInitiated = false; // Reset on error so user can retry
      }
    });
  }

  openRazorpay(orderData: any) {
    if (Capacitor.isNativePlatform()) {
      this.openRazorpayNative(orderData);
      return;
    }

    const options = {
      key: orderData.razorpay_key,
      amount: orderData.amount,
      currency: orderData.currency,
      name: 'DriveYou',
      description: `Trip #${orderData.booking_id}`,
      order_id: orderData.razorpay_order_id,
      handler: (response: any) => {
        this.verifyPayment(
          orderData.booking_id,
          orderData.razorpay_order_id,
          response.razorpay_payment_id,
          response.razorpay_signature,
          orderData.fare_breakdown
        );
      },
      modal: {
        ondismiss: async () => {
          this.paymentInitiated = false; // ✅ Allow retry
          this.http.post(this.baseUrl + 'payment_failed/', {
            token: sessionStorage.getItem('Drive_you_applicationUser_token'),
            booking_id: orderData.booking_id
          }).subscribe();
          const toast = await this.toastCtrl.create({ message: 'Payment cancelled. You can retry.', duration: 5000, position: 'top', color: 'warning' });
          await toast.present();
        }
      },
      prefill: { name: '', contact: '' },
      theme: { color: '#4F46E5' }
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  }

  verifyPayment(
    bookingId: number,
    orderId: string,
    paymentId: string,
    signature: string,
    fareBreakdown: any
  ) {
    this.http.post(this.baseUrl + 'verify_payment/', {
      token: sessionStorage.getItem('Drive_you_applicationUser_token'),
      booking_id: bookingId,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature
    }).subscribe({
      // ✅ FIXED verifyPayment success handler
      next: async (res: any) => {
        if (res?.status === true) {
          this.phase = 'trip_completed';
          this.showMap = false;
          this.activeTripService.clearTrip();
          this.fareData = fareBreakdown;
          clearInterval(this.pollingInterval);
          this.ownerSocketService.disconnect(); // ✅ Stop WS too!
          const toast = await this.toastCtrl.create({ message: '✅ Payment successful! Trip completed.', duration: 4000, position: 'top', color: 'success' });
          await toast.present();
        }
      },
      error: async () => {
        const toast = await this.toastCtrl.create({ message: 'Payment verification failed. Contact support.', duration: 5000, position: 'top', color: 'danger' });
        await toast.present();
      }
    });
  }


  private async openRazorpayNative(orderData: any) {
    // ✅ Build a Razorpay payment page URL
    // Store order data temporarily for verification after return
    sessionStorage.setItem('pending_payment', JSON.stringify({
      booking_id: orderData.booking_id,
      razorpay_order_id: orderData.razorpay_order_id,
      fare_breakdown: orderData.fare_breakdown,
    }));

    // ✅ Build payment URL with your backend page
    const paymentUrl = `${this.baseUrl}payment-page/?` +
      `order_id=${orderData.razorpay_order_id}` +
      `&key=${orderData.razorpay_key}` +
      `&amount=${orderData.amount}` +
      `&booking_id=${orderData.booking_id}` +
      `&currency=${orderData.currency}`;

    await Browser.open({
      url: paymentUrl,
      windowName: '_self',
      presentationStyle: 'popover'
    });

    // ✅ Listen for app resume (after browser closes)
    document.addEventListener('ionViewWillEnter', () => {
      this.checkPendingPayment();
    }, { once: true });
  }

  private checkPendingPayment() {
    const pending = sessionStorage.getItem('pending_payment');
    if (pending) {
      const data = JSON.parse(pending);
      sessionStorage.removeItem('pending_payment');
      // Check payment status via polling
      this.pollPaymentStatus(data.booking_id, data.fare_breakdown);
    }
  }

  private pollPaymentStatus(bookingId: number, fareBreakdown: any) {
    // Poll booking status to check if payment completed
    const interval = setInterval(() => {
      this.http.post(this.baseUrl + 'booking_status/', {
        token: sessionStorage.getItem('Drive_you_applicationUser_token'),
        booking_id: bookingId
      }).subscribe({
        next: (res: any) => {
          if (res?.booking_status === 'completed' && res?.payment_status === 'paid') {
            clearInterval(interval);
            this.phase = 'trip_completed';
            this.showMap = false;
            this.activeTripService.clearTrip();
            this.fareData = fareBreakdown;
            clearInterval(this.pollingInterval);
          }
        }
      });
    }, 3000);

    // Stop polling after 5 minutes
    setTimeout(() => clearInterval(interval), 300000);
  }

}