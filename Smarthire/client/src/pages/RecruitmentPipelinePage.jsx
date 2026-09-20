import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { candidateAPI, jobsAPI, interviewAPI } from "../api";
import { PageLoader } from "../components/common/Spinner";
import Badge from "../components/common/Badge";
import {
  Search,
  RefreshCw,
  Filter,
  ArrowRight,
  Briefcase,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const PIPELINE_STAGES = [
  "Applied",
  "Screening",
  "Shortlisted",
  "Interview",
  "Selected",
  "Hired",
  "Rejected",
];

const stageColors = {
  Applied: "bg-slate-100 text-slate-700",
  Screening: "bg-blue-100 text-blue-700",
  Shortlisted: "bg-violet-100 text-violet-700",
  Interview: "bg-amber-100 text-amber-700",
  Selected: "bg-cyan-100 text-cyan-700",
  Hired: "bg-emerald-100 text-emerald-700",
  Rejected: "bg-rose-100 text-rose-700",
};

const stageStatusMap = {
  Applied: "new",
  Screening: "in_review",
  Shortlisted: "shortlisted",
  Interview: "interviewed",
  Selected: "interviewed",
  Hired: "hired",
  Rejected: "rejected",
};

const getStageValue = (candidate) => {
  if (candidate?.recruitmentStage) return candidate.recruitmentStage;
  if (candidate?.status === "hired") return "Hired";
  if (candidate?.status === "rejected") return "Rejected";
  if (candidate?.status === "shortlisted") return "Shortlisted";
  if (candidate?.status === "interviewed") return "Interview";
  if (candidate?.status === "in_review") return "Screening";
  if (candidate?.status === "new") return "Applied";
  return "Applied";
};

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.interviews)) return value.interviews;
  if (Array.isArray(value.results)) return value.results;
  return [];
};

const formatDate = (value) => {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const buildCandidateSummary = (candidate) => {
  const interviewStatus = candidate?.interviews?.[0]?.status || null;
  const latestInterviewDate = candidate?.interviews?.[0]?.date || null;
  const score = Number(
    candidate?.screeningResult?.score || candidate?.overallScore || 0,
  );
  const jobMatch = Number(candidate?.jobMatch?.score || 0);

  return {
    id: candidate?._id,
    name: candidate?.fullName || "Unnamed Candidate",
    appliedJob: candidate?.appliedFor || candidate?.jobProfile?.title || "—",
    aiScore: score,
    jobMatchScore: jobMatch,
    currentStage: getStageValue(candidate),
    interviewStatus: interviewStatus
      ? interviewStatus
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : "—",
    lastUpdated: candidate?.updatedAt || candidate?.createdAt || null,
    interviewDate: latestInterviewDate,
  };
};

export default function RecruitmentPipelinePage() {
  const { user } = useAuth();
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [minScore, setMinScore] = useState(0);
  const [moveValue, setMoveValue] = useState({});
  const [updatingId, setUpdatingId] = useState(null);

  const canManagePipeline =
    user?.role === "admin" || user?.role === "hr" || user?.role === "recruiter";

  const fetchPipeline = async () => {
    setLoading(true);
    try {
      const [candidateRes, jobRes] = await Promise.all([
        candidateAPI.getAll({ limit: 200, page: 1 }),
        jobsAPI.getAll({ limit: 200, page: 1 }),
      ]);

      const candidateList = asArray(candidateRes.data);
      const jobList = asArray(jobRes.data);

      const normalizedCandidates = candidateList.map((candidate) => ({
        ...candidate,
        recruitmentStage: getStageValue(candidate),
        status:
          candidate.status || stageStatusMap[getStageValue(candidate)] || "new",
      }));

      const candidateIds = normalizedCandidates.map(
        (candidate) => candidate._id,
      );
      const interviewData = candidateIds.length
        ? await interviewAPI.getAll({})
        : { data: [] };
      const interviewList = asArray(interviewData.data ?? interviewData);

      const interviewsByCandidate = {};
      interviewList.forEach((interview) => {
        const id = interview?.candidateId?._id || interview?.candidateId;
        if (id) {
          if (!interviewsByCandidate[id]) interviewsByCandidate[id] = [];
          interviewsByCandidate[id].push(interview);
        }
      });

      const enriched = normalizedCandidates.map((candidate) => ({
        ...candidate,
        interviews: interviewsByCandidate[candidate._id] || [],
      }));

      setCandidates(enriched);
      setJobs(jobList);
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to load recruitment pipeline";
      console.error("Failed to load recruitment pipeline:", error);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPipeline();
  }, []);

  const filteredCandidates = useMemo(() => {
    return candidates.filter((candidate) => {
      const summary = buildCandidateSummary(candidate);
      const matchesSearch =
        !search ||
        `${candidate.fullName} ${candidate.email} ${candidate.appliedFor || ""}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchingJob = jobs.find(
        (job) =>
          job._id === jobFilter ||
          job.title === candidate.appliedFor ||
          job._id === candidate.jobProfile?._id,
      );
      const matchesJob = jobFilter === "all" || matchingJob?._id === jobFilter;
      const matchesStage =
        stageFilter === "all" || summary.currentStage === stageFilter;
      const matchesScore =
        Number(summary.aiScore || 0) >= Number(minScore || 0);
      return matchesSearch && matchesJob && matchesStage && matchesScore;
    });
  }, [candidates, jobs, search, jobFilter, stageFilter, minScore]);

  const stageCounts = useMemo(() => {
    const counts = Object.fromEntries(
      PIPELINE_STAGES.map((stage) => [stage, 0]),
    );
    candidates.forEach((candidate) => {
      const stage = getStageValue(candidate);
      counts[stage] = (counts[stage] || 0) + 1;
    });
    return counts;
  }, [candidates]);

  const pipelineColumns = PIPELINE_STAGES.map((stage) => ({
    stage,
    items: filteredCandidates.filter(
      (candidate) => getStageValue(candidate) === stage,
    ),
  }));

  const handleStageUpdate = async (candidateId, nextStage) => {
    if (
      !nextStage ||
      nextStage === getStageValue(candidates.find((c) => c._id === candidateId))
    ) {
      return;
    }

    setUpdatingId(candidateId);
    try {
      const res = await candidateAPI.updateStage(candidateId, {
        stage: nextStage,
      });
      const updatedCandidate = res.data?.data;
      setCandidates((prev) =>
        prev.map((candidate) =>
          candidate._id === candidateId
            ? {
                ...candidate,
                recruitmentStage:
                  updatedCandidate?.recruitmentStage || nextStage,
                status:
                  updatedCandidate?.status ||
                  stageStatusMap[nextStage] ||
                  "new",
              }
            : candidate,
        ),
      );
      toast.success(`Moved candidate to ${nextStage}`);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update candidate stage",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Recruitment Pipeline
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track candidates through each hiring stage
          </p>
        </div>
        <button
          onClick={fetchPipeline}
          className="btn-secondary self-start lg:self-auto"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {PIPELINE_STAGES.map((stage) => (
          <div key={stage} className="card p-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${stageColors[stage]}`}
              >
                {stage}
              </span>
              <span className="text-sm font-semibold text-gray-700">
                {stageCounts[stage] || 0}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="input pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidate"
            />
          </div>

          <select
            className="input w-auto"
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
          >
            <option value="all">All Jobs</option>
            {jobs.map((job) => (
              <option key={job._id} value={job._id}>
                {job.title}
              </option>
            ))}
          </select>

          <select
            className="input w-auto"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
          >
            <option value="all">All Stages</option>
            {PIPELINE_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 min-w-[140px]">
            <Filter className="w-4 h-4 text-gray-400" />
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
              placeholder="AI score ≥"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-7 gap-4">
        {pipelineColumns.map(({ stage, items }) => (
          <div key={stage} className="card p-3 min-h-[420px]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${stageColors[stage]}`}
              >
                {stage}
              </span>
              <span className="text-xs text-gray-500">{items.length}</span>
            </div>

            <div className="space-y-3">
              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 p-4 text-center text-xs text-gray-400">
                  No candidates
                </div>
              ) : (
                items.map((candidate) => {
                  const summary = buildCandidateSummary(candidate);
                  const availableStages = PIPELINE_STAGES.filter(
                    (item) => item !== stage,
                  );
                  return (
                    <div
                      key={candidate._id}
                      className="rounded-xl border border-gray-200 bg-gray-50 p-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {summary.name}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-1">
                            {summary.appliedJob}
                          </p>
                        </div>
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-[10px] font-medium ${stageColors[summary.currentStage]}`}
                        >
                          {summary.currentStage}
                        </span>
                      </div>

                      <div className="mt-3 space-y-2 text-[11px] text-gray-700">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500">AI Score</span>
                          <span className="font-semibold">
                            {summary.aiScore || 0}%
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500">Job Match</span>
                          <span className="font-semibold">
                            {summary.jobMatchScore || 0}%
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500">Interview</span>
                          <span className="font-semibold">
                            {summary.interviewStatus}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500">Updated</span>
                          <span className="font-semibold">
                            {formatDate(summary.lastUpdated)}
                          </span>
                        </div>
                      </div>

                      {canManagePipeline && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <div className="flex items-center gap-2">
                            <select
                              className="input !py-1.5 !text-xs"
                              value={moveValue[candidate._id] || ""}
                              onChange={(e) => {
                                setMoveValue((prev) => ({
                                  ...prev,
                                  [candidate._id]: e.target.value,
                                }));
                                handleStageUpdate(
                                  candidate._id,
                                  e.target.value,
                                );
                              }}
                              disabled={updatingId === candidate._id}
                            >
                              <option value="">Move stage</option>
                              {PIPELINE_STAGES.map((item) => (
                                <option
                                  key={item}
                                  value={item}
                                  disabled={item === stage}
                                >
                                  {item}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
