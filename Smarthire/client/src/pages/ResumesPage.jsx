import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { resumeAPI } from "../api";
import Badge from "../components/common/Badge";
import { ScoreRing } from "../components/common/ScoreRing";
import Pagination from "../components/common/Pagination";
import { PageLoader } from "../components/common/Spinner";
import toast from "react-hot-toast";
import {
  Search,
  Trash2,
  Eye,
  RefreshCw,
  FileText,
  Download,
} from "lucide-react";

export default function ResumesPage() {
  const [resumes, setResumes] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    limit: 10,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await resumeAPI.getAll({ search, page, limit: 10 });
      setResumes(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load resumes");
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this resume?")) return;
    try {
      await resumeAPI.delete(id);
      toast.success("Resume deleted");
      fetch();
    } catch {
      toast.error("Delete failed");
    }
  };

  const handleDownload = async (resume) => {
    try {
      const res = await resumeAPI.download(resume._id);
      const blob = new Blob([res.data], {
        type: res.headers["content-type"] || "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = resume.fileName || "resume";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Download failed");
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Resumes</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {pagination.total} resumes
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/upload" className="btn-primary">
            <FileText className="w-4 h-4" /> Upload Resume
          </Link>
          <button onClick={fetch} className="btn-secondary">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="card p-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="input pl-9"
            placeholder="Search by name, email, filename…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    {[
                      "File",
                      "Candidate",
                      "Score",
                      "Category",
                      "Status",
                      "Size",
                      "Uploaded",
                      "Actions",
                    ].map((h) => (
                      <th key={h} className="table-head">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {resumes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-12 text-center text-gray-400 text-sm"
                      >
                        No resumes found
                      </td>
                    </tr>
                  ) : (
                    resumes.map((r) => (
                      <tr
                        key={r._id}
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <td className="table-cell">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            <span className="text-xs text-gray-600 max-w-[120px] truncate">
                              {r.fileName}
                            </span>
                          </div>
                        </td>
                        <td className="table-cell">
                          <div>
                            <p className="font-medium text-gray-800">
                              {r.fullName || r.candidate?.fullName || "—"}
                            </p>
                            <p className="text-xs text-gray-400">
                              {r.email || "—"}
                            </p>
                          </div>
                        </td>
                        <td className="table-cell">
                          <ScoreRing score={r.overallScore || 0} size="sm" />
                        </td>
                        <td className="table-cell">
                          <Badge value={r.category} />
                        </td>
                        <td className="table-cell">
                          <Badge value={r.status} />
                        </td>
                        <td className="table-cell text-gray-400 text-xs">
                          {formatSize(r.fileSize)}
                        </td>
                        <td className="table-cell text-gray-400 text-xs">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="table-cell">
                          <div className="flex gap-1">
                            {r.candidate && (
                              <Link
                                to={`/candidates/${r.candidate._id || r.candidate}`}
                                className="p-1.5 rounded hover:bg-blue-50 text-blue-600"
                                title="View Resume"
                              >
                                <Eye className="w-4 h-4" />
                              </Link>
                            )}
                            <button
                              onClick={() => handleDownload(r)}
                              className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                              title="Download Resume"
                              aria-label="Download Resume"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(r._id)}
                              className="p-1.5 rounded hover:bg-red-50 text-red-500"
                              title="Delete Resume"
                              aria-label="Delete Resume"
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
            <Pagination
              page={pagination.page}
              pages={pagination.pages}
              total={pagination.total}
              limit={pagination.limit}
              onPage={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
