import { apiRequest } from "@/lib/api";
import type { ApiListResponse } from "@/lib/types";
import type {
  PromotionDecision,
  PromotionHistoryFilters,
  PromotionPreview,
  PromotionProcessPayload,
  PromotionProcessResponse,
  PromotionRule,
  PromotionRuleInput,
  StudentPromotion,
} from "@/types/exam-results";
function query(values: object) {
  const result = new URLSearchParams();
  Object.entries(values as Record<string, unknown>).forEach(([key, value]) => {
    if (value !== undefined && value !== "") result.set(key, String(value));
  });
  return result.size ? `?${result}` : "";
}
export const getPromotionRules = (filters: Record<string, unknown> = {}) =>
  apiRequest<ApiListResponse<PromotionRule> | PromotionRule[]>(`/promotion-rules${query(filters)}`);
export const createPromotionRule = (payload: PromotionRuleInput) =>
  apiRequest<{ message?: string; data: PromotionRule }>("/promotion-rules", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updatePromotionRule = (id: number, payload: PromotionRuleInput) =>
  apiRequest<{ message?: string; data: PromotionRule }>(`/promotion-rules/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deletePromotionRule = (id: number) =>
  apiRequest<{ message?: string }>(`/promotion-rules/${id}`, { method: "DELETE" });
export const previewPromotions = (payload: { examId: number; ruleId: number }) =>
  apiRequest<PromotionPreview>("/promotions/preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const processPromotions = (payload: PromotionProcessPayload) =>
  apiRequest<PromotionProcessResponse>("/promotions/process", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const getPromotionHistory = (filters: PromotionHistoryFilters = {}) =>
  apiRequest<ApiListResponse<StudentPromotion> | StudentPromotion[]>(
    `/promotions${query(filters)}`,
  );
export const correctPromotion = (
  id: number,
  payload: { decision: PromotionDecision; reason: string },
) =>
  apiRequest<{ message?: string; data: StudentPromotion }>(`/promotions/${id}/correct`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
