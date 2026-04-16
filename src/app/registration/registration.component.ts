import { Component } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
  ],
  templateUrl: './registration.component.html',
  styleUrl: './registration.component.css'
})
export class RegistrationComponent {
  private baseUrl = environment.apiBaseUrl
  registration: FormGroup
  roles_list: any
  passwordVisible: boolean = false;
  confirmPasswordVisible: boolean = false;

  constructor(private http: HttpClient, private fb: FormBuilder, private toastCtrl: ToastController, private router: Router) {
    this.registration = this.fb.group({
      name: ['', Validators.required],
      last_name: ['', Validators.required],
      email: ['', [
        Validators.required,
        Validators.email,
        Validators.maxLength(100), // optional, limit email length
        Validators.pattern('^[a-zA-Z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,4}$') // stricter regex
      ]],
      phone_no: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      role_id: ['', Validators.required],
      password: ['', [
        Validators.required,
        Validators.pattern('(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[$@$!%*?&])[A-Za-z\\d$@$!%*?&].{8,}')
      ]],
      confirm_password: ['', Validators.required]
    })
  }

  ngOnInit() {
    this.registration.reset()
    this.fetch_all_roles()
  }

  async register() {
    const password = this.registration.get('password')?.value;
    const confirmPassword = this.registration.get('confirm_password')?.value;

    // 🔹 Step 1: Password match check
    if (password !== confirmPassword) {
      const toast = await this.toastCtrl.create({
        message: '❌ Password and Confirm Password do not match!',
        duration: 3000,
        position: 'top',
        color: 'danger',
      });
      await toast.present();
      return;
    }

    // 🔹 Step 2: Payload
    const payload = {
      name: this.registration.get('name')?.value,
      last_name: this.registration.get('last_name')?.value,
      email: this.registration.get('email')?.value,
      phone_no: this.registration.get('phone_no')?.value,
      role_id: this.registration.get('role_id')?.value,
      password: password,
    };

    // 🔹 Step 3: API call
    this.http.post(this.baseUrl + 'Register/', payload).subscribe({
      next: async (data: any) => {
        const toast = await this.toastCtrl.create({
          message: '✅ Registration successful! Welcome aboard.',
          duration: 3000,
          position: 'top',
          color: 'success',
        });
        await toast.present();
        if((this.registration.get('role_id')?.value) == 1){
          this.router.navigate(['/driver_details'],{
            queryParams: { phone_no: this.registration.get('phone_no')?.value }
          })
        }
        else{
          this.router.navigate(['/owner-details'],{
            queryParams: { phone_no: this.registration.get('phone_no')?.value }
          })
        }
        this.registration.reset();
      },
      error: async (error) => {
        console.error('Registration error:', error);

        let errorMsg = '⚠️ Something went wrong. Please try again later.';

        // ✅ If backend sends validation messages (e.g., duplicate email/phone)
        if (error.error) {
          if (typeof error.error === 'string') {
            // case: backend sends plain text
            errorMsg = error.error;
          } else if (error.error.detail) {
            // case: backend sends {"detail": "..."}
            errorMsg = error.error.detail;
          } else {
            // ✅ case: backend sends field errors like {"email": [...], "phone_no": [...]}
            errorMsg = ([] as string[]).concat(...Object.values(error.error) as string[][]).join('\n');
          }
        }

        const toast = await this.toastCtrl.create({
          message: errorMsg,
          duration: 4000,
          position: 'top',
          color: 'danger',
        });
        await toast.present();
      }
    });
  }

  async fetch_all_roles() {
    this.http.get(this.baseUrl + 'roles/').subscribe(async (data: any) => {
      this.roles_list = data
      const toast = await this.toastCtrl.create({
        message: 'All roles fetched successfully ✅',
        duration: 3000,
        position: 'top',
      });
      await toast.present();
    })
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  // Method to toggle visibility for the confirm password field
  toggleConfirmPasswordVisibility(): void {
    this.confirmPasswordVisible = !this.confirmPasswordVisible;
  }

}