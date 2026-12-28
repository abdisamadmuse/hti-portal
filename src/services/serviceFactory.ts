import { apiRequest } from "@/lib/api";

export function createResourceService(basePath: string) {
  return {
    basePath,
    request<T>(options: RequestInit = {}) {
      return apiRequest<T>(basePath, options);
    },
  };
}
