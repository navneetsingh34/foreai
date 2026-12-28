export type UserRole = 'ADMIN' | 'EMPLOYEE';

/** Listing permissions (spec "user_role"): editors create/edit, reviewers and the admin can also publish. */
export type StaffRole = 'admin' | 'editor' | 'reviewer';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  /** ADMIN = the .env account (staff management); EMPLOYEE = everyone else. */
  role: UserRole;
  staffRole: StaffRole;
}

/** The authenticated user attached to `request.user` by the JWT strategy. */
export type RequestUser = AdminUser;
