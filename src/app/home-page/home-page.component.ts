import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Inject, PLATFORM_ID } from '@angular/core';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, HttpClientModule, CommonModule, IonicModule],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.css'
})
export class HomePageComponent implements OnInit {

  location_access: any;
  latitude: any;
  longitude: any;
  private baseUrl = environment.apiBaseUrl;
  role_id: any;

  featureCards = [
    { icon: '⚡', title: 'Easy',        sub: 'Book in seconds'   },
    { icon: '✓',  title: 'Reliable',    sub: 'Verified drivers'  },
    { icon: '🔒', title: 'Safe',        sub: 'Vetted & secure'   },
    { icon: '💰', title: 'Fair Price',  sub: 'No hidden fees'    },
    { icon: '📱', title: '24/7',        sub: 'Always available'  },
    { icon: '⭐', title: 'Rated',       sub: 'Top-rated drivers' },
  ];

  steps = [
    { title: 'Create Account', desc: 'Sign up as a vehicle owner in minutes'           },
    { title: 'Book a Driver',  desc: 'Find professional drivers available near you'    },
    { title: 'Meet & Drive',   desc: 'Driver arrives at pickup and drives to destination'},
    { title: 'Pay & Rate',     desc: 'Pay via app and rate your experience'             },
  ];

  constructor(
    private router: Router,
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit() {
    this.requestLocation();
    if (isPlatformBrowser(this.platformId)) {
      this.role_id = sessionStorage.getItem('user_role');
    }
  }

  requestLocation() {
    if (!('geolocation' in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.latitude = position.coords.latitude;
        this.longitude = position.coords.longitude;

        // TEMP store (until login)
        sessionStorage.setItem(
          'pending_driver_location',
          JSON.stringify({
            lat: this.latitude,
            lan: this.longitude
          })
        );

        const token = sessionStorage.getItem('Drive_you_applicationUser_token');
        if (token) {
          const payload = {
            token: sessionStorage.getItem('Drive_you_applicationUser_token'),
            lat: this.latitude,
            lan: this.longitude
          };

          this.http.post(this.baseUrl + 'driver_location/', payload)
            .subscribe(() => {
              sessionStorage.removeItem('pending_driver_location');
            });
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          alert('Please allow location access');
        }
      }
    );
  }
}