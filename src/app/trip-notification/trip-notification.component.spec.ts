import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripNotificationComponent } from './trip-notification.component';

describe('TripNotificationComponent', () => {
  let component: TripNotificationComponent;
  let fixture: ComponentFixture<TripNotificationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripNotificationComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(TripNotificationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
