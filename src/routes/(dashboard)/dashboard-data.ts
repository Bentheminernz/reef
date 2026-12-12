import type { LayoutData } from './$types';

export type DashboardData = Extract<LayoutData, { signedIn: true }>;
