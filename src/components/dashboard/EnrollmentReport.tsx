import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { getDashboardDepartments, getDashboardStudents } from "@/lib/dashboard-api";
import { getClasses } from "@/lib/classes-api";
import { getPrograms } from "@/lib/programs-api";
import type { Program, ProgramName } from "@/lib/types";
import { buildEnrollmentReport } from "@/lib/enrollment-report";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function EnrollmentReport({ year, yearLabel }: { year: string; yearLabel: string }) {
  const [program, setProgram] = useState<ProgramName>("Secondary");
  const programs = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const matchesProgram = (record: { programId: number | Program }) => {
    const name = typeof record.programId === "object" ? record.programId?.name : programs.data?.data.find((item) => item.id === record.programId)?.name;
    return name?.trim().toLowerCase() === program.toLowerCase();
  };
  const [selected, setSelected] = useState("");
  const [exporting, setExporting] = useState(false);
  const students = useQuery({
    queryKey: ["students", "enrollment-report", year],
    queryFn: () =>
      getDashboardStudents({
        isActive: true,
        status: "Active",
        ...(year !== "all" ? { academicYearId: Number(year) } : {}),
      }),
  });
  const departments = useQuery({
    queryKey: ["enrollment-departments"],
    queryFn: getDashboardDepartments,
  });
  const classes = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const loading = students.isPending || departments.isPending || classes.isPending || programs.isPending;
  const error = students.error || departments.error || classes.error || programs.error;
  const reports = buildEnrollmentReport(
    (students.data ?? []).filter(matchesProgram),
    departments.data ?? [],
    (classes.data ?? []).filter(matchesProgram),
    year,
  );
  const current = reports.find((r) => r.id === selected) ?? reports[0];
  const visible = current ? [current] : [];
  const totals = (rows: (typeof reports)[number]["rows"]) =>
    rows.reduce(
      (sum, row) => ({
        female: sum.female + row.female,
        male: sum.male + row.male,
        total: sum.total + row.total,
      }),
      { female: 0, male: 0, total: 0 },
    );
  const exportReport = async (print: boolean) => {
    setExporting(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const doc = new jsPDF();
      const logo = await fetch("/hti-logo.png").then((r) => {
        if (!r.ok) throw new Error("Could not load institute logo");
        return r.blob();
      });
      const logoData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(logo);
      });
      visible.forEach((report, index) => {
        if (index) doc.addPage();
        doc.addImage(logoData, "PNG", 14, 12, 23, 23);
        doc.setFontSize(16);
        doc.setTextColor(0, 85, 40);
        doc.text("Hargeisa Technical Institute", 42, 22);
        doc.setFontSize(11);
        doc.text(program + " Enrollment Report", 42, 30);
        doc.setFontSize(14);
        const title = doc.splitTextToSize(`${report.name} Department`, 180);
        doc.text(title, 14, 47);
        const y = 47 + title.length * 7;
        doc.setFontSize(10);
        doc.text(`${yearLabel} | Active enrollment`, 14, y);
        const total = totals(report.rows);
        autoTable(doc, {
          startY: y + 7,
          head: [["Form / Grade", "Female", "Male", "Total Students"]],
          body: report.rows.map((row) => [row.name, row.female, row.male, row.total]),
          foot: [["Grand Total", total.female, total.male, total.total]],
          theme: "grid",
          headStyles: { fillColor: [0, 100, 40] },
          footStyles: { fillColor: [0, 100, 40] },
          columnStyles: {
            1: { halign: "center", textColor: [190, 0, 90] },
            2: { halign: "center", textColor: [20, 60, 170] },
            3: { halign: "center" },
          },
        });
      });
      if (print) {
        doc.autoPrint();
        const url = doc.output("bloburl");
        window.open(url, "_blank", "noopener,noreferrer");
      } else doc.save("HTI-" + program.toLowerCase() + "-enrollment.pdf");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to export report");
    } finally {
      setExporting(false);
    }
  };
  return (
    <Card className="dashboard-enrollment">
      <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Enrollment by class</CardTitle>
          <CardDescription className="mt-1">
            {program} · {current?.name ?? "Department enrollment"} · {yearLabel}
          </CardDescription>
        </div>
        <div className="flex w-full flex-wrap gap-2">
          <Select value={program} onValueChange={(value) => { setProgram(value as ProgramName); setSelected(""); }}>
            <SelectTrigger aria-label="Enrollment program" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Secondary">Secondary</SelectItem>
              <SelectItem value="Vocational">Vocational</SelectItem>
            </SelectContent>
          </Select>
          <Select value={current?.id ?? ""} onValueChange={setSelected} disabled={loading || !!error || !reports.length}>
            <SelectTrigger aria-label="Enrollment report department" className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              
              {reports.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            disabled={loading || !!error || !visible.length || exporting}
            onClick={() => void exportReport(false)}
          >
            <Download className="mr-2 h-4 w-4" />
            PDF
          </Button>
          <Button
            variant="outline"
            disabled={loading || !!error || !visible.length || exporting}
            onClick={() => void exportReport(true)}
          >
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? (
          <p role="status">Loading enrollment report…</p>
        ) : error ? (
          <div role="alert">
            <p className="text-destructive">Could not load enrollment report: {error.message}</p>
            <Button
              variant="outline"
              className="mt-2"
              onClick={() => {
                void students.refetch();
                void departments.refetch();
                void classes.refetch();
                void programs.refetch();
              }}
            >
              Retry
            </Button>
          </div>
        ) : !visible.length ? (
          <p className="text-muted-foreground">No departments found for this selection.</p>
        ) : (
          visible.map((report) => {
            const total = totals(report.rows);
            return (
              <section
                key={report.id}
                className="overflow-hidden rounded-xl border"
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] border-collapse text-center text-sm tabular-nums">
                    <caption className="sr-only">
                      {report.name} active students by class and gender, {yearLabel}
                    </caption>
                    <thead className="bg-green-800 text-white">
                      <tr>
                        {["Form / Grade", "Female", "Male", "Total Students"].map((label) => (
                          <th scope="col" key={label} className="px-4 py-3 font-medium">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row) => (
                        <tr key={row.id} className="text-sm font-semibold">
                          <th
                            scope="row"
                            className="border-b border-slate-100 bg-sky-50 p-3 text-left text-blue-950"
                          >
                            {row.name}
                          </th>
                          <td className="border-b border-slate-100 p-3 text-pink-600">
                            {row.female}
                          </td>
                          <td className="border-b border-slate-100 p-3 text-blue-800">{row.male}</td>
                          <td className="border-b border-slate-100 bg-emerald-50/50 p-3 text-green-950">
                            {row.total}
                          </td>
                        </tr>
                      ))}
                      {!report.rows.length && (
                        <tr>
                          <td colSpan={4} className="p-5 text-muted-foreground">
                            No classes or active students in this academic year.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="text-sm font-semibold">
                      <tr>
                        <th scope="row" className="bg-green-900 p-3 text-left text-white">
                          Grand Total
                        </th>
                        <td className="bg-pink-50 p-3 text-pink-700">{total.female}</td>
                        <td className="bg-blue-50 p-3 text-blue-800">{total.male}</td>
                        <td className="bg-amber-100 p-3 text-green-950">{total.total}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
