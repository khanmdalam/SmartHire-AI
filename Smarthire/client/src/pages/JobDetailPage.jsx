import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  MapPin,
  CheckCircle2,
  XCircle,
  PencilLine,
  Lock,
  Eye,
  CircleDashed,
} from "lucide-react";
import { jobsAPI } from "../api";
import { PageLoader } from "../components/common/Spinner";

const formatCurrency = (value) => {
  if (!value && value !== 0) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
};

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchJob = async () => {
    setLoading(true);
    try {
      const res = await jobsAPI.getOne(id);
      setJob(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load job");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJob();
  }, [id]);

  const updateStatus = async (status) => {
    try {
      const res = await jobsAPI.updateStatus(id, status);
      setJob(res.data.data);
      toast.success(`Job marked as ${status.replace("_", " ")}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Status update failed");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this job?")) return;
    try {
      await jobsAPI.delete(id);
      toast.success("Job deleted");
      navigate("/jobs");
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  if (loading) return <PageLoader />;
  if (!job)
    return (
      <div className="card p-12 text-center text-gray-500">Job not found</div>
    );

  const stats = job.stats || {};

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            <p className="text-sm text-gray-500">
              {job.department} · {job.location || "Remote"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-secondary"
            onClick={() => navigate("/screening")}
          >
            <Eye className="w-4 h-4" /> Screen Candidates
          </button>
          <button
            className="btn-secondary"
            onClick={() =>
              updateStatus(job.status === "closed" ? "open" : "closed")
            }
          >
            <Lock className="w-4 h-4" />{" "}
            {job.status === "closed" ? "Reopen Job" : "Close Job"}
          </button>
          <button
            className="btn-primary"
            onClick={() =>
              toast.success("Edit flow is available from the jobs list.")
            }
          >
            <PencilLine className="w-4 h-4" /> Edit Job
          </button>
          <button
            className="btn-secondary text-red-600 hover:bg-red-50"
            onClick={handleDelete}
          >
            <XCircle className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Status</p>
          <p className="font-semibold mt-2 text-gray-900">{job.status}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Employment</p>
          <p className="font-semibold mt-2 text-gray-900">
            {job.employmentType}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Experience</p>
          <p className="font-semibold mt-2 text-gray-900">
            {job.minExperience || 0} -{" "}
            {job.maxExperience || job.minExperience || 0} yrs
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Salary</p>
          <p className="font-semibold mt-2 text-gray-900">
            {formatCurrency(job.salaryMin)} - {formatCurrency(job.salaryMax)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Applicants</p>
          <p className="font-semibold mt-2 text-gray-900">
            {job.applicantsCount || 0}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400 uppercase">Deadline</p>
          <p className="font-semibold mt-2 text-gray-900">
            {job.applicationDeadline
              ? new Date(job.applicationDeadline).toLocaleDateString()
              : "Open"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_0.8fr]">
        <div className="space-y-6">
          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Job Overview</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex items-center gap-3">
                <Briefcase className="w-4 h-4 text-gray-400" />{" "}
                <span className="text-sm text-gray-500">Title:</span>
                <span className="font-medium text-gray-800">{job.title}</span>
              </div>
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-gray-400" />{" "}
                <span className="text-sm text-gray-500">Department:</span>
                <span className="font-medium text-gray-800">
                  {job.department}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-gray-400" />{" "}
                <span className="text-sm text-gray-500">Location:</span>
                <span className="font-medium text-gray-800">
                  {job.location || "Remote"}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <CalendarDays className="w-4 h-4 text-gray-400" />{" "}
                <span className="text-sm text-gray-500">Status:</span>
                <span className="font-medium text-gray-800">{job.status}</span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-3">
              Required Skills
            </h3>
            <div className="flex flex-wrap gap-2">
              {(job.requiredSkills || []).map((skill) => (
                <span
                  key={skill}
                  className="badge bg-primary-50 text-primary-700 border border-primary-100"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-3">
              Job Description
            </h3>
            <p className="text-sm text-gray-700 whitespace-pre-line">
              {job.description}
            </p>
          </div>

          {job.responsibilities?.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-3">
                Responsibilities
              </h3>
              <ul className="space-y-2 text-sm text-gray-700">
                {job.responsibilities.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5" />{" "}
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {job.requirements?.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Requirements</h3>
              <ul className="space-y-2 text-sm text-gray-700">
                {job.requirements.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CircleDashed className="w-4 h-4 text-primary-500 mt-0.5" />{" "}
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {job.benefits?.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Benefits</h3>
              <ul className="space-y-2 text-sm text-gray-700">
                {job.benefits.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5" />{" "}
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4">
              Recruitment Statistics
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Total Applicants</span>
                <span className="font-semibold">
                  {stats.totalApplicants || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Screened</span>
                <span className="font-semibold">{stats.screened || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Shortlisted</span>
                <span className="font-semibold">{stats.shortlisted || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Interviewed</span>
                <span className="font-semibold">{stats.interviewed || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Selected</span>
                <span className="font-semibold">{stats.selected || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Rejected</span>
                <span className="font-semibold">{stats.rejected || 0}</span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Quick actions</h3>
            <div className="space-y-2">
              <Link to="/jobs" className="btn-secondary w-full justify-center">
                View all jobs
              </Link>
              <Link
                to="/candidates"
                className="btn-secondary w-full justify-center"
              >
                View Candidates
              </Link>
              <Link
                to="/screening"
                className="btn-primary w-full justify-center"
              >
                Screen Candidates
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
