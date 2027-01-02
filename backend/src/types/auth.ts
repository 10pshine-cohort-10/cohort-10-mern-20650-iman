export interface JwtPayload {
  id: string;
  // Unique per sign-in; absent in tokens issued before it was added
  sid?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
}
