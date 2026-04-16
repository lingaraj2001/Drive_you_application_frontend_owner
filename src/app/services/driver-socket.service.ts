import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class DriverSocketService {
  platformId = inject(PLATFORM_ID);

  private socket: WebSocket | null = null;

  // Trip Queue
  private tripQueue: any[] = [];
  private tripSubject = new BehaviorSubject<any | null>(null);

  public currentTrip$ = this.tripSubject.asObservable();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      // Initialize WebSocket
      this.initializeWebSocket();
    }
  }

  private initializeWebSocket() {
    this.socket = new window.WebSocket("ws://127.0.0.1:8000/ws/drivers/");

    this.socket.onopen = () => {
      const token = sessionStorage.getItem('Drive_you_applicationUser_token');
      if (token) {
        this.socket?.send(JSON.stringify({
          type: "AUTHENTICATE",
          token: token
        }));
      }
    };

    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === 'new_trip') {
        this.addTripToQueue(data.trip);
      }
    };

    this.socket.onclose = () => {
      setTimeout(() => this.initializeWebSocket(), 5000);
    };
  }

  private addTripToQueue(trip: any) {
    this.tripQueue.push(trip);

    // If no trip currently showing → show immediately
    if (!this.tripSubject.value) {
      this.showNextTrip();
    }
  }

  public showNextTrip() {
    if (this.tripQueue.length > 0) {
      const nextTrip = this.tripQueue.shift();
      this.tripSubject.next(nextTrip);
    } else {
      this.tripSubject.next(null);
    }
  }

  public clearCurrentTrip() {
    this.tripSubject.next(null);
  }
}