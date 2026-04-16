import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { IonicModule } from '@ionic/angular';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, IonicModule],
  templateUrl: './bottom-nav.component.html',
  styleUrl: './bottom-nav.component.scss'
})
export class BottomNavComponent implements OnInit, OnDestroy {

  isVisible = true;

  // Routes where the bottom nav should NOT show
  private readonly HIDDEN_ROUTES = [
    '/driver/active-trip',
    '/owner/waiting',
  ];

  private sub = new Subscription();

  constructor(private router: Router) {}

  ngOnInit() {
    // Set initial visibility
    this.updateVisibility(this.router.url);

    // Update on every route change
    this.sub.add(
      this.router.events.pipe(
        filter(e => e instanceof NavigationEnd)
      ).subscribe((e: any) => {
        this.updateVisibility(e.urlAfterRedirects);
      })
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  private updateVisibility(url: string) {
    this.isVisible = !this.HIDDEN_ROUTES.some(route => url.startsWith(route));
  }
}