import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AuthCustomService } from '../auth-custom.service';
import { EventInterface } from '../events/event.interface';
import { EventService } from '../events/event.service';

type AnalyticsMetric = {
  label: string;
  value: string;
  detail: string;
};

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './analytics.html',
  styleUrl: './analytics.scss',
})
export class AnalyticsComponent implements OnInit {
  private eventService = inject(EventService);
  private authService = inject(AuthCustomService);

  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly allEvents = signal<EventInterface[]>([]);
  readonly myEvents = computed(() => {
    const userId = this.authService.currentUser$.value?.userId;
    if (!userId) {
      return [];
    }

    return this.allEvents().filter((event) => event.createdBy === userId);
  });

  readonly volumeMetrics = computed<AnalyticsMetric[]>(() => {
    const events = this.myEvents();
    const now = Date.now();

    return [
      {
        label: 'Total Events',
        value: String(events.length),
        detail: 'Events created by your account',
      },
      {
        label: 'Upcoming Events',
        value: String(
          events.filter(
            (event) =>
              new Date(event.date).getTime() >= now &&
              event.status !== 'cancelled' &&
              event.status !== 'completed',
          ).length,
        ),
        detail: 'Future events that are still active',
      },
      {
        label: 'Completed Events',
        value: String(events.filter((event) => event.status === 'completed').length),
        detail: 'Events marked as completed',
      },
      {
        label: 'Cancelled Events',
        value: String(events.filter((event) => event.status === 'cancelled').length),
        detail: 'Events marked as cancelled',
      },
    ];
  });

  readonly attendanceMetrics = computed<AnalyticsMetric[]>(() => {
    const events = this.myEvents();
    const totalRegistrations = events.reduce(
      (sum, event) => sum + this.getParticipantTotal(event),
      0,
    );

    return [
      {
        label: 'Total Registrations',
        value: String(totalRegistrations),
        detail: 'Registrations across your events',
      },
      {
        label: 'Average Per Event',
        value: String(events.length ? Math.round(totalRegistrations / events.length) : 0),
        detail: 'Average registrations per event',
      },
    ];
  });

  ngOnInit(): void {
    this.eventService.getEvents().subscribe({
      next: (events) => {
        this.allEvents.set(events);
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading analytics:', error);
        this.errorMessage.set('Unable to load analytics right now.');
        this.isLoading.set(false);
      },
    });
  }

  private getParticipantTotal(event: EventInterface): number {
    return event.participantCount ?? event.participants?.length ?? 0;
  }
}
