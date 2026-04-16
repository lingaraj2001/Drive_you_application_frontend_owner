import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BookADriverComponent } from './book-a-driver.component';

describe('BookADriverComponent', () => {
  let component: BookADriverComponent;
  let fixture: ComponentFixture<BookADriverComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookADriverComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(BookADriverComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
