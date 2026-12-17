export type User = {
  user_id: string;
  name: string;
  email: string;
  created_at?: string;
};

export type AuthResponse = {
  user: User;
  access_token: string;
};
