import { apiRequest } from "@/lib/api";
import type { ClassInput, SchoolClass } from "@/lib/types";

export const getClasses = () => apiRequest<SchoolClass[]>("/classes");
export const getClass = (id: number) => apiRequest<SchoolClass>(`/classes/${id}`);
export const createClass = (data: ClassInput) => apiRequest<SchoolClass>("/classes", { method: "POST", body: JSON.stringify(data) });
export const updateClass = ({ id, data }: { id: number; data: Partial<ClassInput> }) => apiRequest<SchoolClass>(`/classes/${id}`, { method: "PUT", body: JSON.stringify(data) });
export const deleteClass = (id: number) => apiRequest<{ message: string }>(`/classes/${id}`, { method: "DELETE" });
