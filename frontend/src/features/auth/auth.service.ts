import { apiClient } from "@/src/lib/api-client";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  user: User;
}

export const authService = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>(
      "/auth/login",
      payload,
    );

    return data;
  },

  getCurrentUser: async (): Promise<User> => {
    const { data } = await apiClient.get<AuthResponse>("/auth/me");

    return data.user;
  },

  logout: async (): Promise<void> => {
    await apiClient.post("/auth/logout");
  },
};