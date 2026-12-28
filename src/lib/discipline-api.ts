import { apiRequest } from "@/lib/api";
import type {
  ApiItemResponse,
  ApiListResponse,
  DisciplineInput,
  DisciplineRecord,
} from "@/lib/types";

export const disciplineKeys = { all: ["discipline"] as const };

export const getDisciplineRecords = () =>
  apiRequest<ApiListResponse<DisciplineRecord> | DisciplineRecord[]>("/discipline");
export const getStudentDiscipline = (studentId: number) =>
  apiRequest<ApiListResponse<DisciplineRecord> | DisciplineRecord[]>(
    `/discipline/student/${studentId}`,
  );
export const createDisciplineRecord = (input: DisciplineInput) =>
  apiRequest<ApiItemResponse<DisciplineRecord> & { message?: string }>("/discipline", {
    method: "POST",
    body: JSON.stringify(input),
  });
export const updateDisciplineRecord = ({
  id,
  input,
}: {
  id: number;
  input: Partial<DisciplineInput> & { status?: "Open" | "Resolved" };
}) =>
  apiRequest<ApiItemResponse<DisciplineRecord> & { message?: string }>(`/discipline/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const deleteDisciplineRecord = (id: number) =>
  apiRequest<{ message?: string }>(`/discipline/${id}`, { method: "DELETE" });
