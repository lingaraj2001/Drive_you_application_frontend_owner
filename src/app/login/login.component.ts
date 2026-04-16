import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastController, IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { jwtDecode } from 'jwt-decode';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {

  login: FormGroup;
  login_user_data: any;
  passwordVisible: boolean = false;
  confirmPasswordVisible: boolean = false;
  email: any;
  phone_no: any;
  role_id: any;
  private baseUrl = environment.apiBaseUrl;
  private unique_token = environment.AUTH_NAME;
  driver_details: any;
  owner_details: any;
  returnUrl: any;
  latitude: any;
  longitude: any;

  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private toastCtrl: ToastController,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.login = this.fb.group({
      phone_no: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      password: ['', [
        Validators.required,
        Validators.pattern('(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[$@$!%*?&])[A-Za-z\\d$@$!%*?&].{8,}')
      ]],
    });
  }

  ngOnInit() {
    // this.is_details_filled_check()
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';
  }

  user_login() {
    const payload = {
      phone_no: this.login.get('phone_no')?.value,
      password: this.login.get('password')?.value
    };

    this.http.post(this.baseUrl + 'user-login/', payload).subscribe({
      next: async (res: any) => {
        if (res.status) {
          if (res.user.role_id == 2) {
            await this.showToast(res.message || 'Login successful ✅', 'success');

            // ✅ Store tokens & user info
            sessionStorage.setItem(this.unique_token + 'User_token', res.tokens.access);
            sessionStorage.setItem('user_email', res.user.email);
            sessionStorage.setItem('user_role', res.user.role_id);
            sessionStorage.setItem('user_name', res.user.name);
            const token = sessionStorage.getItem('Drive_you_applicationUser_token');
            const location = sessionStorage.getItem('pending_driver_location');

            if (token) {
              const decoded: any = jwtDecode(token);
              this.email = decoded.email;
              this.phone_no = decoded.phone_no;
              this.role_id = decoded.role_id;
              console.log(decoded.email, decoded.phone_no, decoded.role_id);
            }
            if (location) {
              this.sendDriverLocationAfterLogin();
            } else {
              this.requestLocation();
            }

            if (Number(sessionStorage.getItem('user_role')) == 1) {
              this.is_driver_details_filled_check();
            } else {
              this.is_owner_details_filled_check();
            }
          } else {
            await this.showToast(
              'You are not allowed to login for the Driver panel',
              'warning'
            );
          }
        }
      },
      error: async (err) => {
        const errorMsg = err.error?.message || 'Something went wrong. Please try again.';
        await this.showToast(errorMsg, 'danger');
      }
    });
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  // Method to toggle visibility for the confirm password field
  toggleConfirmPasswordVisibility(): void {
    this.confirmPasswordVisible = !this.confirmPasswordVisible;
  }

  is_driver_details_filled_check() {
    const token = sessionStorage.getItem('Drive_you_applicationUser_token');

    this.http.get(this.baseUrl + `driver_details_submitted/?token=${token}`)
      .subscribe({
        next: (res: any) => {
          this.driver_details = res;
          const redirect_route = this.returnUrl;

          if (res.is_driver_details_filled) {
            if (this.returnUrl) {
              this.router.navigate([redirect_route]);
            } else {
              this.router.navigate(['/']);
            }
          } else {
            this.router.navigate(['/driver_details'], {
              queryParams: { phone_no: this.phone_no }
            });
          }
        },
        error: () => {
          // ❌ row not present
          this.router.navigate(['/driver_details'], {
            queryParams: { phone_no: this.phone_no }
          });
        }
      });
  }

  is_owner_details_filled_check() {
    const token = sessionStorage.getItem('Drive_you_applicationUser_token');

    this.http.get(this.baseUrl + `owner_details_submitted/?token=${token}`)
      .subscribe({
        next: (res: any) => {
          this.owner_details = res;
          const redirect_route = this.returnUrl;

          if (res.is_owner_details_filled) {
            if (this.returnUrl) {
              this.router.navigate([redirect_route]);
            } else {
              this.router.navigate(['/']);
            }
          } else {
            this.router.navigate(['/owner-details'], {
              queryParams: { phone_no: this.phone_no }
            });
          }
        },
        error: () => {
          // ❌ row not present
          this.router.navigate(['/owner-details'], {
            queryParams: { phone_no: this.phone_no }
          });
        }
      });
  }

  sendDriverLocationAfterLogin() {
    if (Number(sessionStorage.getItem('user_role')) !== 1) return;

    const token = sessionStorage.getItem('Drive_you_applicationUser_token');
    const location = sessionStorage.getItem('pending_driver_location');
    if (!location) return;

    const payload = {
      ...JSON.parse(location),
      token
    };

    this.http.post(this.baseUrl + 'driver_location/', payload)
      .subscribe(() => {
        sessionStorage.removeItem('pending_driver_location');
      });
  }

  requestLocation() {
    if (!('geolocation' in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.latitude = position.coords.latitude;
        this.longitude = position.coords.longitude;

        const payload = {
          token: sessionStorage.getItem('Drive_you_applicationUser_token'),
          lat: this.latitude,
          lan: this.longitude
        };

        this.http.post(this.baseUrl + 'driver_location/', payload)
          .subscribe(() => {
            sessionStorage.removeItem('pending_driver_location');
          });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          alert('Please allow location access');
        }
      }
    );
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
      position: 'bottom',
      cssClass: 'ionic-toast',
      buttons: [{ text: 'OK', role: 'cancel' }]
    });
    await toast.present();
  }
}