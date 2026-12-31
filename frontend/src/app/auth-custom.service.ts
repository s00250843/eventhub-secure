import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

// Login state. [S3, I4]
// - The token is kept in sessionStorage, not localStorage: it's gone when the tab closes, and
//   it isn't shared with other tabs. The nginx Content-Security-Policy blocks injected scripts,
//   and Angular escapes all template output, which together protect it from XSS.
// - Name and role come from the login response, not from inside the token (the token now only
//   holds the user id and role).
// - Logout tells the server to revoke the token, so a copied token stops working.
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

@Injectable({
  providedIn: 'root',
})
export class AuthCustomService {
  readonly currentUser$: BehaviorSubject<AuthUser | null>;
  readonly isAuthenticated$: BehaviorSubject<boolean>;
  private authenticateTimeout?: ReturnType<typeof setTimeout>;
  private http = inject(HttpClient);

  private tokenExpiry(token: string): number {
    try {
      return JSON.parse(atob(token.split('.')[1])).exp * 1000;
    } catch {
      return 0;
    }
  }

  login(email: string, password: string) {
    return this.http
      .post<{ accessToken: string; user: AuthUser }>(`${environment.apiUri}/auth`, { email, password })
      .pipe(
        tap(({ accessToken, user }) => {
          sessionStorage.setItem(TOKEN_KEY, accessToken);
          sessionStorage.setItem(USER_KEY, JSON.stringify(user));
          this.currentUser$.next(user);
          this.isAuthenticated$.next(true);
          this.startAuthenticateTimer(this.tokenExpiry(accessToken));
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

  // Restores the session from sessionStorage if the token hasn't expired.
  constructor() {
    const token = sessionStorage.getItem(TOKEN_KEY) || '';
    const expires = token ? this.tokenExpiry(token) : 0;
    const valid = expires > Date.now();
    const storedUser = valid ? (JSON.parse(sessionStorage.getItem(USER_KEY) || 'null') as AuthUser | null) : null;

    this.currentUser$ = new BehaviorSubject<AuthUser | null>(storedUser);
    this.isAuthenticated$ = new BehaviorSubject<boolean>(valid);
    if (valid) {
      this.startAuthenticateTimer(expires);
    } else {
      this.clearSession();
    }
  }

  public logout() {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token) {
      // Revoke on the server; clear locally whatever happens.
      this.http
        .post(`${environment.apiUri}/auth/logout`, {}, { headers: { Authorization: `Bearer ${token}` } })
        .subscribe({ error: () => undefined });
    }
    this.clearSession();
  }

  private clearSession() {
    if (this.authenticateTimeout) {
      clearTimeout(this.authenticateTimeout);
      this.authenticateTimeout = undefined;
    }
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    this.currentUser$?.next(null);
    this.isAuthenticated$?.next(false);
  }

  // Logs out automatically when the (15-minute) token expires.
  private startAuthenticateTimer(expires: number) {
    if (this.authenticateTimeout) {
      clearTimeout(this.authenticateTimeout);
    }
    this.authenticateTimeout = setTimeout(() => {
      if (this.isAuthenticated$.value) {
        this.logout();
      }
    }, Math.max(expires - Date.now(), 0));
  }
}

export interface AuthUser {
  userId?: string;
  email?: string;
  name: string;
  role: 'organiser' | 'attendee' | 'admin';
}
