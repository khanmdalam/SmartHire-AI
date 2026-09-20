import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { candidateAPI, jobsAPI } from "../api";
import Badge from "../components/common/Badge";
import { ScoreRing } from "../components/common/ScoreRing";
import Pagination from "../components/common/Pagination";
import { PageLoader } from "../components/common/Spinner";
import Modal from "../components/common/Modal";
import toast from "react-hot-toast";
import {
  Search,
  Trash2,
  Eye,
  CheckSquare,
  RefreshCw,
  Users,
  Briefcase,
  ArrowLeft,
  Sparkles,
  Star,
  X,
} from "lucide-react";

const STATUSES = [
  "",
  "new",
  "in_review",
  "shortlisted",
  "interviewed",
  "hired",
  "rejected",
];
const CATEGORIES = [
  "",
  "highly_recommended",
  "recommended",
  "maybe",
  "not_recommended",
];

export default function CandidatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    limit: 10,
  });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("shortlisted");
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareJobId, setCompareJobId] = useState("");
  const [compareLoading, setCompareLoading] = useState(false);
  const [comparison, setComparison] = useState(null);

  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const category = searchParams.get("category") || "";
  const page = parseInt(searchParams.get("page")) || 1;
  const sortBy = searchParams.get("sortBy") || "createdAt";

  const selectedCandidates = candidates.filter((candidate) =>
    selected.includes(candidate._id),
  );
  const compareDisabled = selected.length < 2 || selected.length > 4;

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await candidateAPI.getAll({
        search,
        status,
        category,
        page,
        limit: 10,
        sortBy,
        order: sortBy === "overallScore" ? "desc" : "desc",
      });
      setCandidates(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load candidates");
    } finally {
      setLoading(false);
    }
  }, [search, status, category, page, sortBy]);

  const fetchJobs = useCallback(async () => {
    try {
      const res = await jobsAPI.getAll({ page: 1, limit: 200 });
      setJobs(res.data.data || []);
      if (!compareJobId && (res.data.data || []).length) {
        setCompareJobId(res.data.data[0]._id);
      }
    } catch {
      toast.error("Failed to load jobs");
    }
  }, [compareJobId]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const setParam = (key, val) => {
    const p = new URLSearchParams(searchParams);
    if (val) p.set(key, val);
    else p.delete(key);
    p.delete("page");
    setSearchParams(p);
  };

  const toggleSelect = (id) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );

  const toggleAll = () =>
    setSelected((s) =>
      s.length === candidates.length ? [] : candidates.map((c) => c._id),
    );

  const handleBulkUpdate = async () => {
    try {
      await candidateAPI.bulkStatus({ ids: selected, status: bulkStatus });
      toast.success(`${selected.length} candidates updated`);
      setSelected([]);
      setBulkModal(false);
      fetchCandidates();
    } catch {
      toast.error("Bulk update failed");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this candidate?")) return;
    try {
      await candidateAPI.delete(id);
      toast.success("Candidate deleted");
      fetchCandidates();
    } catch {
      toast.error("Delete failed");
    }
  };

  const openComparisonModal = () => {
    if (selected.length < 2 || selected.length > 4) {
      toast.error("Please select between 2 and 4 candidates to compare.");
      return;
    }

    setCompareOpen(true);
    setComparison(null);
  };

  const handleRemoveFromCompare = (id) => {
    setSelected((prev) => prev.filter((candidateId) => candidateId !== id));
  };

  const handleShortlistCandidate = async (candidateId, name) => {
    try {
      await candidateAPI.update(candidateId, { status: "shortlisted" });
      toast.success(`${name} shortlisted`);
      fetchCandidates();
      if (comparison) {
        setComparison((prev) => ({
          ...prev,
          candidates: prev.candidates.map((candidate) =>
            candidate.id === candidateId
              ? { ...candidate, currentStatus: "shortlisted" }
              : candidate,
          ),
        }));
      }
    } catch {
      toast.error("Shortlist failed");
    }
  };

  const handleCompare = async () => {
    if (!compareJobId) {
      toast.error("Please select a job for comparison.");
      return;
    }

    if (selected.length < 2 || selected.length > 4) {
      toast.error("Please select between 2 and 4 candidates before comparing.");
      return;
    }

    setCompareLoading(true);
    try {
      const res = await candidateAPI.compare({
        candidateIds: selected,
        jobId: compareJobId,
      });
      setComparison(res.data.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Candidate comparison failed",
      );
    } finally {
      setCompareLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Candidates</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {pagination.total} total candidates
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selected.length > 0 && (
            <button
              onClick={() => setBulkModal(true)}
              className="btn-secondary"
            >
              <CheckSquare className="w-4 h-4" /> Bulk Update ({selected.length}
              )
            </button>
          )}
          <button
            onClick={openComparisonModal}
            className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={compareDisabled}
          >
            <Users className="w-4 h-4" /> Compare Candidates
          </button>
          <button onClick={fetchCandidates} className="btn-secondary">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="input pl-9"
            placeholder="Search name, email…"
            defaultValue={search}
            onChange={(e) => setParam("search", e.target.value)}
          />
        </div>
        <select
          className="input w-auto"
          value={status}
          onChange={(e) => setParam("status", e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s
                ? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                : "All Status"}
            </option>
          ))}
        </select>
        <select
          className="input w-auto"
          value={category}
          onChange={(e) => setParam("category", e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c
                ? c.replace(/_/g, " ").replace(/\b\w/g, (x) => x.toUpperCase())
                : "All Categories"}
            </option>
          ))}
        </select>
        <select
          className="input w-auto"
          value={sortBy}
          onChange={(e) => setParam("sortBy", e.target.value)}
        >
          <option value="createdAt">Newest</option>
          <option value="overallScore">Highest Score</option>
          <option value="fullName">Name A-Z</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-head w-10">
                      <input
                        type="checkbox"
                        checked={
                          selected.length === candidates.length &&
                          candidates.length > 0
                        }
                        onChange={toggleAll}
                        className="rounded"
                      />
                    </th>
                    {[
                      "Candidate",
                      "Score",
                      "Category",
                      "Status",
                      "Applied For",
                      "Actions",
                    ].map((h) => (
                      <th key={h} className="table-head">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {candidates.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-gray-400 text-sm"
                      >
                        No candidates found
                      </td>
                    </tr>
                  ) : (
                    candidates.map((c) => (
                      <tr
                        key={c._id}
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <td className="table-cell">
                          <input
                            type="checkbox"
                            checked={selected.includes(c._id)}
                            onChange={() => toggleSelect(c._id)}
                            className="rounded"
                          />
                        </td>
                        <td className="table-cell">
                          <div>
                            <p className="font-medium text-gray-900">
                              {c.fullName}
                            </p>
                            <p className="text-xs text-gray-400">{c.email}</p>
                            {c.currentTitle && (
                              <p className="text-xs text-gray-400">
                                {c.currentTitle}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="table-cell">
                          <ScoreRing score={c.overallScore} size="sm" />
                        </td>
                        <td className="table-cell">
                          <Badge value={c.category} />
                        </td>
                        <td className="table-cell">
                          <Badge value={c.status} />
                        </td>
                        <td className="table-cell text-gray-500 text-xs">
                          {c.appliedFor || "—"}
                        </td>
                        <td className="table-cell">
                          <div className="flex gap-2">
                            <Link
                              to={`/candidates/${c._id}`}
                              className="p-1.5 rounded hover:bg-blue-50 text-blue-600"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => handleDelete(c._id)}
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
            <Pagination
              page={pagination.page}
              pages={pagination.pages}
              total={pagination.total}
              limit={pagination.limit}
              onPage={(p) => setParam("page", p)}
            />
          </>
        )}
      </div>

      <Modal
        open={bulkModal}
        onClose={() => setBulkModal(false)}
        title={`Update ${selected.length} candidates`}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">New Status</label>
            <select
              className="input"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
            >
              {STATUSES.filter(Boolean).map((s) => (
                <option key={s} value={s}>
                  {s
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button
              className="btn-secondary"
              onClick={() => setBulkModal(false)}
            >
              Cancel
            </button>
            <button className="btn-primary" onClick={handleBulkUpdate}>
              Update
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Candidate Comparison"
        size="xl"
      >
        {!comparison ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm text-gray-500">Selected candidates</p>
                <p className="text-lg font-semibold text-gray-900">
                  {selected.length} candidates selected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="btn-secondary"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Candidates
              </button>
            </div>

            <div>
              <label className="label">Job</label>
              <select
                className="input"
                value={compareJobId}
                onChange={(e) => setCompareJobId(e.target.value)}
              >
                <option value="">Select a job</option>
                {jobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {selectedCandidates.length > 0 ? (
                selectedCandidates.map((candidate) => (
                  <div
                    key={candidate._id}
                    className="border border-gray-200 rounded-xl p-4 bg-gray-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-gray-900">
                          {candidate.fullName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {candidate.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromCompare(candidate._id)}
                        className="text-red-500 hover:text-red-600"
                        title="Remove candidate"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                      <span>{candidate.currentTitle || "—"}</span>
                      <span>{candidate.overallScore || 0}%</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="md:col-span-2 text-sm text-gray-500">
                  No candidates selected.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCompare}
                className="btn-primary"
                disabled={
                  !compareJobId ||
                  selected.length < 2 ||
                  selected.length > 4 ||
                  compareLoading
                }
              >
                {compareLoading ? "Comparing…" : "AI Compare Candidates"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm text-gray-500">Candidate Comparison</p>
                <h3 className="text-xl font-bold text-gray-900">
                  Job: {comparison.job.title}
                </h3>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setComparison(null)}
                  className="btn-secondary"
                >
                  <Sparkles className="w-4 h-4" /> Compare Again
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  className="btn-secondary"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to Candidates
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-200 rounded-xl overflow-hidden">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="table-head text-left">Criteria</th>
                    {comparison.candidates.map((candidate) => (
                      <th
                        key={candidate.id}
                        className="table-head text-left min-w-[150px]"
                      >
                        {candidate.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {[
                    [
                      "AI Match Score",
                      (candidate) => `${candidate.aiMatchScore}%`,
                    ],
                    [
                      "AI Screening Score",
                      (candidate) => `${candidate.aiScreeningScore || 0}%`,
                    ],
                    [
                      "Experience",
                      (candidate) => `${candidate.experience || 0} yrs`,
                    ],
                    ["Education", (candidate) => candidate.education || "—"],
                    [
                      "Interview Score",
                      (candidate) =>
                        candidate.interviewScore
                          ? `${candidate.interviewScore.toFixed(1)}/5`
                          : "—",
                    ],
                    [
                      "Recommendation",
                      (candidate) => candidate.recommendation || "—",
                    ],
                  ].map(([label, getter]) => (
                    <tr key={label}>
                      <td className="table-cell font-medium text-gray-700">
                        {label}
                      </td>
                      {comparison.candidates.map((candidate) => (
                        <td
                          key={`${label}-${candidate.id}`}
                          className="table-cell text-gray-700"
                        >
                          {getter(candidate)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {comparison.candidates.map((candidate) => (
                <div
                  key={candidate.id}
                  className="border border-gray-200 rounded-xl p-4 bg-white"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {candidate.name}
                      </p>
                      <p className="text-xs text-gray-500">{candidate.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleShortlistCandidate(candidate.id, candidate.name)
                      }
                      className="btn-secondary text-xs"
                    >
                      <Star className="w-3.5 h-3.5" /> Shortlist Candidate
                    </button>
                  </div>

                  <div className="mt-4 grid gap-3 text-sm text-gray-700">
                    <div className="flex justify-between gap-3">
                      <span>Experience</span>
                      <span>{candidate.experience || 0} yrs</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Education</span>
                      <span>{candidate.education || "—"}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Current Status</span>
                      <span>{candidate.currentStatus || "—"}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>AI Match</span>
                      <span>{candidate.aiMatchScore}%</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        Matching Skills
                      </p>
                      <p className="mt-1 text-sm text-gray-700">
                        {candidate.matchingSkills.length
                          ? candidate.matchingSkills.join(", ")
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        Missing Skills
                      </p>
                      <p className="mt-1 text-sm text-gray-700">
                        {candidate.missingSkills.length
                          ? candidate.missingSkills.join(", ")
                          : "No major gaps"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <h4 className="font-semibold text-amber-900">
                  AI Comparison Summary
                </h4>
              </div>
              <div className="space-y-3 text-sm text-amber-900">
                {comparison.aiSummary?.recommendedRanking?.map((item) => (
                  <div key={item.name} className="rounded-lg bg-white/60 p-3">
                    <p className="font-semibold">
                      {item.rank}. {item.name}
                    </p>
                    <p className="text-sm mt-1">{item.reason}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-amber-800 font-medium">
                AI recommendations are decision-support only. Final hiring
                decisions must be made by HR/Admin.
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setComparison(null)}
                className="btn-secondary"
              >
                Compare Again
              </button>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="btn-primary"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
