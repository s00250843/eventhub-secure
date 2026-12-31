import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthCustomService {
  readonly currentUser$: BehaviorSubject<AuthUser | null>;
  readonly isAuthenticated$: BehaviorSubject<boolean>;
  private authenticateTimeout?: ReturnType<typeof setTimeout>;
  private http = inject(HttpClient);

  private parseUserFromToken(token: string): AuthUser {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  }

  // Logs in via API, persists JWT/user, updates auth state, and starts an expiry-based auto-logout timer.
  login(email: string, password: string) {
    return this.http
      .post<{ accessToken: string }>(`${environment.apiUri}/auth`, { email, password })
      .pipe(
        tap(({ accessToken }) => {
          localStorage.setItem('token', accessToken);

          const payload = JSON.parse(atob(accessToken.split('.')[1]));
          const expires = payload.exp * 1000;
          const user = this.parseUserFromToken(accessToken);
          localStorage.setItem('user', JSON.stringify(user));

          this.currentUser$.next(user);
          this.isAuthenticated$.next(true);
          this.startAuthenticateTimer(expires);
        }),
      );
  }

  register(name: string, email: string, dob: string, password: string) {
    return this.http.post<{ message: string }>(`${environment.apiUri}/auth/register`, {
      name,
      email,
      dob,
      password,
    });
  }

  // Restores previous auth state from localStorage by checking the stored JWT expiry.
  constructor() {
    const token = localStorage.getItem('token') || '';
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    const restoredUser = token ? this.parseUserFromToken(token) : storedUser;
    this.currentUser$ = new BehaviorSubject<AuthUser | null>(restoredUser);

    // if there's a token we need to check if it is expired
    //
    if (token != '') {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expires = payload.exp * 1000;
      if (expires > Date.now()) {
        localStorage.setItem('user', JSON.stringify(restoredUser));
        this.isAuthenticated$ = new BehaviorSubject<boolean>(true);
        this.startAuthenticateTimer(expires);
      } else {
        this.isAuthenticated$ = new BehaviorSubject<boolean>(false);
      }
    } else {
      this.isAuthenticated$ = new BehaviorSubject<boolean>(false);
    }
  }

  // Clears token/user from storage, cancels the expiry timer, and marks the user as logged out.
  public logout() {
    if (this.authenticateTimeout) {
      clearTimeout(this.authenticateTimeout);
      this.authenticateTimeout = undefined;
    }
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    this.currentUser$.next(null);
    this.isAuthenticated$.next(false);
  }

  // Schedules an automatic logout one minute before token expiry (refresh tokens not implemented).
  private startAuthenticateTimer(expires: number) {
    // We need to set a timeout to re authenticate with the api one minute before the token expires

    const timeout = expires - Date.now() - 60 * 1000;

    if (this.authenticateTimeout) {
      clearTimeout(this.authenticateTimeout);
    }

    this.authenticateTimeout = setTimeout(() => {
      if (this.isAuthenticated$.value) {
        // Refresh tokens are not implemented yet so we logout instead
        this.logout();
      }
    }, timeout);
  }
}

export interface AuthUser {
  userId?: string;
  email: string;
  name: string;
  role: 'organiser' | 'attendee' | 'admin';
}
