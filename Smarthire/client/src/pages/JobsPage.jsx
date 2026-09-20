import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Briefcase,
  Building2,
  MapPin,
  Search,
  Plus,
  Filter,
  Eye,
  Pencil,
  Trash2,
  Clock3,
  Loader2,
} from "lucide-react";
import { jobsAPI } from "../api";
import Modal from "../components/common/Modal";
import { PageLoader } from "../components/common/Spinner";

const emptyForm = {
  title: "",
  department: "",
  location: "",
  employmentType: "Full Time",
  minExperience: 0,
  maxExperience: 0,
  salaryMin: "",
  salaryMax: "",
  requiredSkills: "",
  education: "",
  description: "",
  responsibilities: "",
  requirements: "",
  benefits: "",
  applicationDeadline: "",
  status: "draft",
};

const formatCurrency = (value) => {
  if (!value && value !== 0) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
};

const statusOptions = ["open", "closed", "draft", "on_hold"];
const employmentTypes = ["Full Time", "Part Time", "Internship", "Contract"];

const normalizeText = (value) =>
  Array.isArray(value) ? value.join(", ") : String(value || "");

export default function JobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const res = await jobsAPI.getAll({ limit: 50, page: 1 });
      setJobs(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const departments = useMemo(
    () => [...new Set(jobs.map((job) => job.department).filter(Boolean))],
    [jobs],
  );

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      !searchTerm ||
      `${job.title} ${job.department} ${job.location}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
    const matchesStatus = !filterStatus || job.status === filterStatus;
    const matchesDepartment =
      !departmentFilter || job.department === departmentFilter;
    return matchesSearch && matchesStatus && matchesDepartment;
  });

  const validateJob = () => {
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = "Job title is required";
    if (!form.department.trim())
      nextErrors.department = "Department is required";
    if (!form.requiredSkills.trim())
      nextErrors.requiredSkills = "Required skills are required";
    if (!form.description.trim())
      nextErrors.description = "Job description is required";
    if (!form.status) nextErrors.status = "Status is required";
    if (
      Number(form.minExperience) > Number(form.maxExperience) &&
      Number(form.maxExperience) > 0
    ) {
      nextErrors.maxExperience =
        "Maximum experience must be greater than or equal to minimum experience";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateJob()) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        requiredSkills: form.requiredSkills
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        responsibilities: form.responsibilities
          .split(/\n|,/)
          .map((v) => v.trim())
          .filter(Boolean),
        requirements: form.requirements
          .split(/\n|,/)
          .map((v) => v.trim())
          .filter(Boolean),
        benefits: form.benefits
          .split(/\n|,/)
          .map((v) => v.trim())
          .filter(Boolean),
        minExperience: Number(form.minExperience || 0),
        maxExperience: Number(form.maxExperience || 0),
        salaryMin: Number(form.salaryMin || 0),
        salaryMax: Number(form.salaryMax || 0),
      };

      if (editingJobId) {
        await jobsAPI.update(editingJobId, payload);
        toast.success("Job updated");
      } else {
        await jobsAPI.create(payload);
        toast.success("Job created");
      }
      setModalOpen(false);
      setForm(emptyForm);
      setEditingJobId(null);
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save job");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (job) => {
    setEditingJobId(job._id);
    setForm({
      title: job.title || "",
      department: job.department || "",
      location: job.location || "",
      employmentType: job.employmentType || "Full Time",
      minExperience: job.minExperience ?? 0,
      maxExperience: job.maxExperience ?? 0,
      salaryMin: job.salaryMin ?? "",
      salaryMax: job.salaryMax ?? "",
      requiredSkills: normalizeText(job.requiredSkills),
      education: job.education || "",
      description: job.description || "",
      responsibilities: normalizeText(job.responsibilities),
      requirements: normalizeText(job.requirements),
      benefits: normalizeText(job.benefits),
      applicationDeadline: job.applicationDeadline
        ? new Date(job.applicationDeadline).toISOString().slice(0, 10)
        : "",
      status: job.status || "draft",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleDelete = async (jobId) => {
    if (
      !window.confirm("Delete this job opening? This action cannot be undone.")
    )
      return;
    try {
      await jobsAPI.delete(jobId);
      toast.success("Job deleted");
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Job Openings</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage job openings and recruitment requirements
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditingJobId(null);
            setForm(emptyForm);
            setErrors({});
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" /> Create Job
        </button>
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="input pl-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search jobs"
            />
          </div>
          <div className="flex gap-3 flex-wrap">
            <select
              className="input w-auto"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All Status</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status
                    .replace("_", " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </select>
            <select
              className="input w-auto"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-700">No jobs found</h3>
          <p className="text-gray-500 text-sm mt-1">
            Create a new opening to start hiring.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredJobs.map((job) => (
            <div key={job._id} className="card p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-primary-600 font-semibold">
                    {job.department}
                  </p>
                  <h3 className="text-lg font-semibold text-gray-900 mt-1">
                    {job.title}
                  </h3>
                </div>
                <span
                  className={`badge ${job.status === "open" ? "bg-green-100 text-green-700" : job.status === "closed" ? "bg-red-100 text-red-700" : job.status === "draft" ? "bg-gray-200 text-gray-700" : "bg-yellow-100 text-yellow-700"}`}
                >
                  {job.status.replace("_", " ")}
                </span>
              </div>

              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-gray-400" />{" "}
                  {job.department}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-400" />{" "}
                  {job.location || "Remote"}
                </div>
                <div className="flex items-center gap-2">
                  <Clock3 className="w-4 h-4 text-gray-400" />{" "}
                  {job.employmentType}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
                <div className="bg-gray-50 rounded-lg p-2">
                  <div className="text-gray-400">Experience</div>
                  <div className="font-semibold text-gray-700">
                    {job.minExperience || 0} -{" "}
                    {job.maxExperience || job.minExperience || 0} yrs
                  </div>
                </div>
                <div className="bg-gray-50 rounded-lg p-2">
                  <div className="text-gray-400">Salary</div>
                  <div className="font-semibold text-gray-700">
                    {formatCurrency(job.salaryMin)} -{" "}
                    {formatCurrency(job.salaryMax)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Applicants</span>
                  <span className="font-medium text-gray-800">
                    {job.applicantsCount || 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Skills</span>
                  <span className="text-gray-800 text-right">
                    {(job.requiredSkills || []).slice(0, 3).join(", ") || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Created</span>
                  <span className="text-gray-800">
                    {new Date(job.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div className="mt-auto flex gap-2 pt-2 border-t border-gray-100">
                <Link
                  to={`/jobs/${job._id}`}
                  className="btn-secondary flex-1 justify-center"
                >
                  <Eye className="w-4 h-4" /> View Job
                </Link>
                <button
                  className="btn-secondary p-2"
                  onClick={() => handleEdit(job)}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  className="btn-secondary p-2 text-red-600 hover:bg-red-50"
                  onClick={() => handleDelete(job._id)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingJobId ? "Edit Job" : "Create Job"}
        size="xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Job Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              {errors.title && (
                <p className="text-red-500 text-xs mt-1">{errors.title}</p>
              )}
            </div>
            <div>
              <label className="label">Department</label>
              <input
                className="input"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
              />
              {errors.department && (
                <p className="text-red-500 text-xs mt-1">{errors.department}</p>
              )}
            </div>
            <div>
              <label className="label">Location</label>
              <input
                className="input"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Remote / New York"
              />
            </div>
            <div>
              <label className="label">Employment Type</label>
              <select
                className="input"
                value={form.employmentType}
                onChange={(e) =>
                  setForm({ ...form, employmentType: e.target.value })
                }
              >
                {employmentTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Min Experience</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.minExperience}
                onChange={(e) =>
                  setForm({ ...form, minExperience: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Max Experience</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.maxExperience}
                onChange={(e) =>
                  setForm({ ...form, maxExperience: e.target.value })
                }
              />
              {errors.maxExperience && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.maxExperience}
                </p>
              )}
            </div>
            <div>
              <label className="label">Salary Min</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.salaryMin}
                onChange={(e) =>
                  setForm({ ...form, salaryMin: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Salary Max</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.salaryMax}
                onChange={(e) =>
                  setForm({ ...form, salaryMax: e.target.value })
                }
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Required Skills</label>
              <input
                className="input"
                value={form.requiredSkills}
                onChange={(e) =>
                  setForm({ ...form, requiredSkills: e.target.value })
                }
                placeholder="JavaScript, React, Node.js, MongoDB"
              />
              {errors.requiredSkills && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.requiredSkills}
                </p>
              )}
            </div>
            <div className="md:col-span-2">
              <label className="label">Education</label>
              <input
                className="input"
                value={form.education}
                onChange={(e) =>
                  setForm({ ...form, education: e.target.value })
                }
                placeholder="Bachelor's degree in Computer Science"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Job Description</label>
              <textarea
                rows={4}
                className="input"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
              {errors.description && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.description}
                </p>
              )}
            </div>
            <div className="md:col-span-2">
              <label className="label">Responsibilities</label>
              <textarea
                rows={3}
                className="input"
                value={form.responsibilities}
                onChange={(e) =>
                  setForm({ ...form, responsibilities: e.target.value })
                }
                placeholder="One responsibility per line or comma separated"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Requirements</label>
              <textarea
                rows={3}
                className="input"
                value={form.requirements}
                onChange={(e) =>
                  setForm({ ...form, requirements: e.target.value })
                }
                placeholder="One requirement per line or comma separated"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label">Benefits</label>
              <textarea
                rows={3}
                className="input"
                value={form.benefits}
                onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                placeholder="One benefit per line or comma separated"
              />
            </div>
            <div>
              <label className="label">Application Deadline</label>
              <input
                type="date"
                className="input"
                value={form.applicationDeadline}
                onChange={(e) =>
                  setForm({ ...form, applicationDeadline: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status
                      .replace("_", " ")
                      .replace(/\b\w/g, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>
              {errors.status && (
                <p className="text-red-500 text-xs mt-1">{errors.status}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn-secondary"
              onClick={() => setForm({ ...form, status: "draft" })}
            >
              Save as Draft
            </button>
            <button
              className="btn-primary"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </>
              ) : editingJobId ? (
                "Update Job"
              ) : (
                "Publish Job"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
