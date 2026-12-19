import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ORGANIZATION_PORTAL_CONFIG } from './organization-portal.config';

@Component({
  selector: 'app-organization-portal',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './organization-portal.html',
  styleUrl: './organization-portal.scss'
})
export class OrganizationPortalComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);

  readonly org = ORGANIZATION_PORTAL_CONFIG;
  readonly currentYear = new Date().getFullYear();

  ngOnInit(): void {
    this.route.fragment.subscribe((fragment) => {
      if (fragment) {
        setTimeout(() => this.scrollToSection(fragment), 50);
      }
    });
  }

  scrollToSection(sectionId: string): void {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
