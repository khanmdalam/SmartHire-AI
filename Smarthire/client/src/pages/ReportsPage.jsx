import { useState, useEffect } from "react";
import {
  reportAPI,
  analyticsAPI,
  candidateAPI,
  interviewAPI,
  jobsAPI,
} from "../api";
import Badge from "../components/common/Badge";
import { PageLoader } from "../components/common/Spinner";
import Modal from "../components/common/Modal";
import toast from "react-hot-toast";
import {
  Plus,
  Trash2,
  Eye,
  Loader2,
  ClipboardList,
  Download,
  FileSpreadsheet,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const REPORT_TYPES = ["candidate", "screening", "batch", "analytics"];

const formatDate = (date = new Date()) => date.toISOString().slice(0, 10);

const normalizeText = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
};

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [form, setForm] = useState({ title: "", type: "candidate" });

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await reportAPI.getAll();
      setReports(res.data.data);
    } catch {
      toast.error("Failed to load reports");
    } finally {
      setLoading(false);
    }
  };

  const fetchExportData = async () => {
    const [dashboardRes, candidatesRes, interviewsRes, jobsRes] =
      await Promise.all([
        analyticsAPI.getDashboard(),
        candidateAPI.getAll({ page: 1, limit: 1000 }),
        interviewAPI.getAll(),
        jobsAPI.getAll({ page: 1, limit: 1000 }),
      ]);

    const dashboard = dashboardRes?.data?.data || {};
    const overview = dashboard.overview || {};
    const statusDistribution = dashboard.statusDistribution || {};

    const candidates = (candidatesRes?.data?.data || []).map((candidate) => ({
      name: normalizeText(candidate.fullName),
      email: normalizeText(candidate.email),
      status: normalizeText(candidate.status),
      stage: normalizeText(candidate.recruitmentStage),
      score: Number(
        candidate.overallScore || candidate.latestResume?.overallScore || 0,
      ),
      category: normalizeText(candidate.category),
      appliedFor: normalizeText(
        candidate.appliedFor || candidate.jobProfile?.title,
      ),
    }));

    const interviews = (interviewsRes?.data?.data || []).map((interview) => ({
      candidate: normalizeText(interview.candidateId?.fullName || ""),
      job: normalizeText(interview.jobId?.title || ""),
      round: normalizeText(interview.round),
      status: normalizeText(interview.status),
      date: interview.date
        ? new Date(interview.date).toLocaleDateString()
        : "—",
      interviewer: normalizeText(interview.interviewer),
    }));

    const jobs = (jobsRes?.data?.data || []).map((job) => ({
      title: normalizeText(job.title),
      department: normalizeText(job.department),
      location: normalizeText(job.location),
      employmentType: normalizeText(job.employmentType),
      status: normalizeText(job.status),
      applicantsCount: Number(job.applicantsCount || 0),
      createdAt: job.createdAt
        ? new Date(job.createdAt).toLocaleDateString()
        : "—",
    }));

    const candidateSummary = {
      total: candidates.length,
      new: Number(statusDistribution.new || 0),
      in_review: Number(statusDistribution.in_review || 0),
      shortlisted: Number(statusDistribution.shortlisted || 0),
      interviewed: Number(statusDistribution.interviewed || 0),
      hired: Number(statusDistribution.hired || 0),
      rejected: Number(statusDistribution.rejected || 0),
    };

    const interviewSummary = {
      total: interviews.length,
      scheduled: interviews.filter((item) => item.status === "scheduled")
        .length,
      completed: interviews.filter((item) => item.status === "completed")
        .length,
      pending: interviews.filter((item) => item.status === "pending").length,
      cancelled: interviews.filter((item) => item.status === "cancelled")
        .length,
      no_show: interviews.filter((item) => item.status === "no_show").length,
    };

    const jobSummary = {
      total: jobs.length,
      open: jobs.filter((item) => item.status === "open").length,
      closed: jobs.filter((item) => item.status === "closed").length,
      draft: jobs.filter((item) => item.status === "draft").length,
      on_hold: jobs.filter((item) => item.status === "on_hold").length,
    };

    return {
      overview: {
        totalCandidates: Number(
          overview.totalCandidates || candidates.length || 0,
        ),
        totalResumes: Number(overview.totalResumes || 0),
        avgScore: Number(overview.avgScore || 0),
        shortlisted: Number(
          overview.shortlisted || candidateSummary.shortlisted || 0,
        ),
        hired: Number(overview.hired || candidateSummary.hired || 0),
        rejected: Number(overview.rejected || candidateSummary.rejected || 0),
        inReview: Number(overview.inReview || candidateSummary.in_review || 0),
      },
      candidates,
      interviews,
      jobs,
      candidateSummary,
      interviewSummary,
      jobSummary,
    };
  };

  const exportPdf = async () => {
    if (exporting) return;
    setExporting("pdf");

    try {
      const exportData = await fetchExportData();
      const pdf = new jsPDF();
      const today = formatDate();
      let y = 20;

      pdf.setFillColor(37, 99, 235);
      pdf.rect(0, 0, 210, 20, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(18);
      pdf.text("SmartHire AI Recruitment Report", 14, 13);

      pdf.setTextColor(17, 24, 39);
      pdf.setFontSize(10);
      pdf.text(`Generated on ${today}`, 14, 30);

      const overviewRows = [
        ["Total Candidates", exportData.overview.totalCandidates],
        ["Total Resumes", exportData.overview.totalResumes],
        ["Average Score", `${exportData.overview.avgScore}%`],
        ["Shortlisted", exportData.overview.shortlisted],
        ["Hired", exportData.overview.hired],
        ["Rejected", exportData.overview.rejected],
        ["In Review", exportData.overview.inReview],
      ];

      autoTable(pdf, {
        startY: 36,
        head: [["Metric", "Value"]],
        body: overviewRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      });

      y = pdf.lastAutoTable.finalY + 10;
      pdf.setFontSize(12);
      pdf.setTextColor(17, 24, 39);
      pdf.text("Candidate Summary", 14, y);

      const candidateRows = Object.entries(exportData.candidateSummary).map(
        ([key, value]) => [
          key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()),
          value,
        ],
      );

      autoTable(pdf, {
        startY: y + 4,
        head: [["Category", "Count"]],
        body: candidateRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255] },
      });

      y = pdf.lastAutoTable.finalY + 10;
      pdf.text("Interview Summary", 14, y);
      const interviewRows = Object.entries(exportData.interviewSummary).map(
        ([key, value]) => [
          key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()),
          value,
        ],
      );

      autoTable(pdf, {
        startY: y + 4,
        head: [["Category", "Count"]],
        body: interviewRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255] },
      });

      y = pdf.lastAutoTable.finalY + 10;
      pdf.text("Job Summary", 14, y);
      const jobRows = Object.entries(exportData.jobSummary).map(
        ([key, value]) => [
          key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()),
          value,
        ],
      );

      autoTable(pdf, {
        startY: y + 4,
        head: [["Category", "Count"]],
        body: jobRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255] },
      });

      pdf.save(`SmartHire-Recruitment-Report-${today}.pdf`);
      toast.success("PDF export downloaded");
    } catch (error) {
      console.error("PDF export failed:", error);
      toast.error("PDF export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const exportExcel = async () => {
    if (exporting) return;
    setExporting("excel");

    try {
      const exportData = await fetchExportData();
      const today = formatDate();
      const workbook = XLSX.utils.book_new();

      const overviewSheet = XLSX.utils.json_to_sheet([
        { Metric: "Report Title", Value: "SmartHire AI Recruitment Report" },
        { Metric: "Generated On", Value: today },
        {
          Metric: "Total Candidates",
          Value: exportData.overview.totalCandidates,
        },
        { Metric: "Total Resumes", Value: exportData.overview.totalResumes },
        { Metric: "Average Score", Value: `${exportData.overview.avgScore}%` },
        { Metric: "Shortlisted", Value: exportData.overview.shortlisted },
        { Metric: "Hired", Value: exportData.overview.hired },
        { Metric: "Rejected", Value: exportData.overview.rejected },
        { Metric: "In Review", Value: exportData.overview.inReview },
      ]);

      const candidatesSheet = XLSX.utils.json_to_sheet(
        exportData.candidates.map((candidate) => ({
          Name: candidate.name,
          Email: candidate.email,
          Status: candidate.status,
          Stage: candidate.stage,
          Score: candidate.score,
          Category: candidate.category,
          AppliedFor: candidate.appliedFor,
        })),
      );

      const interviewsSheet = XLSX.utils.json_to_sheet(
        exportData.interviews.map((interview) => ({
          Candidate: interview.candidate,
          Job: interview.job,
          Round: interview.round,
          Status: interview.status,
          Date: interview.date,
          Interviewer: interview.interviewer,
        })),
      );

      const jobsSheet = XLSX.utils.json_to_sheet(
        exportData.jobs.map((job) => ({
          Title: job.title,
          Department: job.department,
          Location: job.location,
          EmploymentType: job.employmentType,
          Status: job.status,
          ApplicantsCount: job.applicantsCount,
          CreatedAt: job.createdAt,
        })),
      );

      XLSX.utils.book_append_sheet(workbook, overviewSheet, "Overview");
      XLSX.utils.book_append_sheet(workbook, candidatesSheet, "Candidates");
      XLSX.utils.book_append_sheet(workbook, interviewsSheet, "Interviews");
      XLSX.utils.book_append_sheet(workbook, jobsSheet, "Jobs");

      XLSX.writeFile(workbook, `SmartHire-Recruitment-Report-${today}.xlsx`);
      toast.success("Excel export downloaded");
    } catch (error) {
      console.error("Excel export failed:", error);
      toast.error("Excel export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleGenerate = async () => {
    if (!form.title) {
      toast.error("Report title is required");
      return;
    }
    setGenerating(true);
    try {
      await reportAPI.generate({ title: form.title, type: form.type });
      toast.success("Report generated");
      setGenOpen(false);
      setForm({ title: "", type: "candidate" });
      fetchReports();
    } catch (err) {
      toast.error(err.response?.data?.message || "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleView = async (id) => {
    try {
      const res = await reportAPI.getOne(id);
      setCurrent(res.data.data);
      setViewOpen(true);
    } catch {
      toast.error("Failed to load report");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this report?")) return;
    try {
      await reportAPI.delete(id);
      toast.success("Report deleted");
      fetchReports();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {reports.length} reports
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportPdf}
            className="btn-secondary"
            disabled={Boolean(exporting)}
          >
            {exporting === "pdf" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Preparing PDF...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" /> Download PDF
              </>
            )}
          </button>
          <button
            onClick={exportExcel}
            className="btn-secondary"
            disabled={Boolean(exporting)}
          >
            {exporting === "excel" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Preparing Excel...
              </>
            ) : (
              <>
                <FileSpreadsheet className="w-4 h-4" /> Download Excel
              </>
            )}
          </button>
          <button onClick={() => setGenOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Generate Report
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {[
                    "Title",
                    "Type",
                    "Status",
                    "Records",
                    "Created By",
                    "Date",
                    "Actions",
                  ].map((h) => (
                    <th key={h} className="table-head">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <ClipboardList className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                      <p className="text-gray-400 text-sm">
                        No reports yet. Generate your first report.
                      </p>
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr
                      key={r._id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="table-cell font-medium text-gray-900">
                        {r.title}
                      </td>
                      <td className="table-cell">
                        <span className="badge bg-indigo-100 text-indigo-700 capitalize">
                          {r.type}
                        </span>
                      </td>
                      <td className="table-cell">
                        <span
                          className={`badge ${r.status === "ready" ? "bg-green-100 text-green-800" : r.status === "error" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="table-cell text-gray-500">
                        {Array.isArray(r.data) ? r.data.length : "—"}
                      </td>
                      <td className="table-cell text-gray-500">
                        {r.createdBy?.name || "—"}
                      </td>
                      <td className="table-cell text-xs text-gray-400">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="table-cell">
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleView(r._id)}
                            className="p-1.5 rounded hover:bg-blue-50 text-blue-600"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(r._id)}
                            className="p-1.5 rounded hover:bg-red-50 text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Modal */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Report"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Report Title</label>
            <input
              className="input"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              placeholder="e.g. Weekly Candidate Summary"
            />
          </div>
          <div>
            <label className="label">Report Type</label>
            <select
              className="input"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            >
              {REPORT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setGenOpen(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating…
                </>
              ) : (
                "Generate"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      <Modal
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        title={current?.title}
        size="xl"
      >
        {current && (
          <div className="space-y-5">
            {/* Summary */}
            {current.summary && Object.keys(current.summary).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(current.summary).map(([k, v]) => (
                  <div
                    key={k}
                    className="bg-gray-50 rounded-lg p-3 text-center"
                  >
                    <p className="text-lg font-bold text-gray-900">{v}</p>
                    <p className="text-xs text-gray-500 capitalize">
                      {k.replace(/([A-Z])/g, " $1").trim()}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {/* Data table */}
            {Array.isArray(current.data) && current.data.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {Object.keys(current.data[0])
                        .filter((k) => k !== "_id" && k !== "__v")
                        .map((k) => (
                          <th key={k} className="table-head capitalize">
                            {k.replace(/([A-Z])/g, " $1").trim()}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {current.data.slice(0, 50).map((row, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        {Object.entries(row)
                          .filter(([k]) => k !== "_id" && k !== "__v")
                          .map(([k, v]) => (
                            <td key={k} className="table-cell">
                              {v instanceof Date ||
                              (typeof v === "string" && /^\d{4}-\d{2}/.test(v))
                                ? new Date(v).toLocaleDateString()
                                : typeof v === "number"
                                  ? v
                                  : String(v || "—")}
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {current.data.length > 50 && (
                  <p className="text-xs text-gray-400 mt-2 text-center">
                    Showing first 50 of {current.data.length} records
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
