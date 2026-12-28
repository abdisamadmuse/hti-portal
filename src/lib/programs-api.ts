import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse, Program, ProgramInput } from "@/lib/types";

export const getPrograms = () => apiRequest<ApiListResponse<Program>>("/programs");
export const getProgram = (id: number) => apiRequest<ApiItemResponse<Program>>(`/programs/${id}`);
export const createProgram = (data: ProgramInput) => apiRequest<ApiItemResponse<Program> & { message: string }>("/programs", { method: "POST", body: JSON.stringify(data) });
export const updateProgram = ({ id, data }: { id: number; data: Partial<ProgramInput> }) => apiRequest<ApiItemResponse<Program> & { message: string }>(`/programs/${id}`, { method: "PUT", body: JSON.stringify(data) });
export const deleteProgram = (id: number) => apiRequest<{ message: string }>(`/programs/${id}`, { method: "DELETE" });
