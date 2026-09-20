import { useState, useEffect } from "react";
import { candidateAPI, screeningAPI, jobsAPI } from "../api";
import Badge from "../components/common/Badge";
import { ScoreRing } from "../components/common/ScoreRing";
import { PageLoader } from "../components/common/Spinner";
import toast from "react-hot-toast";
import {
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Zap,
  FileDown,
} from "lucide-react";

export default function ScreeningPage() {
  const [candidates, setCandidates] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState("");
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);

  const [form, setForm] = useState({
    jobTitle: "",
    jobDescription: "",
    minExperience: 0,
    requiredSkills: "",
    minScore: 60,
  });

  useEffect(() => {
    Promise.all([
      candidateAPI.getAll({ limit: 100 }),
      screeningAPI.getTemplates(),
      jobsAPI.getAll({ limit: 200 }),
    ])
      .then(([c, t, j]) => {
        setCandidates(c.data.data);
        setTemplates(t.data.data);
        setJobs(j.data.data || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const applyTemplate = (tpl) => {
    setSelectedJob("");
    setForm({
      jobTitle: tpl.jobTitle,
      jobDescription: "",
      minExperience: tpl.minExperience,
      requiredSkills: tpl.requiredSkills.join(", "),
      minScore: tpl.minScore,
    });
    toast.success(`Template "${tpl.name}" applied`);
  };

  const handleJobChange = (jobId) => {
    setSelectedJob(jobId);
    const job = jobs.find((j) => j._id === jobId);
    if (!job) return;
    setForm({
      jobTitle: job.title,
      jobDescription: job.description,
      minExperience: Number(job.minExperience || 0),
      requiredSkills: (job.requiredSkills || []).join(", "),
      minScore: 60,
    });
    toast.success(`Loaded job profile: ${job.title}`);
  };

  const toggleAll = () =>
    setSelected((s) =>
      s.length === candidates.length ? [] : candidates.map((c) => c._id),
    );

  const runBatch = async () => {
    if (!selected.length) {
      toast.error("Select at least one candidate");
      return;
    }
    setRunning(true);
    setResults(null);
    try {
      const payload = {
        candidateIds: selected,
        jobTitle: form.jobTitle,
        jobDescription: form.jobDescription,
        minExperience: Number(form.minExperience),
        minScore: Number(form.minScore),
        requiredSkills: form.requiredSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        jobProfileId: selectedJob || undefined,
      };
      const res = await screeningAPI.batchScreen(payload);
      setResults(res.data);
      toast.success(`Screened ${res.data.data.length} candidates`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Screening failed");
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">AI Screening</h1>
        <p className="text-sm text-gray-500 mt-1">
          Define criteria and screen multiple candidates at once
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Criteria panel */}
        <div className="lg:col-span-1 space-y-5">
          {/* Templates */}
          <div className="card p-5">
            <p className="text-sm font-semibold text-gray-700 mb-3">
              Job Profile
            </p>
            <select
              className="input mb-3"
              value={selectedJob}
              onChange={(e) => handleJobChange(e.target.value)}
            >
              <option value="">Select a job profile</option>
              {jobs.map((job) => (
                <option key={job._id} value={job._id}>
                  {job.title}
                </option>
              ))}
            </select>
            <p className="text-sm font-semibold text-gray-700 mb-3">
              Quick Templates
            </p>
            <div className="space-y-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplate(t)}
                  className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-primary-50 hover:text-primary-700 border border-gray-200 transition-colors font-medium"
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          {/* Criteria form */}
          <div className="card p-5 space-y-4">
            <p className="text-sm font-semibold text-gray-700">
              Screening Criteria
            </p>
            <div>
              <label className="label">Job Title</label>
              <input
                className="input"
                value={form.jobTitle}
                onChange={(e) =>
                  setForm((f) => ({ ...f, jobTitle: e.target.value }))
                }
                placeholder="e.g. Backend Engineer"
              />
            </div>
            <div>
              <label className="label">Required Skills (comma separated)</label>
              <input
                className="input"
                value={form.requiredSkills}
                onChange={(e) =>
                  setForm((f) => ({ ...f, requiredSkills: e.target.value }))
                }
                placeholder="React, Node.js, MongoDB"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Min Exp (yrs)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.minExperience}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, minExperience: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="label">Min Score</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="input"
                  value={form.minScore}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, minScore: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">Job Description (optional)</label>
              <textarea
                className="input"
                rows={3}
                value={form.jobDescription}
                onChange={(e) =>
                  setForm((f) => ({ ...f, jobDescription: e.target.value }))
                }
                placeholder="Paste job description…"
              />
            </div>
            <button
              onClick={runBatch}
              disabled={running || !selected.length}
              className="btn-primary w-full justify-center"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Screening{" "}
                  {selected.length}…
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" /> Screen{" "}
                  {selected.length || "Selected"} Candidates
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right panel */}
        <div className="lg:col-span-2 space-y-5">
          {/* Results */}
          {results && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <p className="font-semibold text-gray-800">Screening Results</p>
                <div className="flex gap-3 text-sm">
                  <span className="text-green-600 font-medium">
                    ✓ {results.summary.passed} passed
                  </span>
                  <span className="text-yellow-600 font-medium">
                    ~ {results.summary.maybe} maybe
                  </span>
                  <span className="text-red-500 font-medium">
                    ✗ {results.summary.failed} failed
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {[
                        "Candidate",
                        "Score",
                        "Result",
                        "Matched",
                        "Missed",
                      ].map((h) => (
                        <th key={h} className="table-head">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {results.data.map((r) => (
                      <tr key={r.candidateId} className="hover:bg-gray-50">
                        <td className="table-cell font-medium">
                          {r.fullName}
                          <div className="text-xs text-gray-400">{r.email}</div>
                        </td>
                        <td className="table-cell">
                          <ScoreRing score={r.score} size="sm" />
                        </td>
                        <td className="table-cell">
                          <span
                            className={`badge ${r.status === "passed" ? "bg-green-100 text-green-800" : r.status === "maybe" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="table-cell">
                          <div className="flex flex-wrap gap-1">
                            {(r.criteriaMatched || []).map((c, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-0.5 text-xs text-green-700"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                {c.replace("Skill: ", "")}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="table-cell">
                          <div className="flex flex-wrap gap-1">
                            {(r.criteriaMissed || []).map((c, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-0.5 text-xs text-red-600"
                              >
                                <XCircle className="w-3 h-3" />
                                {c.replace("Missing skill: ", "")}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Candidate selection table */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <p className="font-semibold text-gray-800">
                Select Candidates to Screen
              </p>
              <button
                onClick={toggleAll}
                className="text-xs text-primary-600 hover:underline font-medium"
              >
                {selected.length === candidates.length
                  ? "Deselect All"
                  : "Select All"}
              </button>
            </div>
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 z-10">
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
                    {["Candidate", "Score", "Status", "Screen Status"].map(
                      (h) => (
                        <th key={h} className="table-head">
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {candidates.map((c) => (
                    <tr
                      key={c._id}
                      className={`hover:bg-gray-50 transition-colors ${selected.includes(c._id) ? "bg-primary-50/40" : ""}`}
                    >
                      <td className="table-cell">
                        <input
                          type="checkbox"
                          checked={selected.includes(c._id)}
                          onChange={() =>
                            setSelected((s) =>
                              s.includes(c._id)
                                ? s.filter((x) => x !== c._id)
                                : [...s, c._id],
                            )
                          }
                          className="rounded"
                        />
                      </td>
                      <td className="table-cell">
                        <p className="font-medium text-sm">{c.fullName}</p>
                        <p className="text-xs text-gray-400">{c.email}</p>
                      </td>
                      <td className="table-cell">
                        <ScoreRing score={c.overallScore} size="sm" />
                      </td>
                      <td className="table-cell">
                        <Badge value={c.status} />
                      </td>
                      <td className="table-cell">
                        <Badge value={c.screeningResult?.status || "pending"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
