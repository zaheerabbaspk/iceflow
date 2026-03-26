/**
 * User Model Interface
 * Matches the users table columns and JWT payload shape
 */
export interface User {
  id: number;
  username: string;
  password?: string;
  full_name: string;
  mobile?: string;
  email?: string;
  role: 'owner' | 'staff' | 'customer';
  permissions?: string[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  status: string;
  token: string;
  user: User;
}

export interface ApiResponse {
  status: string;
  message?: string;
  errorType?: string;
}
