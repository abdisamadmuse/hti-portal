import { createContext, useContext } from "react";

export const StudentYearContext = createContext<{
  yearFilter: string;
  setYearFilter: (value: string) => void;
}>({ yearFilter: "all", setYearFilter: () => {} });

export const useStudentYear = () => useContext(StudentYearContext);
