import type { UserRole } from '../types';

export interface SidebarNavItem {
  slug: string;
  to: string;
  label: string;
  iconKey: string;
  group: string;
  badgeKey?: string;
}

export interface QuickActionDef {
  label: string;
  to: string;
  iconKey: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

export interface WorkspaceConfig {
  role: UserRole;
  title: string;
  shortTitle: string;
  basePath: string;
  description: string;
  groups: string[];
  navItems: SidebarNavItem[];
  quickActions: QuickActionDef[];
}

export const ROLE_WORKSPACE_CONFIGS: Record<UserRole, WorkspaceConfig> = {
  customer: {
    role: 'customer',
    title: 'Homeowner / Customer',
    shortTitle: 'Homeowner',
    basePath: '/dashboard',
    description: 'Manage rooftop solar design, ROI, quotations, installation & savings',
    groups: ['Overview', 'Solar Planning', 'Marketplace & Tracking', 'Operations & Account'],
    navItems: [
      { slug: 'overview', to: '/dashboard', label: 'Overview', iconKey: 'LayoutDashboard', group: 'Overview' },
      { slug: 'my-properties', to: '/dashboard/homeowner/my-properties', label: 'My Properties', iconKey: 'Home', group: 'Solar Planning' },
      { slug: 'ai-rooftop-analysis', to: '/dashboard/homeowner/ai-rooftop-analysis', label: 'AI Rooftop Analysis', iconKey: 'ScanSearch', group: 'Solar Planning' },
      { slug: '3d-solar-studio', to: '/dashboard/homeowner/3d-solar-studio', label: '3D Solar Studio', iconKey: 'Box', group: 'Solar Planning' },
      { slug: 'solar-cost-calculator', to: '/dashboard/homeowner/solar-cost-calculator', label: 'Solar Cost Calculator', iconKey: 'Calculator', group: 'Solar Planning' },
      { slug: 'solar-marketplace', to: '/dashboard/homeowner/solar-marketplace', label: 'Solar Marketplace', iconKey: 'Store', group: 'Marketplace & Tracking' },
      { slug: 'my-quotations', to: '/dashboard/homeowner/my-quotations', label: 'My Quotations', iconKey: 'FileText', group: 'Marketplace & Tracking' },
      { slug: 'installation-tracker', to: '/dashboard/homeowner/installation-tracker', label: 'Installation Tracker', iconKey: 'Wrench', group: 'Marketplace & Tracking' },
      { slug: 'government-schemes', to: '/dashboard/homeowner/government-schemes', label: 'Government Schemes', iconKey: 'Landmark', group: 'Marketplace & Tracking' },
      { slug: 'expert-consultation', to: '/dashboard/homeowner/expert-consultation', label: 'Expert Consultation', iconKey: 'CalendarClock', group: 'Marketplace & Tracking' },
      { slug: 'neighbourhood-community', to: '/dashboard/homeowner/neighbourhood-community', label: 'Neighbourhood Community', iconKey: 'Users', group: 'Marketplace & Tracking' },
      { slug: 'ev-charging', to: '/dashboard/homeowner/ev-charging', label: 'EV Charging', iconKey: 'Zap', group: 'Marketplace & Tracking' },
      { slug: 'solar-monitoring', to: '/dashboard/homeowner/solar-monitoring', label: 'Solar Monitoring', iconKey: 'Activity', group: 'Operations & Account' },
      { slug: 'ai-solar-adviser', to: '/dashboard/homeowner/ai-solar-adviser', label: 'AI Solar Adviser', iconKey: 'Sparkles', group: 'Operations & Account' },
      { slug: 'maintenance', to: '/dashboard/homeowner/maintenance', label: 'Maintenance', iconKey: 'ShieldCheck', group: 'Operations & Account' },
      { slug: 'reports', to: '/dashboard/homeowner/reports', label: 'Reports', iconKey: 'BarChart3', group: 'Operations & Account' },
      { slug: 'notifications', to: '/dashboard/homeowner/notifications', label: 'Notifications', iconKey: 'Bell', group: 'Operations & Account', badgeKey: 'notifications' },
      { slug: 'settings', to: '/dashboard/homeowner/settings', label: 'Settings', iconKey: 'Settings', group: 'Operations & Account' },
    ],
    quickActions: [
      { label: 'Add Property', to: '/dashboard/homeowner/my-properties', iconKey: 'Home', variant: 'primary' },
      { label: 'Analyse Rooftop', to: '/dashboard/homeowner/ai-rooftop-analysis', iconKey: 'ScanSearch', variant: 'outline' },
      { label: 'Open 3D Studio', to: '/dashboard/homeowner/3d-solar-studio', iconKey: 'Box', variant: 'secondary' },
      { label: 'Calculate Savings', to: '/dashboard/homeowner/solar-cost-calculator', iconKey: 'Calculator', variant: 'outline' },
      { label: 'Find Vendor', to: '/dashboard/homeowner/solar-marketplace', iconKey: 'Store', variant: 'outline' },
      { label: 'Book Expert', to: '/dashboard/homeowner/expert-consultation', iconKey: 'CalendarClock', variant: 'outline' },
    ],
  },

  vendor: {
    role: 'vendor',
    title: 'Solar Vendor',
    shortTitle: 'Solar Vendor',
    basePath: '/dashboard/vendor',
    description: 'Manage product catalogue, leads, quotations & 13-stage installations',
    groups: ['Business & Profile', 'Catalogue & Sales', 'Project Delivery', 'Finance & Support'],
    navItems: [
      { slug: 'business-overview', to: '/dashboard/vendor', label: 'Business Overview', iconKey: 'LayoutDashboard', group: 'Business & Profile' },
      { slug: 'company-profile', to: '/dashboard/vendor/company-profile', label: 'Company Profile', iconKey: 'Building2', group: 'Business & Profile' },
      { slug: 'verification-status', to: '/dashboard/vendor/verification-status', label: 'Verification Status', iconKey: 'BadgeCheck', group: 'Business & Profile' },
      { slug: 'service-areas', to: '/dashboard/vendor/service-areas', label: 'Service Areas', iconKey: 'MapPin', group: 'Business & Profile' },
      { slug: 'product-catalogue', to: '/dashboard/vendor/product-catalogue', label: 'Product Catalogue', iconKey: 'Package', group: 'Catalogue & Sales' },
      { slug: 'installation-packages', to: '/dashboard/vendor/installation-packages', label: 'Installation Packages', iconKey: 'Layers', group: 'Catalogue & Sales' },
      { slug: 'customer-leads', to: '/dashboard/vendor/customer-leads', label: 'Customer Leads', iconKey: 'Users', group: 'Catalogue & Sales' },
      { slug: 'quotation-requests', to: '/dashboard/vendor/quotation-requests', label: 'Quotation Requests', iconKey: 'FileText', group: 'Catalogue & Sales', badgeKey: 'quotations' },
      { slug: 'create-quotation', to: '/dashboard/vendor/create-quotation', label: 'Create Quotation', iconKey: 'PlusCircle', group: 'Catalogue & Sales' },
      { slug: 'active-projects', to: '/dashboard/vendor/active-projects', label: 'Active Projects', iconKey: 'FolderKanban', group: 'Project Delivery' },
      { slug: 'installation-schedule', to: '/dashboard/vendor/installation-schedule', label: 'Installation Schedule', iconKey: 'Calendar', group: 'Project Delivery' },
      { slug: 'installation-progress', to: '/dashboard/vendor/installation-progress', label: 'Installation Progress', iconKey: 'Wrench', group: 'Project Delivery' },
      { slug: 'customer-messages', to: '/dashboard/vendor/customer-messages', label: 'Customer Messages', iconKey: 'MessageSquare', group: 'Project Delivery' },
      { slug: 'reviews-and-ratings', to: '/dashboard/vendor/reviews-and-ratings', label: 'Reviews and Ratings', iconKey: 'Star', group: 'Finance & Support' },
      { slug: 'revenue-and-payments', to: '/dashboard/vendor/revenue-and-payments', label: 'Revenue and Payments', iconKey: 'IndianRupee', group: 'Finance & Support' },
      { slug: 'analytics', to: '/dashboard/vendor/analytics', label: 'Analytics', iconKey: 'BarChart3', group: 'Finance & Support' },
      { slug: 'support', to: '/dashboard/vendor/support', label: 'Support', iconKey: 'LifeBuoy', group: 'Finance & Support' },
      { slug: 'settings', to: '/dashboard/vendor/settings', label: 'Settings', iconKey: 'Settings', group: 'Finance & Support' },
    ],
    quickActions: [
      { label: 'Add Product', to: '/dashboard/vendor/product-catalogue', iconKey: 'Package', variant: 'primary' },
      { label: 'View New Leads', to: '/dashboard/vendor/customer-leads', iconKey: 'Users', variant: 'outline' },
      { label: 'Create Quotation', to: '/dashboard/vendor/create-quotation', iconKey: 'PlusCircle', variant: 'secondary' },
      { label: 'Update Installation', to: '/dashboard/vendor/installation-progress', iconKey: 'Wrench', variant: 'outline' },
    ],
  },

  expert: {
    role: 'expert',
    title: 'Solar Expert',
    shortTitle: 'Solar Expert',
    basePath: '/dashboard/expert',
    description: 'Manage consultation availability, 1-on-1 video calls & earnings',
    groups: ['Overview & Credentials', 'Consultations', 'Client Workspace', 'Finance & Account'],
    navItems: [
      { slug: 'overview', to: '/dashboard/expert', label: 'Overview', iconKey: 'LayoutDashboard', group: 'Overview & Credentials' },
      { slug: 'expert-profile', to: '/dashboard/expert/expert-profile', label: 'Expert Profile', iconKey: 'UserCheck', group: 'Overview & Credentials' },
      { slug: 'qualifications', to: '/dashboard/expert/qualifications', label: 'Qualifications', iconKey: 'Award', group: 'Overview & Credentials' },
      { slug: 'verification', to: '/dashboard/expert/verification', label: 'Verification', iconKey: 'BadgeCheck', group: 'Overview & Credentials' },
      { slug: 'availability-calendar', to: '/dashboard/expert/availability-calendar', label: 'Availability Calendar', iconKey: 'Calendar', group: 'Consultations' },
      { slug: 'appointment-requests', to: '/dashboard/expert/appointment-requests', label: 'Appointment Requests', iconKey: 'CalendarClock', group: 'Consultations', badgeKey: 'appointments' },
      { slug: 'upcoming-consultations', to: '/dashboard/expert/upcoming-consultations', label: 'Upcoming Consultations', iconKey: 'Clock', group: 'Consultations' },
      { slug: 'video-meetings', to: '/dashboard/expert/video-meetings', label: 'Video Meetings', iconKey: 'Video', group: 'Consultations' },
      { slug: 'customer-messages', to: '/dashboard/expert/customer-messages', label: 'Customer Messages', iconKey: 'MessageSquare', group: 'Client Workspace' },
      { slug: 'shared-documents', to: '/dashboard/expert/shared-documents', label: 'Shared Documents', iconKey: 'FileText', group: 'Client Workspace' },
      { slug: 'consultation-history', to: '/dashboard/expert/consultation-history', label: 'Consultation History', iconKey: 'History', group: 'Client Workspace' },
      { slug: 'earnings', to: '/dashboard/expert/earnings', label: 'Earnings', iconKey: 'IndianRupee', group: 'Finance & Account' },
      { slug: 'reviews', to: '/dashboard/expert/reviews', label: 'Reviews', iconKey: 'Star', group: 'Finance & Account' },
      { slug: 'settings', to: '/dashboard/expert/settings', label: 'Settings', iconKey: 'Settings', group: 'Finance & Account' },
    ],
    quickActions: [
      { label: 'Set Availability', to: '/dashboard/expert/availability-calendar', iconKey: 'Calendar', variant: 'primary' },
      { label: 'View Appointments', to: '/dashboard/expert/appointment-requests', iconKey: 'CalendarClock', variant: 'outline' },
      { label: 'Start Consultation', to: '/dashboard/expert/video-meetings', iconKey: 'Video', variant: 'secondary' },
    ],
  },

  ev_host: {
    role: 'ev_host',
    title: 'EV Charger Host',
    shortTitle: 'Charger Host',
    basePath: '/dashboard/ev-host',
    description: 'Manage charging stations, QR codes, live sessions & payouts',
    groups: ['Overview & Stations', 'Operations & Pricing', 'Bookings & Sessions', 'Earnings & Support'],
    navItems: [
      { slug: 'overview', to: '/dashboard/ev-host', label: 'Overview', iconKey: 'LayoutDashboard', group: 'Overview & Stations' },
      { slug: 'my-charging-stations', to: '/dashboard/ev-host/my-charging-stations', label: 'My Charging Stations', iconKey: 'PlugZap', group: 'Overview & Stations' },
      { slug: 'register-new-charger', to: '/dashboard/ev-host/register-new-charger', label: 'Register New Charger', iconKey: 'PlusCircle', group: 'Overview & Stations' },
      { slug: 'verification-status', to: '/dashboard/ev-host/verification-status', label: 'Verification Status', iconKey: 'BadgeCheck', group: 'Overview & Stations' },
      { slug: 'charger-availability', to: '/dashboard/ev-host/charger-availability', label: 'Charger Availability', iconKey: 'Power', group: 'Operations & Pricing' },
      { slug: 'pricing-management', to: '/dashboard/ev-host/pricing-management', label: 'Pricing Management', iconKey: 'IndianRupee', group: 'Operations & Pricing' },
      { slug: 'qr-code-management', to: '/dashboard/ev-host/qr-code-management', label: 'QR Code Management', iconKey: 'QrCode', group: 'Operations & Pricing' },
      { slug: 'booking-requests', to: '/dashboard/ev-host/booking-requests', label: 'Booking Requests', iconKey: 'CalendarCheck', group: 'Bookings & Sessions', badgeKey: 'bookings' },
      { slug: 'active-sessions', to: '/dashboard/ev-host/active-sessions', label: 'Active Sessions', iconKey: 'Activity', group: 'Bookings & Sessions' },
      { slug: 'booking-history', to: '/dashboard/ev-host/booking-history', label: 'Booking History', iconKey: 'History', group: 'Bookings & Sessions' },
      { slug: 'earnings-dashboard', to: '/dashboard/ev-host/earnings-dashboard', label: 'Earnings Dashboard', iconKey: 'Wallet', group: 'Earnings & Support' },
      { slug: 'payout-management', to: '/dashboard/ev-host/payout-management', label: 'Payout Management', iconKey: 'Banknote', group: 'Earnings & Support' },
      { slug: 'customer-reviews', to: '/dashboard/ev-host/customer-reviews', label: 'Customer Reviews', iconKey: 'Star', group: 'Earnings & Support' },
      { slug: 'analytics', to: '/dashboard/ev-host/analytics', label: 'Analytics', iconKey: 'BarChart3', group: 'Earnings & Support' },
      { slug: 'support', to: '/dashboard/ev-host/support', label: 'Support', iconKey: 'LifeBuoy', group: 'Earnings & Support' },
      { slug: 'settings', to: '/dashboard/ev-host/settings', label: 'Settings', iconKey: 'Settings', group: 'Earnings & Support' },
    ],
    quickActions: [
      { label: 'Register Charger', to: '/dashboard/ev-host/register-new-charger', iconKey: 'PlusCircle', variant: 'primary' },
      { label: 'Generate QR Code', to: '/dashboard/ev-host/qr-code-management', iconKey: 'QrCode', variant: 'secondary' },
      { label: 'Update Availability', to: '/dashboard/ev-host/charger-availability', iconKey: 'Power', variant: 'outline' },
      { label: 'View Earnings', to: '/dashboard/ev-host/earnings-dashboard', iconKey: 'Wallet', variant: 'outline' },
    ],
  },

  ev_owner: {
    role: 'ev_owner',
    title: 'EV Owner',
    shortTitle: 'EV Owner',
    basePath: '/dashboard/ev-owner',
    description: 'Discover nearby chargers, scan QR, track sessions & receipts',
    groups: ['Discovery', 'Sessions & Bookings', 'Wallet & Preferences'],
    navItems: [
      { slug: 'overview', to: '/dashboard/ev-owner', label: 'Overview', iconKey: 'LayoutDashboard', group: 'Discovery' },
      { slug: 'find-nearby-chargers', to: '/dashboard/ev-owner/find-nearby-chargers', label: 'Find Nearby Chargers', iconKey: 'Search', group: 'Discovery' },
      { slug: 'interactive-charging-map', to: '/dashboard/ev-owner/interactive-charging-map', label: 'Interactive Charging Map', iconKey: 'MapPin', group: 'Discovery' },
      { slug: 'scan-qr-code', to: '/dashboard/ev-owner/scan-qr-code', label: 'Scan QR Code', iconKey: 'QrCode', group: 'Discovery' },
      { slug: 'my-bookings', to: '/dashboard/ev-owner/my-bookings', label: 'My Bookings', iconKey: 'CalendarCheck', group: 'Sessions & Bookings' },
      { slug: 'active-charging-session', to: '/dashboard/ev-owner/active-charging-session', label: 'Active Charging Session', iconKey: 'Zap', group: 'Sessions & Bookings' },
      { slug: 'charging-history', to: '/dashboard/ev-owner/charging-history', label: 'Charging History', iconKey: 'History', group: 'Sessions & Bookings' },
      { slug: 'payments-and-receipts', to: '/dashboard/ev-owner/payments-and-receipts', label: 'Payments and Receipts', iconKey: 'Receipt', group: 'Wallet & Preferences' },
      { slug: 'favourite-chargers', to: '/dashboard/ev-owner/favourite-chargers', label: 'Favourite Chargers', iconKey: 'Heart', group: 'Wallet & Preferences' },
      { slug: 'my-ev-profile', to: '/dashboard/ev-owner/my-ev-profile', label: 'My EV Profile', iconKey: 'Car', group: 'Wallet & Preferences' },
      { slug: 'reviews', to: '/dashboard/ev-owner/reviews', label: 'Reviews', iconKey: 'Star', group: 'Wallet & Preferences' },
      { slug: 'support', to: '/dashboard/ev-owner/support', label: 'Support', iconKey: 'LifeBuoy', group: 'Wallet & Preferences' },
      { slug: 'settings', to: '/dashboard/ev-owner/settings', label: 'Settings', iconKey: 'Settings', group: 'Wallet & Preferences' },
    ],
    quickActions: [
      { label: 'Find Charger', to: '/dashboard/ev-owner/find-nearby-chargers', iconKey: 'Search', variant: 'primary' },
      { label: 'Scan QR', to: '/dashboard/ev-owner/scan-qr-code', iconKey: 'QrCode', variant: 'secondary' },
      { label: 'Book Charging', to: '/dashboard/ev-owner/interactive-charging-map', iconKey: 'CalendarCheck', variant: 'outline' },
      { label: 'View Receipts', to: '/dashboard/ev-owner/payments-and-receipts', iconKey: 'Receipt', variant: 'outline' },
    ],
  },

  admin: {
    role: 'admin',
    title: 'Administrator',
    shortTitle: 'Admin',
    basePath: '/dashboard/admin',
    description: 'Platform governance, verification queues, finance, AI & audit logs',
    groups: ['Governance', 'Verifications', 'Operations & Ecosystem', 'Finance & Security'],
    navItems: [
      { slug: 'admin-overview', to: '/dashboard/admin', label: 'Admin Overview', iconKey: 'LayoutDashboard', group: 'Governance' },
      { slug: 'user-management', to: '/dashboard/admin/user-management', label: 'User Management', iconKey: 'Users', group: 'Governance' },
      { slug: 'role-management', to: '/dashboard/admin/role-management', label: 'Role Management', iconKey: 'KeyRound', group: 'Governance' },
      { slug: 'vendor-verification', to: '/dashboard/admin/vendor-verification', label: 'Vendor Verification', iconKey: 'Store', group: 'Verifications', badgeKey: 'verifications' },
      { slug: 'expert-verification', to: '/dashboard/admin/expert-verification', label: 'Expert Verification', iconKey: 'UserCheck', group: 'Verifications' },
      { slug: 'ev-charger-verification', to: '/dashboard/admin/ev-charger-verification', label: 'EV Charger Verification', iconKey: 'PlugZap', group: 'Verifications' },
      { slug: 'property-assessment-reviews', to: '/dashboard/admin/property-assessment-reviews', label: 'Property Assessment Reviews', iconKey: 'ScanSearch', group: 'Verifications' },
      { slug: 'solar-projects', to: '/dashboard/admin/solar-projects', label: 'Solar Projects', iconKey: 'FolderKanban', group: 'Operations & Ecosystem' },
      { slug: 'installation-monitoring', to: '/dashboard/admin/installation-monitoring', label: 'Installation Monitoring', iconKey: 'Wrench', group: 'Operations & Ecosystem' },
      { slug: 'government-scheme-management', to: '/dashboard/admin/government-scheme-management', label: 'Government Scheme Management', iconKey: 'Landmark', group: 'Operations & Ecosystem' },
      { slug: 'ai-management', to: '/dashboard/admin/ai-management', label: 'AI Management', iconKey: 'Sparkles', group: 'Operations & Ecosystem' },
      { slug: 'community-management', to: '/dashboard/admin/community-management', label: 'Community Management', iconKey: 'Globe', group: 'Operations & Ecosystem' },
      { slug: 'booking-management', to: '/dashboard/admin/booking-management', label: 'Booking Management', iconKey: 'CalendarCheck', group: 'Operations & Ecosystem' },
      { slug: 'payment-management', to: '/dashboard/admin/payment-management', label: 'Payment Management', iconKey: 'CreditCard', group: 'Finance & Security' },
      { slug: 'refunds-and-disputes', to: '/dashboard/admin/refunds-and-disputes', label: 'Refunds and Disputes', iconKey: 'AlertTriangle', group: 'Finance & Security' },
      { slug: 'host-payouts', to: '/dashboard/admin/host-payouts', label: 'Host Payouts', iconKey: 'Banknote', group: 'Finance & Security' },
      { slug: 'reviews-and-reports', to: '/dashboard/admin/reviews-and-reports', label: 'Reviews and Reports', iconKey: 'FileText', group: 'Finance & Security' },
      { slug: 'notifications', to: '/dashboard/admin/notifications', label: 'Notifications', iconKey: 'Bell', group: 'Finance & Security', badgeKey: 'notifications' },
      { slug: 'analytics', to: '/dashboard/admin/analytics', label: 'Analytics', iconKey: 'BarChart3', group: 'Finance & Security' },
      { slug: 'security-and-audit-logs', to: '/dashboard/admin/security-and-audit-logs', label: 'Security and Audit Logs', iconKey: 'ShieldCheck', group: 'Finance & Security' },
      { slug: 'platform-settings', to: '/dashboard/admin/platform-settings', label: 'Platform Settings', iconKey: 'Settings', group: 'Finance & Security' },
    ],
    quickActions: [
      { label: 'Approve Vendor', to: '/dashboard/admin/vendor-verification', iconKey: 'Store', variant: 'primary' },
      { label: 'Verify Expert', to: '/dashboard/admin/expert-verification', iconKey: 'UserCheck', variant: 'outline' },
      { label: 'Verify Charger', to: '/dashboard/admin/ev-charger-verification', iconKey: 'PlugZap', variant: 'secondary' },
      { label: 'Review Transactions', to: '/dashboard/admin/payment-management', iconKey: 'CreditCard', variant: 'outline' },
    ],
  },

  rescue_agent: {
    role: 'rescue_agent',
    title: 'EV Rescue Technician',
    shortTitle: 'Rescue Tech',
    basePath: '/dashboard/rescue-agent',
    description: 'Manage roadside EV assistance requests, GPS tracking & earnings',
    groups: ['Dispatch Console'],
    navItems: [
      { slug: 'overview', to: '/dashboard/rescue-agent', label: 'Technician Console', iconKey: 'Siren', group: 'Dispatch Console' },
      { slug: 'sos', to: '/ev-rescue', label: 'Customer SOS Map', iconKey: 'Navigation', group: 'Dispatch Console' },
    ],
    quickActions: [
      { label: 'Technician Console', to: '/dashboard/rescue-agent', iconKey: 'Siren', variant: 'primary' },
      { label: 'Open EV Rescue SOS', to: '/ev-rescue', iconKey: 'Navigation', variant: 'outline' },
    ],
  },
};

export function resolveRoleFromPath(pathname: string): UserRole {
  if (pathname.startsWith('/dashboard/vendor')) return 'vendor';
  if (pathname.startsWith('/dashboard/expert')) return 'expert';
  if (pathname.startsWith('/dashboard/ev-host')) return 'ev_host';
  if (pathname.startsWith('/dashboard/ev-owner')) return 'ev_owner';
  if (pathname.startsWith('/dashboard/admin')) return 'admin';
  if (pathname.startsWith('/dashboard/rescue-agent')) return 'rescue_agent';
  return 'customer';
}

export function resolveDefaultDashboardPath(role: UserRole): string {
  return ROLE_WORKSPACE_CONFIGS[role]?.basePath ?? '/dashboard';
}
