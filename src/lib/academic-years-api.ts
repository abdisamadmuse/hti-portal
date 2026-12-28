import { apiRequest } from "@/lib/api";
import type {
  AcademicYear,
  AcademicYearInput,
  ApiItemResponse,
  ApiListResponse,
} from "@/lib/types";

export function getAcademicYears() {
  return apiRequest<ApiListResponse<AcademicYear>>("/academic-years");
}

export function getAcademicYear(id: number) {
  return apiRequest<ApiItemResponse<AcademicYear>>(`/academic-years/${id}`);
}

export function createAcademicYear(input: AcademicYearInput) {
  return apiRequest<ApiItemResponse<AcademicYear> & { message: string }>(
    "/academic-years",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function updateAcademicYear({
  id,
  data,
}: {
  id: number;
  data: Partial<AcademicYearInput>;
}) {
  return apiRequest<ApiItemResponse<AcademicYear> & { message: string }>(
    `/academic-years/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
  );
}

export function activateAcademicYear(id: number) {
  return apiRequest<ApiItemResponse<AcademicYear> & { message: string }>(
    `/academic-years/${id}/activate`,
    { method: "PATCH" },
  );
}

export function deleteAcademicYear(id: number) {
  return apiRequest<{ message: string }>(`/academic-years/${id}`, {
    method: "DELETE",
  });
}
