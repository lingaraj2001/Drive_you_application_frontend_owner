import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ActiveTripState {
  booking_id: number;
  pickup_address: string;
  drop_address: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_lat: number;
  drop_lng: number;
  role: 'owner' | 'driver';
  status: string;
  phase?: string;
}

const SESSION_KEY = 'drive_you_active_trip';
const QUEUED_KEY = 'drive_you_queued_trip';  // ✅ NEW

@Injectable({ providedIn: 'root' })
export class ActiveTripService {

  private tripSubject = new BehaviorSubject<ActiveTripState | null>(this.loadFromSession(SESSION_KEY));
  trip$ = this.tripSubject.asObservable();

  // ✅ NEW — queued next trip
  private queuedTripSubject = new BehaviorSubject<ActiveTripState | null>(this.loadFromSession(QUEUED_KEY));
  queuedTrip$ = this.queuedTripSubject.asObservable();

  // ── Active trip ──────────────────────────────────────────────────────────

  setTrip(trip: ActiveTripState) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(trip));
    this.tripSubject.next(trip);
  }

  updateStatus(status: string) {
    const current = this.tripSubject.value;
    if (current) {
      const updated = { ...current, status };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      this.tripSubject.next(updated);
    }
  }

  updatePhase(phase: string) {
    const current = this.tripSubject.value;
    if (current) {
      const updated = { ...current, phase };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      this.tripSubject.next(updated);
    }
  }

  clearTrip() {
    sessionStorage.removeItem(SESSION_KEY);
    this.tripSubject.next(null);
  }

  getTrip(): ActiveTripState | null {
    return this.tripSubject.value;
  }

  hasActiveTrip(): boolean {
    const trip = this.tripSubject.value;
    return trip !== null && !['completed', 'reject_trip', 'cancelled'].includes(trip.status);
  }

  // ── Queued trip ──────────────────────────────────────────────────────────

  setQueuedTrip(trip: ActiveTripState) {
    sessionStorage.setItem(QUEUED_KEY, JSON.stringify(trip));
    this.queuedTripSubject.next(trip);
  }

  clearQueuedTrip() {
    sessionStorage.removeItem(QUEUED_KEY);
    this.queuedTripSubject.next(null);
  }

  getQueuedTrip(): ActiveTripState | null {
    return this.queuedTripSubject.value;
  }

  hasQueuedTrip(): boolean {
    return this.queuedTripSubject.value !== null;
  }

  // ✅ Promote queued trip to active trip after current completes
  promoteQueuedTrip(): ActiveTripState | null {
    const queued = this.queuedTripSubject.value;
    if (queued) {
      this.setTrip({ ...queued, phase: 'ready_to_start', status: 'accepted' });
      this.clearQueuedTrip();
      return queued;
    }
    return null;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private loadFromSession(key: string): ActiveTripState | null {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) {
        const trip = JSON.parse(stored) as ActiveTripState;
        if (['completed', 'reject_trip', 'cancelled'].includes(trip.status)) {
          sessionStorage.removeItem(key);
          return null;
        }
        return trip;
      }
    } catch { }
    return null;
  }
}