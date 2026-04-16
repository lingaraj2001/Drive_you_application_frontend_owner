import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface DriverLocation {
  lat: number;
  lng: number;
}

export interface OwnerSocketMessage {
  type: string;
  booking_id?: number;
  driver_name?: string;
  driver_phone?: string;
  otp?: string;
  lat?: number;
  lng?: number;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class OwnerSocketService implements OnDestroy {

  private socket: WebSocket | null = null;
  private reconnectTimer: any;
  private isConnected = false;

  // Observables for owner components to subscribe to
  private messageSubject = new BehaviorSubject<OwnerSocketMessage | null>(null);
  message$ = this.messageSubject.asObservable();

  private driverLocationSubject = new BehaviorSubject<DriverLocation | null>(null);
  driverLocation$ = this.driverLocationSubject.asObservable();

  connect() {
    if (this.isConnected) return;

    const token = sessionStorage.getItem(environment.AUTH_NAME + 'User_token');
    if (!token) return;

    try {
      this.socket = new WebSocket('ws://127.0.0.1:8000/ws/users/');

      this.socket.onopen = () => {
        this.isConnected = true;
        console.log('✅ Owner WebSocket connected');
        this.socket?.send(JSON.stringify({
          type: 'AUTHENTICATE',
          token
        }));
      };

      this.socket.onmessage = (event) => {
        try {
          const data: OwnerSocketMessage = JSON.parse(event.data);
          console.log('📨 Owner WS message:', data);

          // Emit to general message stream
          this.messageSubject.next(data);

          // Handle driver location separately
          if (data.type === 'driver_location_update' && data.lat && data.lng) {
            this.driverLocationSubject.next({ lat: data.lat, lng: data.lng });
          }

        } catch (e) {
          console.error('❌ Owner WS parse error:', e);
        }
      };

      this.socket.onerror = (err) => {
        console.error('❌ Owner WS error:', err);
      };

      this.socket.onclose = () => {
        this.isConnected = false;
        console.log('🔌 Owner WS closed, reconnecting in 5s...');
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connect(), 5000);
      };

    } catch (e) {
      console.error('❌ Owner WS init error:', e);
    }
  }

  disconnect() {
    clearTimeout(this.reconnectTimer);
    this.socket?.close();
    this.socket = null;
    this.isConnected = false;
  }

  ngOnDestroy() {
    this.disconnect();
  }
}