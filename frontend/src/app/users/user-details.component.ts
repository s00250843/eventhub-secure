import { AsyncPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { UserInterface } from '../events/event.interface';
import { UserService } from './user.service';

@Component({
  selector: 'app-user-details-component',
  standalone: true,
  imports: [RouterModule, AsyncPipe, DatePipe],
  templateUrl: './user-details.component.html',
  styleUrl: './user-details.component.scss',
})
export class UserDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private userService = inject(UserService);
  private router = inject(Router);

  id = '';
  user$: Observable<UserInterface> | undefined;

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id') || '';
    if (this.id) {
      this.user$ = this.userService.getUserById(this.id);
    }
  }

  deleteUser(): void {
    if (!this.id) return;
    this.userService.deleteUser(this.id).subscribe({
      next: () => {
        this.router.navigateByUrl('/user-list');
      },
      error: (err: Error) => {
        console.log(err.message);
      },
    });
  }
}
