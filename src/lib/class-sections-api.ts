import { apiRequest } from "@/lib/api";
import type {
  ApiItemResponse,
  ApiListResponse,
  ClassSection,
  ClassSectionInput,
} from "@/lib/types";

export const sectionKeys = {
  all: ["class-sections"] as const,
  byClass: (classId: number, activeOnly = false) =>
    ["class-sections", classId, activeOnly] as const,
};

export const getClassSections = async (classId: number, activeOnly = false) => {
  const query = new URLSearchParams({ classId: String(classId) });
  if (activeOnly) query.set("isActive", "true");
  const response = await apiRequest<ApiListResponse<ClassSection> | ClassSection[]>(
    `/class-sections?${query}`,
  );
  return Array.isArray(response) ? response : response.data;
};
export const getClassSection = (id: number) =>
  apiRequest<ApiItemResponse<ClassSection> | ClassSection>(`/class-sections/${id}`);
export const createClassSection = (data: ClassSectionInput) =>
  apiRequest<ApiItemResponse<ClassSection> & { message?: string }>("/class-sections", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateClassSection = ({
  id,
  data,
}: {
  id: number;
  data: Partial<ClassSectionInput>;
}) =>
  apiRequest<ApiItemResponse<ClassSection> & { message?: string }>(`/class-sections/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteClassSection = (id: number) =>
  apiRequest<{ message?: string }>(`/class-sections/${id}`, { method: "DELETE" });
