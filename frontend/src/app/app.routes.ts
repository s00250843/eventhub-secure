import { AnalyticsComponent } from './analytics/analytics';
import { analyticsGuard } from './analytics.guard';
import { Routes } from '@angular/router';
import { Events } from './events/events';
import { EventForm } from './events/event-form/event-form';
import { Participants } from './events/participants/participants';
import { LoginComponent } from './login/login';
import { SignupComponent } from './signup/signup';
import { UserDetailsComponent } from './users/user-details.component';
import { UserListComponent } from './users/user-list.component';
import { eventWriteGuard } from './event-write.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/events', pathMatch: 'full' },
  { path: 'analytics', component: AnalyticsComponent, canActivate: [analyticsGuard] },
  { path: 'events', component: Events },
  { path: 'events/new', component: EventForm, canActivate: [eventWriteGuard] },
  { path: 'events/edit/:id', component: EventForm, canActivate: [eventWriteGuard] },
  { path: 'events/:id/participants', component: Participants, canActivate: [eventWriteGuard] },
  { path: 'login', component: LoginComponent },
  { path: 'signup', component: SignupComponent },
  { path: 'user-list', component: UserListComponent },
  { path: 'user-list/:id', component: UserDetailsComponent },
  { path: 'users', redirectTo: '/user-list', pathMatch: 'full' },
];
