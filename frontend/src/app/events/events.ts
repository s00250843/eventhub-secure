import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthCustomService } from '../auth-custom.service';
import { EventService } from './event.service';
import { EventInterface } from './event.interface';

type EventCategory = 'All' | 'Music' | 'Sports' | 'Tech' | 'Community' | 'Other';

@Component({
  selector: 'app-events',
  imports: [CommonModule, FormsModule],
  templateUrl: './events.html',
  styleUrl: './events.scss',
})
export class Events implements OnInit {
  private eventService = inject(EventService);
  private router = inject(Router);
  private authService = inject(AuthCustomService);

  readonly categories: EventCategory[] = ['All', 'Music', 'Sports', 'Tech', 'Community', 'Other'];
  readonly events = signal<EventInterface[]>([]);
  readonly isLoading = signal(true);
  readonly currentSearchTerm = signal('');
  readonly selectedCategory = signal<EventCategory>('All');
  readonly canManageEvents = computed(() => {
    const role = this.authService.currentUser$.value?.role;
    return role === 'organiser' || role === 'admin';
  });
  readonly filteredEvents = computed(() =>
    this.events().filter((event) => {
      const matchesCategory =
        this.selectedCategory() === 'All' || this.getCategory(event) === this.selectedCategory();
      const searchTerm = this.currentSearchTerm().trim().toLowerCase();
      const haystack = `${event.name} ${event.description} ${event.location}`.toLowerCase();
      const matchesSearch = !searchTerm || haystack.includes(searchTerm);
      return matchesCategory && matchesSearch;
    }),
  );

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.isLoading.set(true);
    this.eventService.getEvents().subscribe({
      next: (events) => {
        this.events.set(events);
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading events:', error);
        this.isLoading.set(false);
        alert('Failed to load events');
      },
    });
  }

  setCategory(category: EventCategory): void {
    this.selectedCategory.set(category);
  }

  clearSearch(): void {
    this.currentSearchTerm.set('');
  }

  onCreateEvent(): void {
    this.router.navigate(['/events/new']);
  }

  onEditEvent(event: EventInterface): void {
    this.router.navigate(['/events/edit', event._id]);
  }

  onViewParticipants(event: EventInterface): void {
    this.router.navigate(['/events', event._id, 'participants']);
  }

  onDeleteEvent(event: EventInterface): void {
    if (confirm(`Are you sure you want to delete "${event.name}"?`)) {
      if (event._id) {
        this.eventService.deleteEvent(event._id).subscribe({
          next: () => {
            this.loadEvents();
          },
          error: (error) => {
            console.error('Error deleting event:', error);
            alert('Failed to delete event');
          },
        });
      }
    }
  }

  getParticipantCount(event: EventInterface): number {
    return event.participants?.length || 0;
  }

  formatDate(date: Date | string): string {
    return new Date(date).toLocaleString();
  }

  getCategory(event: EventInterface): EventCategory {
    const text = `${event.name} ${event.description} ${event.location}`.toLowerCase();

    if (/(music|concert|band|dj|festival|gig)/.test(text)) return 'Music';
    if (/(sport|football|soccer|basketball|tennis|match|run|fitness)/.test(text)) return 'Sports';
    if (/(tech|software|coding|developer|ai|startup|data|web)/.test(text)) return 'Tech';
    if (/(community|charity|volunteer|local|meetup|network|social)/.test(text)) return 'Community';

    return 'Other';
  }
}
