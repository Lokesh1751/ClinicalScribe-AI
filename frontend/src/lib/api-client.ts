import axios from "axios";

export const apiClient = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:3001/api/v1",
  timeout: 30000,
  withCredentials: true,
  headers: {
    "X-Portal": "1",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      error.config?.url !== "/auth/me" &&
      error.config?.url !== "/auth/login"
    ) {
      window.dispatchEvent(new Event("portal:verify"));
    }

    return Promise.reject(error);
  },
);