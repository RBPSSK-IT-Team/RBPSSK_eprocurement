import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import {
  DashboardService,
  DashboardSummary
} from '../../core/services/dashboard';

import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {

  private readonly dashboardService =
    inject(DashboardService);

  private readonly auth =
    inject(Auth);

  summary: DashboardSummary | null = null;

  loading = true;

  errorMessage = '';

  readonly currentDate = new Date();

  readonly userName = 'Mayur';


  // =====================================================
  // ADMIN ROLE
  // =====================================================

  get isAdmin(): boolean {

    const user = this.auth.getUser();

    const role = user?.role
      ?.trim()
      .toLowerCase();

    return [
      'admin',
      'purchase_admin'
    ].includes(role ?? '');
  }


  ngOnInit(): void {
    this.loadDashboard();
  }


  loadDashboard(): void {
 
    this.loading = true;

    this.errorMessage = '';

    this.dashboardService.getSummary().subscribe({

      next: (response) => {

        if (response.success) {

          this.summary = response.data;

        } else {

          this.errorMessage =
            response.message ||
            'Unable to load dashboard data.';

        }

        this.loading = false;   
      },

      error: (error) => {

        console.error(
          'Dashboard API error:',
          error
        );

        this.errorMessage =
          'Unable to load dashboard data.';

        this.loading = false;
      }

    });
  }


  formatStatus(status: string): string {

    return status
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (letter) =>
        letter.toUpperCase()
      );
  }
}