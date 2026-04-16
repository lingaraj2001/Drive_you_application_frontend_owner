import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OwnerTripBarComponent } from './owner-trip-bar.component';

describe('OwnerTripBarComponent', () => {
  let component: OwnerTripBarComponent;
  let fixture: ComponentFixture<OwnerTripBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OwnerTripBarComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(OwnerTripBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
