import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthCustomService } from '../auth-custom.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrl: './signup.scss',
})
export class SignupComponent {
  signupForm: FormGroup;
  errorMessage = '';
  successMessage = '';
  private fb = inject(FormBuilder);
  private authService = inject(AuthCustomService);
  private router = inject(Router);

  constructor() {
    this.signupForm = this.fb.group({
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      dob: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    });
  }

  onSubmit() {
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    this.authService.register(this.name, this.email, this.dob, this.password).subscribe({
      next: () => {
        this.successMessage = 'Account created. Redirecting to login...';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 1000);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Unable to create account';
      },
    });
  }

  get name() {
    return this.signupForm.get('name')?.value;
  }

  get email() {
    return this.signupForm.get('email')?.value;
  }

  get dob() {
    return this.signupForm.get('dob')?.value;
  }

  get password() {
    return this.signupForm.get('password')?.value;
  }

  get confirmPassword() {
    return this.signupForm.get('confirmPassword')?.value;
  }
}
