import { Routes } from '@angular/router';
import { RegistrationComponent } from './registration/registration.component';
import { LoginComponent } from './login/login.component';
import { HomePageComponent } from './home-page/home-page.component';
import { DriverDetailsComponent } from './driver-details/driver-details.component';
import { OwnerDetailsComponent } from './owner-details/owner-details.component';
import { authGuard } from './auth.guard';
import { BookADriverComponent } from './book-a-driver/book-a-driver.component';
import { OwnerTripWaitingComponent } from './owner-trip-waiting/owner-trip-waiting.component';

export const routes: Routes = [
    { path: '', component: HomePageComponent },
    { path: 'register', component: RegistrationComponent },
    { path: 'user-login', component: LoginComponent },
    { path: 'driver_details', component: DriverDetailsComponent },
    { path: 'owner-details', component: OwnerDetailsComponent },
    { path: 'owner/book', component: BookADriverComponent, canActivate: [authGuard] },
    { path: 'owner/waiting', component: OwnerTripWaitingComponent }
];
