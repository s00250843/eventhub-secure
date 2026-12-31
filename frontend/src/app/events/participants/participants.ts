import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../event.service';
import { EventWithParticipants, UserInterface } from '../event.interface';

@Component({
  selector: 'app-participants',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './participants.html',
  styleUrl: './participants.scss',
})
export class Participants implements OnInit {
  eventId!: string;
  event?: EventWithParticipants;
  allUsers: UserInterface[] = [];
  availableUsers: UserInterface[] = [];
  selectedUserId?: string;
  isLoading = true;
  toastMessage = '';
  private toastTimeout?: ReturnType<typeof setTimeout>;

  constructor(
    private route: ActivatedRoute,
    private router: Router, // for navigation
    private eventService: EventService, // handles api calls
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe((params) => {
      this.eventId = params['id'];
      this.loadData();
    });
  }

  loadData(): void {
    this.isLoading = true;

    // Load event with participants
    this.eventService.getEventParticipants(this.eventId).subscribe({
      next: (event) => {
        console.log('Event data received:', event);
        // Map API response to expected structure
        // Ensure participantDetails is always set from participants array
        const participantDetails = Array.isArray(event.participants)
          ? event.participants as UserInterface[]
          : [];
        this.event = {
          ...event,
          participantDetails,
        };
        console.log('Mapped event with participant details:', this.event);
        this.loadAllUsers();
      },
      error: (error) => {
        console.error('Error loading event:', error);
        alert('Failed to load event details');
        this.isLoading = false;
      },
    });
  }

  loadAllUsers(): void {
    console.log('Loading all users...');
    this.eventService.getUsers().subscribe({
      next: (users) => {
        console.log('Users loaded successfully:', users);
        this.allUsers = users;
        this.updateAvailableUsers();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.isLoading = false;
        this.cdr.detectChanges(); // forces angular to re render so it isn't stuck on loading
      },
    });
  }

  updateAvailableUsers(): void {
    const participantIds = (this.event?.participantDetails || []).map((p) => p._id);
    this.availableUsers = this.allUsers.filter((user) => !participantIds.includes(user._id));
  }

  addParticipant(): void {
    if (!this.selectedUserId) return;
    const selectedUser = this.availableUsers.find((user) => user._id === this.selectedUserId);

    this.eventService.addParticipant(this.eventId, this.selectedUserId).subscribe({
      next: () => {
        this.showToast(
          selectedUser
            ? `Participant added. Confirmation email sent to ${selectedUser.name}.`
            : 'Participant added. Confirmation email sent.',
        );
        this.selectedUserId = undefined;
        this.loadData();
      },
      error: (error) => {
        console.error('Error adding participant:', error);
        alert('Failed to add participant: ' + error.message);
      },
    });
  }

  removeParticipant(userId: string): void {
    if (confirm('Are you sure you want to remove this participant?')) {
      this.eventService.removeParticipant(this.eventId, userId).subscribe({
        next: () => {
          this.loadData();
        },
        error: (error) => {
          console.error('Error removing participant:', error);
          alert('Failed to remove participant');
        },
      });
    }
  }

  goBack(): void {
    this.router.navigate(['/events']);
  }

  isAtCapacity(): boolean {
    if (!this.event?.maxCapacity) return false;
    return (this.event?.participants?.length || 0) >= this.event.maxCapacity;
  }

  private showToast(message: string): void {
    this.toastMessage = message;
    this.cdr.detectChanges();

    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = setTimeout(() => {
      this.toastMessage = '';
      this.toastTimeout = undefined;
      this.cdr.detectChanges();
    }, 2000);
  }

}
