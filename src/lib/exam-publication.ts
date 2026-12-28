/** Local class counts must never substitute for the backend readiness decision. */
export function canPublishExam(
  exam: { id: number; status: string; resultsPublished: boolean } | undefined,
  readiness: { examId: number; readyToPublish: boolean; errors: unknown[] } | undefined,
  unavailable: boolean,
) {
  return Boolean(
    !unavailable &&
    exam?.status === "Open" &&
    !exam.resultsPublished &&
    readiness?.examId === exam.id &&
    readiness.readyToPublish &&
    readiness.errors.length === 0,
  );
}

export function classPublished(
  exam?: { status: string; resultsPublished: boolean; publishedClassIds?: number[] },
  classId?: number,
) {
  return (
    !!exam &&
    ((exam.status === "Published" && exam.resultsPublished) ||
      (exam.status === "Open" && !!classId && !!exam.publishedClassIds?.includes(classId)))
  );
}
export function classReady(
  examId: number,
  classId: number,
  check?: { examId: number; status: string; errors: { classId?: number }[] },
) {
  return (
    check?.examId === examId &&
    check.status === "Open" &&
    !check.errors.some((e) => !e.classId || e.classId === classId)
  );
}
