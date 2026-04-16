import { Injectable, inject } from '@angular/core';
import { PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { jwtDecode } from 'jwt-decode';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private platformId = inject(PLATFORM_ID);

  private getToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    return sessionStorage.getItem('Drive_you_applicationUser_token');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getDecodedToken(): any | null {
    const token = this.getToken();
    if (!token) return null;

    try {
      return jwtDecode(token);
    } catch {
      return null;
    }
  }

  getUserRole(): number | null {
    const decoded = this.getDecodedToken();
    return decoded?.role_id ?? null;
  }

  isDriver(): boolean {
    return this.getUserRole() === 1;
  }

  isOwner(): boolean {
    return this.getUserRole() === 2;
  }

  getUserEmail(): string | null {
    return this.getDecodedToken()?.email ?? null;
  }

  getUserPhone(): string | null {
    return this.getDecodedToken()?.phone_no ?? null;
  }

  logout() {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.clear();
    }
  }
}
