import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { candidateAPI, screeningAPI } from "../api";
import Badge from "../components/common/Badge";
import { ScoreRing, ScoreBar } from "../components/common/ScoreRing";
import { PageLoader } from "../components/common/Spinner";
import Modal from "../components/common/Modal";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Briefcase,
  GraduationCap,
  Award,
  Code2,
  Search,
  Edit3,
  CheckCircle2,
  XCircle,
} from "lucide-react";

const STATUSES = [
  "new",
  "in_review",
  "shortlisted",
  "interviewed",
  "hired",
  "rejected",
];

export default function CandidateDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [screenOpen, setScreenOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [screenForm, setScreenForm] = useState({
    jobTitle: "",
    jobDescription: "",
    minExperience: 0,
    requiredSkills: "",
    minScore: 60,
  });
  const [screening, setScreening] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    candidateAPI
      .getOne(id)
      .then((res) => {
        setCandidate(res.data.data);
        setEditForm({
          status: res.data.data.status,
          notes: res.data.data.notes || "",
          appliedFor: res.data.data.appliedFor || "",
        });
      })
      .catch(() => toast.error("Candidate not found"))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await candidateAPI.update(id, editForm);
      setCandidate(res.data.data);
      setEditOpen(false);
      toast.success("Candidate updated");
    } catch {
      toast.error("Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleScreen = async () => {
    setScreening(true);
    try {
      const payload = {
        ...screenForm,
        requiredSkills: screenForm.requiredSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        minExperience: Number(screenForm.minExperience),
        minScore: Number(screenForm.minScore),
      };
      const res = await screeningAPI.screen(id, payload);
      setCandidate(res.data.data);
      setScreenOpen(false);
      toast.success("Screening complete");
    } catch {
      toast.error("Screening failed");
    } finally {
      setScreening(false);
    }
  };

  if (loading) return <PageLoader />;
  if (!candidate)
    return (
      <div className="text-center py-20 text-gray-400">Candidate not found</div>
    );

  const r = candidate.latestResume;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {candidate.fullName}
            </h1>
            <p className="text-gray-500 text-sm">
              {candidate.email} {candidate.phone && `· ${candidate.phone}`}
            </p>
            {candidate.currentTitle && (
              <p className="text-gray-400 text-xs mt-0.5">
                {candidate.currentTitle}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setScreenOpen(true)} className="btn-secondary">
            <Search className="w-4 h-4" /> Screen
          </button>
          <button onClick={() => setEditOpen(true)} className="btn-primary">
            <Edit3 className="w-4 h-4" /> Edit
          </button>
        </div>
      </div>

      {/* Top cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <ScoreRing score={candidate.overallScore} size="lg" />
          <div>
            <p className="text-sm text-gray-500">Overall Score</p>
            <Badge value={candidate.category} className="mt-1" />
          </div>
        </div>
        <div className="card p-5">
          <p className="text-xs text-gray-400 mb-3 font-medium uppercase tracking-wide">
            Score Breakdown
          </p>
          <div className="space-y-2">
            <ScoreBar
              label="Skills"
              score={r?.skillScore || 0}
              color="bg-blue-500"
            />
            <ScoreBar
              label="Experience"
              score={r?.experienceScore || 0}
              color="bg-green-500"
            />
            <ScoreBar
              label="Education"
              score={r?.educationScore || 0}
              color="bg-purple-500"
            />
            <ScoreBar
              label="ATS"
              score={r?.atsScore || 0}
              color="bg-yellow-500"
            />
          </div>
        </div>
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Status</span>
            <Badge value={candidate.status} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Screening</span>
            <Badge value={candidate.screeningResult?.status || "pending"} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Applied For</span>
            <span className="text-sm font-medium text-gray-700">
              {candidate.appliedFor || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">AI Match</span>
            <span className="text-sm font-medium text-gray-700">
              {candidate.jobMatch?.score || candidate.overallScore || 0}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Experience</span>
            <span className="text-sm font-medium text-gray-700">
              {r?.totalExperienceYears || 0} yrs
            </span>
          </div>
        </div>
      </div>

      {candidate.jobMatch && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-3">
            Job Match Summary
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400 mb-1">Applied Job</p>
              <p className="font-medium text-gray-900">
                {candidate.jobMatch.jobTitle || candidate.appliedFor || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">AI Match Score</p>
              <p className="font-medium text-gray-900">
                {candidate.jobMatch.score || 0}%
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">Matched Skills</p>
              <p className="text-sm text-gray-700">
                {(candidate.jobMatch.matchedSkills || []).join(", ") || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">Missing Skills</p>
              <p className="text-sm text-gray-700">
                {(candidate.jobMatch.missingSkills || []).join(", ") || "—"}
              </p>
            </div>
          </div>
          <div className="mt-3">
            <span className="badge bg-green-100 text-green-700">
              {candidate.jobMatch.recommendation || "Not evaluated"}
            </span>
          </div>
        </div>
      )}

      {/* Screening result */}
      {candidate.screeningResult?.checkedAt && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Search className="w-4 h-4" /> Screening Result
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400 mb-2">Criteria Matched</p>
              <ul className="space-y-1">
                {(candidate.screeningResult.criteriaMatched || []).map(
                  (c, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 text-sm text-green-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      {c}
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-2">Criteria Missed</p>
              <ul className="space-y-1">
                {(candidate.screeningResult.criteriaMissed || []).map(
                  (c, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 text-sm text-red-600"
                    >
                      <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      {c}
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Skills */}
      {r?.skills?.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Code2 className="w-4 h-4" /> Skills
          </h3>
          <div className="flex flex-wrap gap-2">
            {r.skills.map((s, i) => (
              <span
                key={i}
                className="px-3 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-full border border-blue-100"
              >
                {s.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      {r?.experience?.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Briefcase className="w-4 h-4" /> Experience
          </h3>
          <div className="space-y-4">
            {r.experience.map((e, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-2 h-2 rounded-full bg-primary-500 mt-2 flex-shrink-0" />
                <div>
                  <p className="font-medium text-gray-800">
                    {e.title || "Role"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {e.company}{" "}
                    {e.startDate &&
                      `· ${e.startDate} – ${e.isCurrent ? "Present" : e.endDate || ""}`}
                  </p>
                  {e.description && (
                    <p className="text-xs text-gray-400 mt-1 line-clamp-2">
                      {e.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Education */}
      {r?.education?.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <GraduationCap className="w-4 h-4" /> Education
          </h3>
          <div className="space-y-3">
            {r.education.map((e, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-2 h-2 rounded-full bg-purple-500 mt-2 flex-shrink-0" />
                <div>
                  <p className="font-medium text-gray-800">
                    {e.degree} {e.fieldOfStudy && `in ${e.fieldOfStudy}`}
                  </p>
                  <p className="text-sm text-gray-500">
                    {e.institution} {e.endYear && `· ${e.endYear}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Certifications */}
      {r?.certifications?.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Award className="w-4 h-4" /> Certifications
          </h3>
          <div className="space-y-2">
            {r.certifications.map((c, i) => (
              <div
                key={i}
                className="flex items-center gap-2 text-sm text-gray-700"
              >
                <Award className="w-3.5 h-3.5 text-yellow-500 flex-shrink-0" />
                <span>{c.name}</span>
                {c.issuer && (
                  <span className="text-gray-400">· {c.issuer}</span>
                )}
                {c.year && <span className="text-gray-400">· {c.year}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Candidate"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={editForm.status}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, status: e.target.value }))
              }
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Applied For</label>
            <input
              className="input"
              value={editForm.appliedFor}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, appliedFor: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea
              className="input"
              rows={3}
              value={editForm.notes}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, notes: e.target.value }))
              }
            />
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button
              className="btn-secondary"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Screen Modal */}
      <Modal
        open={screenOpen}
        onClose={() => setScreenOpen(false)}
        title="Screen Candidate"
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Job Title</label>
              <input
                className="input"
                value={screenForm.jobTitle}
                onChange={(e) =>
                  setScreenForm((f) => ({ ...f, jobTitle: e.target.value }))
                }
                placeholder="e.g. Senior Developer"
              />
            </div>
            <div>
              <label className="label">Min Experience (years)</label>
              <input
                type="number"
                className="input"
                min={0}
                value={screenForm.minExperience}
                onChange={(e) =>
                  setScreenForm((f) => ({
                    ...f,
                    minExperience: e.target.value,
                  }))
                }
              />
            </div>
          </div>
          <div>
            <label className="label">Required Skills (comma separated)</label>
            <input
              className="input"
              value={screenForm.requiredSkills}
              onChange={(e) =>
                setScreenForm((f) => ({ ...f, requiredSkills: e.target.value }))
              }
              placeholder="React, Node.js, PostgreSQL"
            />
          </div>
          <div>
            <label className="label">Job Description</label>
            <textarea
              className="input"
              rows={3}
              value={screenForm.jobDescription}
              onChange={(e) =>
                setScreenForm((f) => ({ ...f, jobDescription: e.target.value }))
              }
              placeholder="Paste job description…"
            />
          </div>
          <div>
            <label className="label">Min Score ({screenForm.minScore})</label>
            <input
              type="range"
              min={0}
              max={100}
              className="w-full"
              value={screenForm.minScore}
              onChange={(e) =>
                setScreenForm((f) => ({ ...f, minScore: e.target.value }))
              }
            />
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button
              className="btn-secondary"
              onClick={() => setScreenOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleScreen}
              disabled={screening}
            >
              {screening ? "Screening…" : "Run Screen"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
