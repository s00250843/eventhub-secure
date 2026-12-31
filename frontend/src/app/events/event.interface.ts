export interface EventInterface {
  _id?: string;
  name: string;
  description: string;
  date: Date | string;
  location: string;
  category?: 'music' | 'sports' | 'tech' | 'community' | 'other';
  status?: 'draft' | 'published' | 'cancelled' | 'completed';
  imageUrl?: string;
  thumbnailUrl?: string;
  createdBy?: string;
  participantCount?: number;
  participants?: string[];
  maxCapacity?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UserInterface {
  _id?: string;
  name: string;
  dob: Date | string;
  role: 'organiser' | 'attendee' | 'admin';
  createdAt?: Date;
  updatedAt?: Date;
}

export interface EventWithParticipants extends Omit<EventInterface, 'participants'> {
  eventId?: string;
  eventName?: string;
  participantDetails?: UserInterface[];
  participantCount?: number;
  participants?: UserInterface[];
}
