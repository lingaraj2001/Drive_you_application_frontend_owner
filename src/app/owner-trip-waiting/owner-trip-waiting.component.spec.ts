import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OwnerTripWaitingComponent } from './owner-trip-waiting.component';

describe('OwnerTripWaitingComponent', () => {
  let component: OwnerTripWaitingComponent;
  let fixture: ComponentFixture<OwnerTripWaitingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OwnerTripWaitingComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(OwnerTripWaitingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
