import { Component, OnInit } from '@angular/core';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { EventService } from '../event.service';
import { EventInterface } from '../event.interface';

/**
 * EventForm Component
 * Handles both creating new events and editing existing events
 */
@Component({
  selector: 'app-event-form',
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
})
export class EventForm implements OnInit {
  private fb = new FormBuilder();

  eventForm!: FormGroup; // Reactive form group containing all form controls
  isEditMode = false; // Determines if we're editing an existing event or creating new
  eventId?: string; // Stores the event ID when in edit mode

  constructor(
    private eventService: EventService,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  // Initialises the form
  ngOnInit(): void {
    this.initForm();

    // Check URL params to determine if we're in edit mode (If there is an ID in url we are in edit mode)
    this.route.params.subscribe((params) => {
      const id = params['id'];
      if (id) {
        // If the ID is present then we are in edit mode, then we call the loadEvent function to get event info
        this.isEditMode = true;
        this.eventId = id;
        this.loadEvent(id);
      }
    });
  }

  /**
   * Initialize the reactive form with validation rules
   */
  private initForm(): void {
    this.eventForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(1)]],
      description: ['', [Validators.required, Validators.minLength(1)]],
      date: ['', [Validators.required]],
      location: ['', [Validators.required, Validators.minLength(1)]],
      imageUrl: [''],
      maxCapacity: [null, [Validators.min(1)]], // Optional field, must be positive if provided
    });
  }

  /**
   * Load existing event data from API and populate form
   * @param id - The event ID to load
   */
  private loadEvent(id: string): void {
    this.eventService.getEventById(id).subscribe({
      next: (event) => {
        this.eventForm.patchValue({
          name: event.name,
          description: event.description,
          // Convert date to datetime-local format (YYYY-MM-DDTHH:mm)
          date: event.date ? new Date(event.date).toISOString().slice(0, 16) : null,
          location: event.location,
          imageUrl: event.imageUrl || '',
          maxCapacity: event.maxCapacity,
        });
      },
      error: (error) => {
        console.error('Error loading event:', error);
        alert('Failed to load event details');
      },
    });
  }

  /**
   * Handle form submission - either create or update event
   */
  async onSubmit(): Promise<void> {
    if (this.eventForm.valid) {
      const eventData: EventInterface = this.eventForm.value;

      // Remove maxCapacity if it's null or empty
      // Backend doesn't accept null values, so we delete the field entirely
      if (!eventData.maxCapacity) {
        delete eventData.maxCapacity;
      }

      // Optional URL fields should be omitted entirely when blank.
      if (!eventData.imageUrl?.trim()) {
        delete eventData.imageUrl;
      }

      if (!eventData.thumbnailUrl?.trim()) {
        delete eventData.thumbnailUrl;
      }

      // If it is in edit mode and there is an event ID, update the event
      if (this.isEditMode && this.eventId) {
        this.eventService.updateEvent(this.eventId, eventData).subscribe({
          next: () => {
            this.router.navigate(['/events']);
          },
          error: (error) => {
            console.error('Error updating event:', error);
            alert('Failed to update event: ' + error.message);
          },
        });
      } else {
        // Create new event
        this.eventService.createEvent(eventData).subscribe({
          next: () => {
            this.router.navigate(['/events']);
          },
          error: (error) => {
            console.error('Error creating event:', error);
            alert('Failed to create event: ' + error.message);
          },
        });
      }
    } else {
      // Form is invalid - mark all fields as touched to show validation errors
      Object.keys(this.eventForm.controls).forEach((key) => {
        this.eventForm.get(key)?.markAsTouched();
      });
    }
  }

  /**
   * Navigate back to events list without saving
   */
  onCancel(): void {
    this.router.navigate(['/events']);
  }

  /**
   * Get user-friendly error message for form field
   * @param field - The name of the form field
   * @returns Error message string
   */
  getErrorMessage(field: string): string {
    const control = this.eventForm.get(field);
    if (control?.hasError('required')) {
      return 'This field is required';
    }
    if (control?.hasError('minlength')) {
      const minLength = control.errors?.['minlength']?.requiredLength;
      return `Minimum length is ${minLength} character${minLength > 1 ? 's' : ''}`;
    }
    if (control?.hasError('min')) {
      return 'Must be a positive number';
    }
    return '';
  }
}
