import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-owner-details',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
  ],
  templateUrl: './owner-details.component.html',
  styleUrl: './owner-details.component.css'
})
export class OwnerDetailsComponent {
  owner_details_submission: FormGroup
  phone_no: any
  states_lists: any
  city_lists: any
  vehicle_types: any
  vehicle_model_list: any
  vehicle_brand_list: any
  private baseUrl = environment.apiBaseUrl
  returnUrl: any

  constructor(private http: HttpClient, private fb: FormBuilder, private toastCtrl: ToastController, private route: ActivatedRoute, private router: Router) {
    this.owner_details_submission = this.fb.group({
      owner_address: ['', Validators.required],
      pincode: ['', [Validators.required]],
      owner_vehicle_number: ['', Validators.required],
      vehicle_insurance_number: ['', [Validators.required]],
      // vehicle_registration_number: ['', Validators.required],
      state: ['', Validators.required],
      city: ['', Validators.required],
      vehicle_type: ['', Validators.required],
      vehicle_brand: ['', Validators.required],
      vehicle_model_id: ['', Validators.required],
      bank_account_no: ['', Validators.required],
      ifsc_code: ['', Validators.required],
    })
  }

  ngOnInit() {
    console.log("ng on init called --------------");
    this.route.queryParams.subscribe(params => {
      this.phone_no = params['phone_no']
    })
    this.fetch_all_states()
    this.fetch_all_vehicle_types()
    this.fetch_all_vehicle_brands()
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/'
  }


  owner_details_updation() {
    const formData = new FormData();

    formData.append('phone_no', this.phone_no);
    formData.append('owner_address', this.owner_details_submission.get('owner_details')?.value);
    formData.append('pincode', this.owner_details_submission.get('pincode')?.value);
    formData.append('owner_vehicle_number', this.owner_details_submission.get('owner_vehicle_number')?.value);
    formData.append('vehicle_registration_number', this.owner_details_submission.get('owner_vehicle_number')?.value);
    formData.append('vehicle_insurance_number', String(this.owner_details_submission.get('vehicle_insurance_number')?.value));
    formData.append('state', String(this.owner_details_submission.get('state')?.value));
    formData.append('city', this.owner_details_submission.get('city')?.value);
    formData.append('vehicle_type', this.owner_details_submission.get('vehicle_type')?.value);
    formData.append('vehicle_brand', this.owner_details_submission.get('vehicle_brand')?.value);
    formData.append('vehicle_model_id', this.owner_details_submission.get('vehicle_model_id')?.value);
    formData.append('bank_account_no', this.owner_details_submission.get('bank_account_no')?.value);
    formData.append('ifsc_code', this.owner_details_submission.get('ifsc_code')?.value);

    this.http.put(this.baseUrl + 'owner-details-update/', formData)
      .subscribe({
        next: async (data: any) => {
          const redirect_route = this.returnUrl
          const toast = await this.toastCtrl.create({
            message: 'All the Information provided successfully! Welcome aboard.',
            duration: 3000,
            position: 'top',
            color: 'success',
          });
          await toast.present();
          if(this.returnUrl){
            this.router.navigate([redirect_route]);
          }
          else{
            this.router.navigate(['/']);
          }
        }
      });
  }

  fetch_all_states() {
    this.http.get(this.baseUrl + 'fetch-all-states/').subscribe((data: any) => {
      this.states_lists = data
    })
  }

  get_all_cities_by_state() {
    const states = this.owner_details_submission.get('state')?.value
    const quaryparams: any = []
    if (states) {
      quaryparams.push(`state_id=${states}`)
    }
    this.http.get(this.baseUrl + `all-cities-by-state/?${quaryparams}`).subscribe(async (data: any) => {
      this.city_lists = data
      const toast = await this.toastCtrl.create({
        message: 'All Vehicle types fetched successfully ✅',
        duration: 3000,
        position: 'top',
      });
      await toast.present();
    })
  }

  get_cities() {
    const state = this.owner_details_submission.get('state')?.value
    if (state) {
      this.get_all_cities_by_state()
    }
  }

  fetch_all_vehicle_types() {
    this.http.get(this.baseUrl + 'vehicles_types/').subscribe(async (data: any) => {
      this.vehicle_types = data
      const toast = await this.toastCtrl.create({
        message: 'All Vehicle types fetched successfully ✅',
        duration: 3000,
        position: 'top',
      });
      await toast.present();
    })
  }

  fetch_all_vehicle_brands() {
    this.http.get(this.baseUrl + 'vehicle_brand_api/').subscribe((data: any) => {
      this.vehicle_brand_list = data
    })
  }

  get_models_by_brand() {
    const brand = this.owner_details_submission.get('vehicle_brand')?.value
    if (brand) {
      this.fetch_all_vehicle_models_list()
    }
  }

  fetch_all_vehicle_models_list() {
    const brand = this.owner_details_submission.get('vehicle_brand')?.value
    const quaryparams: any = []
    if (brand) {
      quaryparams.push(`vehicle_brand_id=${brand}`)
    }
    this.http.get(this.baseUrl + `vehicle_model_names_api/?${quaryparams}`).subscribe((data: any) => {
      this.vehicle_model_list = data
    })
  }

  toUpperCase(controlName: string) {
    const control = this.owner_details_submission.get(controlName);
    if (control?.value) {
      control.setValue(control.value.toUpperCase(), { emitEvent: false });
    }
  }

  getCurrentPincode() {
    if (!navigator.geolocation) {
      alert('Geolocation not supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        this.fetchPincodeFromLatLng(lat, lng);
      },
      (error) => {
        console.error(error);
        alert('Location permission denied');
      }
    );
  }

  fetchPincodeFromLatLng(lat: number, lng: number) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;

    this.http.get(url).subscribe((res: any) => {
      const pincode = res?.address?.postcode;

      if (pincode) {
        this.owner_details_submission.patchValue({
          pincode: pincode
        });
      } else {
        alert('Unable to fetch pincode');
      }
    });
  }
}