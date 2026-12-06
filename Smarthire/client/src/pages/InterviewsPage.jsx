import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  XCircle,
  Search,
  Plus,
  Eye,
  Pencil,
  Ban,
  Trash2,
  Sparkles,
  Filter,
  Briefcase,
  UserRound,
  FileText,
  Link2,
  Loader2,
  Star,
  ArrowRight,
  Video,
} from "lucide-react";
import { candidateAPI, interviewAPI, jobsAPI } from "../api";
import Badge from "../components/common/Badge";
import Modal from "../components/common/Modal";
import { PageLoader } from "../components/common/Spinner";
import { useAuth } from "../hooks/useAuth";

const statusOptions = [
  "scheduled",
  "completed",
  "pending",
  "cancelled",
  "rescheduled",
  "no_show",
];
const roundOptions = ["Screening", "Technical", "HR", "Managerial", "Final"];
const typeOptions = ["Online", "Offline"];

const emptyForm = {
  candidateId: "",
  jobId: "",
  round: "Technical",
  questionCount: 5,
  type: "Online",
  date: "",
  time: "09:00",
  interviewer: "",
  meetingLink: "",
  notes: "",
};

const emptyFeedback = {
  technicalSkills: "",
  communication: "",
  problemSolving: "",
  overall: "",
  additionalFeedback: "",
  recommendation: "Hire",
};

const normalizeStatus = (value) => {
  const raw = String(value || "scheduled").toLowerCase();
  if (raw === "no show") return "no_show";
  if (raw === "no_show") return "no_show";
  return raw;
};

const statusLabel = (status) => {
  const labels = {
    scheduled: "Scheduled",
    completed: "Completed",
    pending: "Pending",
    cancelled: "Cancelled",
    rescheduled: "Rescheduled",
    no_show: "No Show",
  };
  return labels[normalizeStatus(status)] || "Scheduled";
};

const isInterviewPending = (interview) => {
  if (!interview) return false;

  const status = normalizeStatus(interview.status);
  if (["completed", "cancelled", "no_show"].includes(status)) {
    return false;
  }

  return ["scheduled", "pending", "rescheduled"].includes(status);
};

const formatDate = (value) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

const formatTime = (value) => {
  if (!value) return "—";
  const [hours, minutes] = String(value).split(":");
  if (!hours || !minutes) return value;
  const hour = Number(hours);
  const suffix = hour >= 12 ? "PM" : "AM";
  const normalized = hour % 12 || 12;
  return `${normalized}:${minutes} ${suffix}`;
};

const getCandidateName = (interview) => {
  if (!interview?.candidateId) return "Unknown Candidate";
  return interview.candidateId.fullName || "Unknown Candidate";
};

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.interviews)) return value.interviews;
  if (Array.isArray(value.results)) return value.results;
  return [];
};

export default function InterviewsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState("create");
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [feedbackForm, setFeedbackForm] = useState(emptyFeedback);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiForm, setAiForm] = useState({
    candidateId: "",
    jobId: "",
    round: "Technical",
    questionCount: 5,
  });
  const [aiQuestions, setAiQuestions] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    job: "",
    round: "",
    status: "",
    type: "",
    date: "",
  });

  const canManageInterviews =
    user && ["admin", "hr", "recruiter"].includes(user.role);
  const canSubmitFeedback = user && ["admin", "hr"].includes(user.role);

  const fetchData = async () => {
    const [interviewRes, candidateRes, jobsRes] = await Promise.all([
      interviewAPI.getAll(),
      candidateAPI.getAll({ limit: 200 }),
      jobsAPI.getAll({ limit: 200 }),
    ]);

    setInterviews(asArray(interviewRes.data));
    setCandidates(asArray(candidateRes.data));
    setJobs(asArray(jobsRes.data));
  };

  useEffect(() => {
    fetchData()
      .catch((err) => {
        toast.error(err.response?.data?.message || "Failed to load interviews");
      })
      .finally(() => setLoading(false));
  }, []);

  const resetFeedback = () => setFeedbackForm(emptyFeedback);

  const openCreateModal = () => {
    setMode("create");
    setSelectedId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (interview) => {
    setMode("edit");
    setSelectedId(interview._id);
    setForm({
      candidateId: interview.candidateId?._id || "",
      jobId: interview.jobId?._id || "",
      round: interview.round || "Technical",
      questionCount: interview.questionCount || 5,
      type: interview.type || "Online",
      date: interview.date
        ? new Date(interview.date).toISOString().slice(0, 10)
        : "",
      time: interview.time || "09:00",
      interviewer: interview.interviewer || "",
      meetingLink: interview.meetingLink || "",
      notes: interview.notes || "",
    });
    setModalOpen(true);
  };

  const openDetailsModal = async (interview) => {
    try {
      const res = await interviewAPI.getOne(interview._id);
      setSelectedInterview(res.data.data);
      setFeedbackForm({
        technicalSkills: String(res.data.data.feedback?.technicalSkills || ""),
        communication: String(res.data.data.feedback?.communication || ""),
        problemSolving: String(res.data.data.feedback?.problemSolving || ""),
        overall: String(res.data.data.feedback?.overall || ""),
        additionalFeedback: res.data.data.feedback?.additionalFeedback || "",
        recommendation: res.data.data.recommendation || "Hire",
      });
      setDetailOpen(true);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to load interview details",
      );
    }
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    const { candidateId, jobId, interviewer, date, time } = form;

    if (!candidateId || !jobId || !interviewer.trim() || !date || !time) {
      toast.error("Please complete all required fields.");
      return;
    }

    try {
      if (mode === "edit" && selectedId) {
        await interviewAPI.update(selectedId, form);
        toast.success("Interview updated");
      } else {
        await interviewAPI.create(form);
        toast.success("Interview scheduled");
      }
      setModalOpen(false);
      setForm(emptyForm);
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Interview save failed");
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await interviewAPI.updateStatus(id, status);
      toast.success(`Interview marked as ${statusLabel(status)}`);
      await fetchData();
      if (selectedInterview && selectedInterview._id === id) {
        const refreshed = await interviewAPI.getOne(id);
        setSelectedInterview(refreshed.data.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Status update failed");
    }
  };

  const handleDelete = async () => {
    if (!selectedInterview?._id) return;

    try {
      await interviewAPI.delete(selectedInterview._id);
      toast.success("Interview deleted");
      setDeleteConfirmOpen(false);
      setDetailOpen(false);
      setSelectedInterview(null);
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!selectedInterview) return;

    const payload = {
      technicalSkills: Number(feedbackForm.technicalSkills),
      communication: Number(feedbackForm.communication),
      problemSolving: Number(feedbackForm.problemSolving),
      overall: Number(feedbackForm.overall),
      additionalFeedback: feedbackForm.additionalFeedback,
      recommendation: feedbackForm.recommendation,
    };

    if (
      [
        payload.technicalSkills,
        payload.communication,
        payload.problemSolving,
        payload.overall,
      ].some((value) => value < 1 || value > 5)
    ) {
      toast.error("All rating values must be between 1 and 5.");
      return;
    }

    try {
      const res = await interviewAPI.submitFeedback(
        selectedInterview._id,
        payload,
      );
      setSelectedInterview(res.data.data);
      toast.success("Interview feedback submitted");
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Feedback submission failed");
    }
  };

  const handleGenerateAiQuestions = async () => {
    if (!aiForm.candidateId || !aiForm.jobId) {
      toast.error("Please select a candidate and job profile.");
      return;
    }

    setAiLoading(true);
    try {
      const res = await interviewAPI.generateQuestions({
        candidateId: aiForm.candidateId,
        jobId: aiForm.jobId,
        round: aiForm.round,
        questionCount: Number(aiForm.questionCount || 5),
      });
      setAiQuestions(res.data.data);
      toast.success("AI interview questions generated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "AI question generation failed",
      );
    } finally {
      setAiLoading(false);
    }
  };

  const filteredInterviews = useMemo(() => {
    return interviews.filter((item) => {
      const candidateName = getCandidateName(item).toLowerCase();
      const search = filters.search.toLowerCase();
      const status = normalizeStatus(item.status);

      const matchesSearch = !search || candidateName.includes(search);
      const matchesJob = !filters.job || item.jobId?._id === filters.job;
      const matchesRound = !filters.round || item.round === filters.round;
      const matchesStatus =
        !filters.status || status === normalizeStatus(filters.status);
      const matchesType = !filters.type || item.type === filters.type;
      const matchesDate =
        !filters.date ||
        new Date(item.date).toISOString().slice(0, 10) === filters.date;

      return (
        matchesSearch &&
        matchesJob &&
        matchesRound &&
        matchesStatus &&
        matchesType &&
        matchesDate
      );
    });
  }, [interviews, filters]);

  const summaryCards = useMemo(() => {
    const todayDate = new Date().toISOString().slice(0, 10);
    const todayCount = interviews.filter(
      (item) => new Date(item.date).toISOString().slice(0, 10) === todayDate,
    ).length;
    const pendingCount = interviews.filter(isInterviewPending).length;
    const completedCount = interviews.filter(
      (item) => normalizeStatus(item.status) === "completed",
    ).length;
    const cancelledCount = interviews.filter(
      (item) => normalizeStatus(item.status) === "cancelled",
    ).length;

    return [
      {
        title: "Today's Interviews",
        value: todayCount,
        icon: CalendarDays,
        tone: "bg-primary-50 text-primary-700",
        subtle: "Today",
      },
      {
        title: "Pending Interviews",
        value: pendingCount,
        icon: Clock3,
        tone: "bg-yellow-50 text-yellow-700",
        subtle: "Awaiting action",
      },
      {
        title: "Completed Interviews",
        value: completedCount,
        icon: CheckCircle2,
        tone: "bg-green-50 text-green-700",
        subtle: "Finished",
      },
      {
        title: "Cancelled Interviews",
        value: cancelledCount,
        icon: XCircle,
        tone: "bg-red-50 text-red-700",
        subtle: "Not proceeding",
      },
    ];
  }, [interviews]);

  const upcomingInterviews = useMemo(
    () =>
      filteredInterviews
        .filter((item) => isInterviewPending(item))
        .sort((a, b) => new Date(a.date) - new Date(b.date)),
    [filteredInterviews],
  );

  const historyGroups = useMemo(
    () => ({
      upcoming: filteredInterviews.filter(
        (item) =>
          normalizeStatus(item.status) === "scheduled" ||
          normalizeStatus(item.status) === "pending" ||
          normalizeStatus(item.status) === "rescheduled",
      ),
      completed: filteredInterviews.filter(
        (item) => normalizeStatus(item.status) === "completed",
      ),
      cancelled: filteredInterviews.filter(
        (item) => normalizeStatus(item.status) === "cancelled",
      ),
    }),
    [filteredInterviews],
  );

  const calendarItems = useMemo(() => {
    const nextDays = Array.from({ length: 7 }, (_, index) => {
      const value = new Date();
      value.setDate(value.getDate() + index);
      return value;
    });

    return nextDays.map((day) => {
      const label = day.toLocaleDateString("en-US", { weekday: "short" });
      const dateKey = day.toISOString().slice(0, 10);
      const items = interviews.filter(
        (interview) =>
          new Date(interview.date).toISOString().slice(0, 10) === dateKey,
      );
      return { label, dateKey, items };
    });
  }, [interviews]);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Interviews</h1>
          <p className="text-sm text-gray-500 mt-1">
            Interview scheduling and coordination
          </p>
        </div>
        {canManageInterviews && (
          <button
            onClick={openCreateModal}
            className="btn-primary self-start md:self-auto"
          >
            <Plus className="w-4 h-4" /> Schedule Interview
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ title, value, icon: Icon, tone, subtle }) => (
          <div key={title} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">
                  {title}
                </p>
                <p className="mt-3 text-3xl font-bold text-gray-900">{value}</p>
                <p className="mt-1 text-xs text-gray-400">{subtle}</p>
              </div>
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${tone}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex-1">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
              <input
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                className="input pl-9"
                placeholder="Search by candidate name"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-5 xl:w-[70%]">
            <select
              value={filters.job}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, job: e.target.value }))
              }
              className="input"
            >
              <option value="">Job</option>
              {jobs.map((job) => (
                <option key={job._id} value={job._id}>
                  {job.title}
                </option>
              ))}
            </select>
            <select
              value={filters.round}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, round: e.target.value }))
              }
              className="input"
            >
              <option value="">Round</option>
              {roundOptions.map((round) => (
                <option key={round} value={round}>
                  {round}
                </option>
              ))}
            </select>
            <select
              value={filters.status}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, status: e.target.value }))
              }
              className="input"
            >
              <option value="">Status</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
            <select
              value={filters.type}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, type: e.target.value }))
              }
              className="input"
            >
              <option value="">Type</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filters.date}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, date: e.target.value }))
              }
              className="input"
            />
          </div>

          <button
            onClick={() =>
              setFilters({
                search: "",
                job: "",
                round: "",
                status: "",
                type: "",
                date: "",
              })
            }
            className="btn-secondary"
          >
            <Filter className="w-4 h-4" /> Clear Filters
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Upcoming Interviews</h3>
          <span className="text-xs text-gray-500">
            {upcomingInterviews.length} scheduled
          </span>
        </div>

        {upcomingInterviews.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="table-head">Candidate</th>
                  <th className="table-head">Job Position</th>
                  <th className="table-head">Interview Round</th>
                  <th className="table-head">Date</th>
                  <th className="table-head">Time</th>
                  <th className="table-head">Interviewer</th>
                  <th className="table-head">Type</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {upcomingInterviews.map((interview) => (
                  <tr key={interview._id} className="hover:bg-gray-50">
                    <td className="table-cell">
                      <div className="font-medium text-gray-900">
                        {getCandidateName(interview)}
                      </div>
                    </td>
                    <td className="table-cell">
                      {interview.jobId?.title || "—"}
                    </td>
                    <td className="table-cell">{interview.round}</td>
                    <td className="table-cell">{formatDate(interview.date)}</td>
                    <td className="table-cell">{formatTime(interview.time)}</td>
                    <td className="table-cell">{interview.interviewer}</td>
                    <td className="table-cell">{interview.type}</td>
                    <td className="table-cell">
                      <Badge value={statusLabel(interview.status)} />
                    </td>
                    <td className="table-cell">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openDetailsModal(interview)}
                          className="text-primary-600 hover:underline"
                        >
                          View
                        </button>
                        {interview._id && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/interviews/${interview._id}/ai-session`,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-primary-50 px-2 py-1 text-primary-700 hover:bg-primary-100"
                          >
                            <Video className="h-3.5 w-3.5" />
                            AI Interview
                          </button>
                        )}
                        {canManageInterviews && (
                          <button
                            onClick={() => openEditModal(interview)}
                            className="text-gray-600 hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canManageInterviews && (
                          <button
                            onClick={() =>
                              handleStatusChange(interview._id, "cancelled")
                            }
                            className="text-red-600 hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center text-gray-500">
            No interviews match the current search and filters.
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">
              AI Interview Assistant
            </h3>
            <Sparkles className="w-5 h-5 text-primary-600" />
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Generate personalized interview questions using candidate resume,
            skills, experience, and job requirements.
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            <select
              value={aiForm.candidateId}
              onChange={(e) =>
                setAiForm((prev) => ({ ...prev, candidateId: e.target.value }))
              }
              className="input"
            >
              <option value="">Candidate</option>
              {candidates.map((candidate) => (
                <option key={candidate._id} value={candidate._id}>
                  {candidate.fullName}
                </option>
              ))}
            </select>
            <select
              value={aiForm.jobId}
              onChange={(e) =>
                setAiForm((prev) => ({ ...prev, jobId: e.target.value }))
              }
              className="input"
            >
              <option value="">Job</option>
              {jobs.map((job) => (
                <option key={job._id} value={job._id}>
                  {job.title}
                </option>
              ))}
            </select>
            <select
              value={aiForm.round}
              onChange={(e) =>
                setAiForm((prev) => ({ ...prev, round: e.target.value }))
              }
              className="input"
            >
              {roundOptions.map((round) => (
                <option key={round} value={round}>
                  {round}
                </option>
              ))}
            </select>
            <select
              value={aiForm.questionCount}
              onChange={(e) =>
                setAiForm((prev) => ({
                  ...prev,
                  questionCount: Number(e.target.value),
                }))
              }
              className="input"
            >
              {[5, 10, 15].map((count) => (
                <option key={count} value={count}>
                  {count} Questions
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleGenerateAiQuestions}
            disabled={aiLoading}
            className="btn-primary mt-4 w-full justify-center"
          >
            {aiLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Generating…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Generate AI Questions
              </>
            )}
          </button>

          {aiQuestions && (
            <div className="mt-6 space-y-4">
              <div className="space-y-2">
                <h4 className="font-semibold text-gray-800">
                  {aiForm.round} Questions
                </h4>
                {aiQuestions.technicalQuestions?.length > 0 && (
                  <ul className="list-decimal pl-5 space-y-1 text-sm text-gray-700">
                    {aiQuestions.technicalQuestions.map((question, idx) => (
                      <li key={idx}>{question}</li>
                    ))}
                  </ul>
                )}
              </div>
              {aiQuestions.hrQuestions?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-800">HR Questions</h4>
                  <ul className="list-decimal pl-5 space-y-1 text-sm text-gray-700">
                    {aiQuestions.hrQuestions.map((question, idx) => (
                      <li key={idx}>{question}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiQuestions.behavioralQuestions?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-800">
                    Behavioral Questions
                  </h4>
                  <ul className="list-decimal pl-5 space-y-1 text-sm text-gray-700">
                    {aiQuestions.behavioralQuestions.map((question, idx) => (
                      <li key={idx}>{question}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiQuestions.roleSpecificQuestions?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-800">
                    Role-specific Questions
                  </h4>
                  <ul className="list-decimal pl-5 space-y-1 text-sm text-gray-700">
                    {aiQuestions.roleSpecificQuestions.map((question, idx) => (
                      <li key={idx}>{question}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">
            Interview Calendar
          </h3>
          <div className="space-y-3">
            {calendarItems.map(({ label, dateKey, items }) => (
              <div
                key={dateKey}
                className="border border-gray-100 rounded-lg p-3"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    {label}
                  </span>
                  <span className="text-xs text-gray-400">{dateKey}</span>
                </div>
                <div className="space-y-2">
                  {items.length ? (
                    items.map((item) => (
                      <button
                        key={item._id}
                        onClick={() => openDetailsModal(item)}
                        className="block w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-gray-800">
                            {getCandidateName(item)}
                          </span>
                          <Badge value={statusLabel(item.status)} />
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {item.round} • {formatTime(item.time)}
                        </div>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-gray-400">No interviews</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-semibold text-gray-800 mb-4">Interview History</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {Object.entries(historyGroups).map(([key, group]) => (
            <div key={key} className="border border-gray-100 rounded-xl p-3">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="font-medium text-gray-800 capitalize">{key}</h4>
                <span className="text-xs text-gray-400">{group.length}</span>
              </div>
              <div className="space-y-2">
                {group.length ? (
                  group.slice(0, 4).map((item) => (
                    <div key={item._id} className="rounded-lg bg-gray-50 p-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-gray-800">
                          {getCandidateName(item)}
                        </p>
                        <Badge value={statusLabel(item.status)} />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {item.jobId?.title || "—"}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500">
                        <span>{item.round}</span>
                        <span>{formatDate(item.date)}</span>
                      </div>
                      {item._id && (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/interviews/${item._id}/ai-session`)
                          }
                          className="mt-3 inline-flex items-center gap-1 rounded-md bg-primary-50 px-2 py-1.5 text-xs font-medium text-primary-700 hover:bg-primary-100"
                        >
                          <Video className="h-3.5 w-3.5" />
                          AI Interview
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400">No {key} interviews</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={mode === "edit" ? "Edit Interview" : "Schedule Interview"}
        size="lg"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label">Candidate</label>
              <select
                value={form.candidateId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, candidateId: e.target.value }))
                }
                className="input"
              >
                <option value="">Select candidate</option>
                {candidates.map((candidate) => (
                  <option key={candidate._id} value={candidate._id}>
                    {candidate.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Job Profile</label>
              <select
                value={form.jobId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, jobId: e.target.value }))
                }
                className="input"
              >
                <option value="">Select job</option>
                {jobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Interview Round</label>
              <select
                value={form.round}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, round: e.target.value }))
                }
                className="input"
              >
                {roundOptions.map((round) => (
                  <option key={round} value={round}>
                    {round}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Interview Type</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, type: e.target.value }))
                }
                className="input"
              >
                {typeOptions.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Number of Questions</label>
              <select
                value={form.questionCount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    questionCount: Number(e.target.value),
                  }))
                }
                className="input"
              >
                {[5, 10, 15].map((count) => (
                  <option key={count} value={count}>
                    {count} Questions
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="input"
              />
            </div>
            <div>
              <label className="label">Time</label>
              <input
                type="time"
                value={form.time}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, time: e.target.value }))
                }
                className="input"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Interviewer</label>
              <input
                value={form.interviewer}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, interviewer: e.target.value }))
                }
                className="input"
                placeholder="HR Manager / Technical Lead"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Meeting Link</label>
              <input
                value={form.meetingLink}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, meetingLink: e.target.value }))
                }
                className="input"
                placeholder="https://meet.google.com/..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Additional Notes</label>
              <textarea
                rows={4}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="input"
                placeholder="Add interview brief, focus areas, or scheduling notes"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {mode === "edit" ? "Update Interview" : "Schedule Interview"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Interview"
        size="sm"
      >
        <div className="space-y-5">
          <p className="text-sm text-gray-600">
            Are you sure you want to permanently delete this interview?
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="btn-secondary border-red-200 text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Interview Details"
        size="xl"
      >
        {selectedInterview && (
          <div className="space-y-6">
            <div className="grid gap-6 xl:grid-cols-2">
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900">
                  Candidate Information
                </h3>
                <div className="rounded-xl bg-gray-50 p-4 space-y-2 text-sm text-gray-700">
                  <div className="flex justify-between gap-3">
                    <span>Name</span>
                    <span className="font-medium">
                      {selectedInterview.candidateId?.fullName || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Email</span>
                    <span className="font-medium">
                      {selectedInterview.candidateId?.email || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Phone</span>
                    <span className="font-medium">
                      {selectedInterview.candidateId?.phone || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Resume</span>
                    <span className="font-medium">
                      {selectedInterview.candidateId?.latestResume?.fileName ||
                        "Available"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>AI Score</span>
                    <span className="font-medium">
                      {selectedInterview.candidateId?.overallScore ||
                        selectedInterview.candidateId?.jobMatch?.score ||
                        0}
                      %
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900">Job Information</h3>
                <div className="rounded-xl bg-gray-50 p-4 space-y-2 text-sm text-gray-700">
                  <div className="flex justify-between gap-3">
                    <span>Job Title</span>
                    <span className="font-medium">
                      {selectedInterview.jobId?.title || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Required Skills</span>
                    <span className="font-medium">
                      {(selectedInterview.jobId?.requiredSkills || []).join(
                        ", ",
                      ) || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Experience</span>
                    <span className="font-medium">
                      {selectedInterview.jobId?.minExperience || 0} -{" "}
                      {selectedInterview.jobId?.maxExperience ||
                        selectedInterview.jobId?.minExperience ||
                        0}{" "}
                      yrs
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900 mb-3">
                Interview Information
              </h3>
              <div className="grid gap-3 md:grid-cols-2 text-sm text-gray-700">
                <div className="flex justify-between">
                  <span>Round</span>
                  <span className="font-medium">{selectedInterview.round}</span>
                </div>
                <div className="flex justify-between">
                  <span>Number of Questions</span>
                  <span className="font-medium">
                    {selectedInterview.questionCount || 5}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Date</span>
                  <span className="font-medium">
                    {formatDate(selectedInterview.date)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Time</span>
                  <span className="font-medium">
                    {formatTime(selectedInterview.time)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Interviewer</span>
                  <span className="font-medium">
                    {selectedInterview.interviewer}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Type</span>
                  <span className="font-medium">{selectedInterview.type}</span>
                </div>
                <div className="flex justify-between">
                  <span>Meeting Link</span>
                  <a
                    href={selectedInterview.meetingLink || "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary-600 truncate max-w-[180px]"
                  >
                    {selectedInterview.meetingLink || "—"}
                  </a>
                </div>
                <div className="md:col-span-2 flex justify-between">
                  <span>Status</span>
                  <Badge value={statusLabel(selectedInterview.status)} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canManageInterviews && (
                <button
                  onClick={() => {
                    setDetailOpen(false);
                    openEditModal(selectedInterview);
                  }}
                  className="btn-secondary"
                >
                  <Pencil className="w-4 h-4" /> Edit Interview
                </button>
              )}
              {canManageInterviews && (
                <button
                  onClick={() =>
                    handleStatusChange(selectedInterview._id, "rescheduled")
                  }
                  className="btn-secondary"
                >
                  <CalendarDays className="w-4 h-4" /> Reschedule
                </button>
              )}
              {canManageInterviews && (
                <button
                  onClick={() =>
                    handleStatusChange(selectedInterview._id, "cancelled")
                  }
                  className="btn-secondary text-red-600 hover:bg-red-50"
                >
                  <Ban className="w-4 h-4" /> Cancel Interview
                </button>
              )}
              {canManageInterviews && (
                <button
                  onClick={() =>
                    handleStatusChange(selectedInterview._id, "completed")
                  }
                  className="btn-primary"
                >
                  <CheckCircle2 className="w-4 h-4" /> Mark as Completed
                </button>
              )}
            </div>

            {canManageInterviews && (
              <div className="pt-2 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(true)}
                  className="w-full btn-secondary justify-center border-red-200 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" /> Delete Interview
                </button>
              </div>
            )}

            {(selectedInterview.status === "completed" ||
              selectedInterview.feedback?.overall) && (
              <div className="rounded-xl border border-gray-200 p-4">
                <h3 className="font-semibold text-gray-900 mb-4">
                  Interview Feedback
                </h3>
                <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="label">Technical Skills Rating</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={feedbackForm.technicalSkills}
                        onChange={(e) =>
                          setFeedbackForm((prev) => ({
                            ...prev,
                            technicalSkills: e.target.value,
                          }))
                        }
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Communication Rating</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={feedbackForm.communication}
                        onChange={(e) =>
                          setFeedbackForm((prev) => ({
                            ...prev,
                            communication: e.target.value,
                          }))
                        }
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Problem Solving Rating</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={feedbackForm.problemSolving}
                        onChange={(e) =>
                          setFeedbackForm((prev) => ({
                            ...prev,
                            problemSolving: e.target.value,
                          }))
                        }
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Overall Rating</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={feedbackForm.overall}
                        onChange={(e) =>
                          setFeedbackForm((prev) => ({
                            ...prev,
                            overall: e.target.value,
                          }))
                        }
                        className="input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">Additional Feedback</label>
                    <textarea
                      rows={4}
                      value={feedbackForm.additionalFeedback}
                      onChange={(e) =>
                        setFeedbackForm((prev) => ({
                          ...prev,
                          additionalFeedback: e.target.value,
                        }))
                      }
                      className="input"
                    />
                  </div>

                  <div>
                    <label className="label">Recommendation</label>
                    <select
                      value={feedbackForm.recommendation}
                      onChange={(e) =>
                        setFeedbackForm((prev) => ({
                          ...prev,
                          recommendation: e.target.value,
                        }))
                      }
                      className="input"
                    >
                      {["Strong Hire", "Hire", "Hold", "Reject"].map(
                        (option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {canSubmitFeedback && (
                    <button type="submit" className="btn-primary">
                      <Star className="w-4 h-4" /> Submit Feedback
                    </button>
                  )}
                </form>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
