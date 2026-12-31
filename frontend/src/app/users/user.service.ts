import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserInterface } from '../events/event.interface';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private http = inject(HttpClient);
  private usersUrl = `${environment.apiUri}/users`;

  getUsers(): Observable<UserInterface[]> {
    return this.http.get<UserInterface[]>(this.usersUrl);
  }

  getUserById(id: string): Observable<UserInterface> {
    return this.http.get<UserInterface>(`${this.usersUrl}/${id}`);
  }

  addUser(user: UserInterface): Observable<UserInterface> {
    return this.http.post<UserInterface>(this.usersUrl, user);
  }

  updateUser(id: string, user: UserInterface): Observable<UserInterface> {
    return this.http.put<UserInterface>(`${this.usersUrl}/${id}`, user);
  }

  deleteUser(id: string): Observable<void> {
    return this.http.delete<void>(`${this.usersUrl}/${id}`);
  }
}
