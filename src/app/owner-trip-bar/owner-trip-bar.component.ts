import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ToastController } from '@ionic/angular';
import { IonicModule } from '@ionic/angular';
import { ActiveTripService, ActiveTripState } from '../services/active-trip.service';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-owner-trip-bar',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './owner-trip-bar.component.html',
  styleUrl: './owner-trip-bar.component.css'
})
export class OwnerTripBarComponent implements OnInit, OnDestroy {

  trip: ActiveTripState | null = null;
  isVisible = false;
  currentUrl = '';
  showCancelConfirm = false;
  isCancelling = false;

  // ✅ Hide on these pages
  private readonly HIDDEN_ROUTES = ['/owner/waiting', '/book-a-driver'];

  private subs = new Subscription();

  constructor(
    private activeTripService: ActiveTripService,
    private router: Router,
    private http: HttpClient,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {
    this.currentUrl = this.router.url;

    this.subs.add(
      this.router.events.pipe(
        filter(e => e instanceof NavigationEnd)
      ).subscribe((e: any) => {
        this.currentUrl = e.urlAfterRedirects;
        this.updateVisibility();
      })
    );

    this.subs.add(
      this.activeTripService.trip$.subscribe(trip => {
        // ✅ Only show for owner role
        this.trip = (trip?.role === 'owner') ? trip : null;
        this.updateVisibility();
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  private updateVisibility() {
    const cleanUrl = this.currentUrl.split('?')[0];
    const onHiddenRoute = this.HIDDEN_ROUTES.some(r => cleanUrl === r);
    const hasOwnerTrip = this.trip !== null &&
      !['completed', 'reject_trip', 'cancelled'].includes(this.trip.status);
    this.isVisible = hasOwnerTrip && !onHiddenRoute;
  }

  goToTrip() {
    if (!this.trip) return;
    this.router.navigate(['/owner/waiting'], {
      queryParams: {
        booking_id: this.trip.booking_id,
        pickup: this.trip.pickup_address,
        drop: this.trip.drop_address,
      }
    });
  }

  openCancel(event: Event) {
    event.stopPropagation();
    this.showCancelConfirm = true;
  }

  closeCancel() {
    this.showCancelConfirm = false;
  }

  confirmCancel() {
    if (!this.trip) return;
    this.isCancelling = true;

    this.http.post(environment.apiBaseUrl + 'cancel_booking/', {
      token: sessionStorage.getItem(environment.AUTH_NAME + 'User_token'),
      booking_id: this.trip.booking_id
    }).subscribe({
      next: async (res: any) => {
        this.isCancelling = false;
        this.showCancelConfirm = false;
        if (res?.status === true) {
          this.activeTripService.clearTrip();
          const toast = await this.toastCtrl.create({
            message: 'Booking cancelled.',
            duration: 3000,
            position: 'top',
            color: 'success',
          });
          await toast.present();
          this.router.navigate(['/book-a-driver']);
        } else {
          const toast = await this.toastCtrl.create({
            message: res?.error || 'Failed to cancel.',
            duration: 3000,
            position: 'top',
            color: 'danger',
          });
          await toast.present();
        }
      },
      error: async () => {
        this.isCancelling = false;
        this.showCancelConfirm = false;
        const toast = await this.toastCtrl.create({
          message: 'Error cancelling booking.',
          duration: 3000,
          position: 'top',
          color: 'danger',
        });
        await toast.present();
      }
    });
  }

  getStatusLabel(): string {
    switch (this.trip?.status) {
      case 'pending':  return 'Searching for driver...';
      case 'accepted': return 'Driver is on the way';
      case 'on_trip':  return 'Trip in progress';
      default:         return 'Active booking';
    }
  }

  getStatusColor(): string {
    switch (this.trip?.status) {
      case 'pending':  return '#f59e0b';
      case 'accepted': return '#4F46E5';
      case 'on_trip':  return '#10b981';
      default:         return '#4F46E5';
    }
  }
}