import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, retry } from 'rxjs/operators';
import { EventInterface, EventWithParticipants, UserInterface } from './event.interface';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class EventService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUri}/events`;
  private usersUrl = `${environment.apiUri}/users`;
  private uploadsUrl = `${environment.apiUri}/uploads`;

  // Event CRUD operations
  getEvents(search?: string): Observable<EventInterface[]> {
    const url = search ? `${this.apiUrl}?search=${encodeURIComponent(search)}` : this.apiUrl;
    console.log('Fetching events from endpoint:', url);
    return this.http
      .get<EventInterface[]>(url)
      .pipe(retry(3), catchError(this.handleError));
  }

  getEventById(id: string): Observable<EventInterface> {
    return this.http.get<EventInterface>(`${this.apiUrl}/${id}`).pipe(catchError(this.handleError));
  }

  createEvent(event: EventInterface): Observable<EventInterface> {
    return this.http.post<EventInterface>(this.apiUrl, event).pipe(catchError(this.handleError));
  }

  updateEvent(id: string, event: EventInterface): Observable<EventInterface> {
    return this.http
      .put<EventInterface>(`${this.apiUrl}/${id}`, event)
      .pipe(catchError(this.handleError));
  }

  deleteEvent(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(catchError(this.handleError));
  }

  getUploadUrl(fileName: string, contentType: string): Observable<UploadUrlResponse> {
    return this.http
      .post<UploadUrlResponse>(`${this.uploadsUrl}/presign`, { fileName, contentType })
      .pipe(catchError(this.handleError));
  }

  // Participant management operations
  getEventParticipants(eventId: string): Observable<EventWithParticipants> {
    return this.http
      .get<EventWithParticipants>(`${this.apiUrl}/${eventId}/participants`)
      .pipe(catchError(this.handleError));
  }

  addParticipant(eventId: string, userId: string): Observable<any> {
    return this.http
      .post(`${this.apiUrl}/${eventId}/participants`, { userId })
      .pipe(catchError(this.handleError));
  }

  removeParticipant(eventId: string, userId: string): Observable<any> {
    return this.http
      .delete(`${this.apiUrl}/${eventId}/participants/${userId}`)
      .pipe(catchError(this.handleError));
  }

  // User operations (for participant management)
  getUsers(search?: string): Observable<UserInterface[]> {
    const url = search ? `${this.usersUrl}?search=${encodeURIComponent(search)}` : this.usersUrl;
    return this.http
      .get<UserInterface[]>(url)
      .pipe(retry(3), catchError(this.handleError));
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An unknown error occurred';

    if (error.status === 404) {
      errorMessage = 'Resource not found (404)';
    } else if (error.status === 400) {
      errorMessage = error.error?.error || error.error?.message || 'Bad request (400)';
    } else if (error.status === 500) {
      errorMessage = 'Server error (500). Please try again later.';
    } else if (error.error instanceof ErrorEvent) {
      // Client-side or network error
      errorMessage = `Network error: ${error.error.message}`;
    }

    console.error('API Error:', errorMessage, error);
    return throwError(() => new Error(errorMessage));
  }
}

export interface UploadUrlResponse {
  uploadUrl: string;
  fileUrl: string;
  key: string;
}
