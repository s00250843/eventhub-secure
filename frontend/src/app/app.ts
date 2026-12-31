import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { AuthCustomService } from './auth-custom.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('Tadhgs Frontend Test');
  protected authService = inject(AuthCustomService);
  private router = inject(Router);

  onLogout() {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }
}
