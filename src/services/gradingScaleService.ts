import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse } from "@/lib/types";
import type { GradingScale, GradingScaleInput } from "@/types/exam-results";
export const getGradingScales = (filters: { programId?: number; isActive?: boolean } = {}) => {
  const query = new URLSearchParams();
  if (filters.programId) query.set("programId", String(filters.programId));
  if (filters.isActive !== undefined) query.set("isActive", String(filters.isActive));
  return apiRequest<ApiListResponse<GradingScale> | GradingScale[]>(
    `/grading-scales${query.size ? `?${query}` : ""}`,
  );
};
export const createGradingScale = (payload: GradingScaleInput) =>
  apiRequest<ApiItemResponse<GradingScale> & { message?: string }>("/grading-scales", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateGradingScale = (id: number, payload: GradingScaleInput) =>
  apiRequest<ApiItemResponse<GradingScale> & { message?: string }>(`/grading-scales/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deleteGradingScale = (id: number) =>
  apiRequest<{ message?: string }>(`/grading-scales/${id}`, { method: "DELETE" });
