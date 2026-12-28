import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse, Term, TermInput } from "@/lib/types";

export const getTerms = () => apiRequest<ApiListResponse<Term>>("/terms");
export const getTerm = (id: number) => apiRequest<ApiItemResponse<Term>>(`/terms/${id}`);
export const createTerm = (input: TermInput) => apiRequest<ApiItemResponse<Term> & { message: string }>("/terms", { method: "POST", body: JSON.stringify(input) });
export const updateTerm = ({ id, data }: { id: number; data: Partial<TermInput> }) => apiRequest<ApiItemResponse<Term> & { message: string }>(`/terms/${id}`, { method: "PUT", body: JSON.stringify(data) });
export const deleteTerm = (id: number) => apiRequest<{ message: string }>(`/terms/${id}`, { method: "DELETE" });
