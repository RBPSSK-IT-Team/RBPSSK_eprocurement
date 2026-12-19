import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-portal-shell',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './auth-portal-shell.html',
  styleUrl: './auth-portal-shell.scss'
})
export class AuthPortalShellComponent {
  @Input() activeTab: 'login' | 'register' | 'forgot' = 'login';
}
