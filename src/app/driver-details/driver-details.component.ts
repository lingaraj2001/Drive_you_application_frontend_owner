import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

// ── Ionic Modules ──────────────────────────────────────────────────────────────
import { IonContent } from '@ionic/angular/standalone';
import { ToastController } from '@ionic/angular/standalone';
import { environment } from 'src/environments/environment';


@Component({
  selector: 'app-driver-details',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    // Ionic standalone components
    IonContent,
  ],
  templateUrl: './driver-details.component.html',
  styleUrl: './driver-details.component.css'
})
export class DriverDetailsComponent implements OnInit {
  driver_details_form: FormGroup;
  private baseUrl = environment.apiBaseUrl;
  license_variefied: boolean = false;
  vehicle_types: any;
  licenseFile: File | null = null;
  states_lists: any;
  city_lists: any;
  phone_no: any;
  returnUrl: any;

  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private toastCtrl: ToastController,       // replaces MatSnackBar
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.driver_details_form = this.fb.group({
      driver_address: ['', Validators.required],
      driver_license_no: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[A-Z]{2}[0-9]{13}$/)
        ]
      ],
      license_expiry_date: ['', [Validators.required]],
      experience_years: ['', [Validators.required]],
      availability_status: ['', Validators.required],
      state: ['', Validators.required],
      city: ['', Validators.required],
      vehicle_type: ['', Validators.required],
      bank_account_no: ['', Validators.required],
      ifsc_code: ['', Validators.required],
    });
  }

  ngOnInit() {
    console.log("ng on init called --------------");
    this.route.queryParams.subscribe(params => {
      this.phone_no = params['phone_no'];
    });

    this.fetch_all_states();
    this.fetch_all_vehicle_types();
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';
  }

  // ── Helper: show Ionic toast (replaces MatSnackBar) ────────────────────────
  private async showToast(message: string, color: 'success' | 'warning' | 'danger' = 'success') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      position: 'top',
      color,
    });
    await toast.present();
  }

  // ── Helper: update file name display ──────────────────────────────────────
  updateFileName(event: any) {
    const file: File = event.target.files[0];
    const display = document.getElementById('file-name-display');
    if (display) {
      display.textContent = file ? file.name : 'No file chosen';
    }
  }

  onFileSelected(event: any) {
    this.licenseFile = event.target.files[0];
  }

  fetch_all_states() {
    this.http.get(this.baseUrl + 'fetch-all-states/').subscribe((data: any) => {
      this.states_lists = data;
    });
  }

  driver_details_update() {
    const formData = new FormData();

    formData.append('phone_no', this.phone_no);
    formData.append('driver_address', this.driver_details_form.get('driver_address')?.value);
    formData.append('driver_license_no', this.driver_details_form.get('driver_license_no')?.value);
    formData.append('license_expiry_date', this.driver_details_form.get('license_expiry_date')?.value);
    formData.append('experience_years', String(this.driver_details_form.get('experience_years')?.value));
    formData.append('availability_status', this.driver_details_form.get('availability_status')?.value);
    formData.append('bank_account_no', this.driver_details_form.get('bank_account_no')?.value);
    formData.append('ifsc_code', this.driver_details_form.get('ifsc_code')?.value);
    formData.append('state', this.driver_details_form.get('state')?.value);
    formData.append('city', this.driver_details_form.get('city')?.value);
    formData.append('vehicle_type_prefered', this.driver_details_form.get('vehicle_type')?.value);

    if (this.licenseFile) {
      formData.append('license_image', this.licenseFile);
    }

    this.http.put(this.baseUrl + 'driver-details-update/', formData)
      .subscribe({
        next: (data: any) => {
          const redirect_route = this.returnUrl;
          this.showToast('All the Information provided successfully! Welcome aboard.', 'success');
          if (this.returnUrl) {
            this.router.navigate([redirect_route]);
          } else {
            this.router.navigate(['/']);
          }
        }
      });
  }

  fetch_all_vehicle_types() {
    this.http.get(this.baseUrl + 'vehicles_types/').subscribe((data: any) => {
      this.vehicle_types = data;
      this.showToast('All vehicle types fetched successfully ✅', 'success');
    });
  }

  get_all_cities_by_state() {
    const states = this.driver_details_form.get('state')?.value;
    const quaryparams: any = [];
    if (states) {
      quaryparams.push(`state_id=${states}`);
    }
    this.http.get(this.baseUrl + `all-cities-by-state/?${quaryparams}`).subscribe((data: any) => {
      this.city_lists = data;
      this.showToast('Cities fetched successfully ✅', 'success');
    });
  }

  get_cities() {
    const state = this.driver_details_form.get('state')?.value;
    if (state) {
      this.get_all_cities_by_state();
    }
  }

  toUpperCase(controlName: string) {
    const control = this.driver_details_form.get(controlName);
    if (control?.value) {
      control.setValue(control.value.toUpperCase(), { emitEvent: false });
    }
  }
}