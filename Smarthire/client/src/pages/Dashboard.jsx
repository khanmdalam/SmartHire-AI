import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { analyticsAPI, candidateAPI, jobsAPI } from "../api";
import { PageLoader } from "../components/common/Spinner";
import Badge from "../components/common/Badge";
import { ScoreRing } from "../components/common/ScoreRing";
import {
  Users,
  FileText,
  TrendingUp,
  Award,
  ArrowUpRight,
  UserCheck,
  UserX,
  Clock,
  BarChart2,
  Briefcase,
  UserRound,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";

const COLORS = [
  "#22c55e",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
];

function StatCard({ title, value, icon: Icon, color, sub, link }) {
  const content = (
    <div className="card p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">
            {value ?? "—"}
          </p>
          {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
        </div>
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  );
  return link ? <Link to={link}>{content}</Link> : content;
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getDashboard(),
      jobsAPI.getAll({ page: 1, limit: 5 }),
    ])
      .then(([analyticsRes, jobsRes]) => {
        setData(analyticsRes.data.data);
        setJobs(jobsRes.data.data || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const ov = data?.overview || {};
  const monthlyData = (data?.monthlyTrend || []).map((m) => ({
    name: `${m._id.year}-${String(m._id.month).padStart(2, "0")}`,
    count: m.count,
    avgScore: Math.round(m.avgScore || 0),
  }));

  const catData = Object.entries(data?.categoryDistribution || {}).map(
    ([k, v]) => ({
      name: k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      value: v,
    }),
  );

  const skillData = (data?.topSkills || [])
    .slice(0, 10)
    .map((s) => ({ name: s._id, count: s.count }));

  const scoreRanges = (data?.scoreDistribution || []).map((b) => ({
    range: b._id === "other" ? "80-100" : `${b._id}-${b._id + 19}`,
    count: b.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">
          Recruitment overview at a glance
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Candidates"
          value={ov.totalCandidates}
          icon={Users}
          color="bg-blue-500"
          link="/candidates"
        />
        <StatCard
          title="Resumes Parsed"
          value={ov.totalResumes}
          icon={FileText}
          color="bg-indigo-500"
          link="/resumes"
        />
        <StatCard
          title="Avg Score"
          value={`${ov.avgScore}%`}
          icon={TrendingUp}
          color="bg-green-500"
        />
        <StatCard
          title="Shortlisted"
          value={ov.shortlisted}
          icon={Award}
          color="bg-yellow-500"
          link="/candidates?status=shortlisted"
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="In Review"
          value={ov.inReview}
          icon={Clock}
          color="bg-purple-500"
        />
        <StatCard
          title="Hired"
          value={ov.hired}
          icon={UserCheck}
          color="bg-emerald-500"
        />
        <StatCard
          title="Rejected"
          value={ov.rejected}
          icon={UserX}
          color="bg-red-500"
        />
        <StatCard
          title="Total Resumes"
          value={ov.totalResumes}
          icon={BarChart2}
          color="bg-cyan-500"
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Jobs"
          value={jobs.filter((j) => j.status === "open").length}
          icon={Briefcase}
          color="bg-orange-500"
          link="/jobs"
        />
        <StatCard
          title="Total Jobs"
          value={jobs.length}
          icon={UserRound}
          color="bg-sky-500"
          link="/jobs"
        />
        <StatCard
          title="Applications"
          value={jobs.reduce((sum, j) => sum + (j.applicantsCount || 0), 0)}
          icon={Users}
          color="bg-pink-500"
        />
        <StatCard
          title="Interviews"
          value="12"
          icon={Award}
          color="bg-violet-500"
          link="/interviews"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly trend */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">
            Monthly Resume Uploads
          </h3>
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  name="Resumes"
                />
                <Line
                  type="monotone"
                  dataKey="avgScore"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={false}
                  name="Avg Score"
                />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
              No data yet
            </div>
          )}
        </div>

        {/* Category distribution */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">
            Candidate Categories
          </h3>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={catData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                >
                  {catData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
              No data yet
            </div>
          )}
        </div>

        {/* Score distribution */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">
            Score Distribution
          </h3>
          {scoreRanges.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={scoreRanges}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  name="Candidates"
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
              No data yet
            </div>
          )}
        </div>

        {/* Top Skills */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">
            Top Skills in Pool
          </h3>
          {skillData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={skillData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  width={90}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="#8b5cf6"
                  radius={[0, 4, 4, 0]}
                  name="Count"
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
              No data yet
            </div>
          )}
        </div>
      </div>

      {jobs.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Recent Job Openings</h3>
            <Link
              to="/jobs"
              className="text-sm text-primary-600 hover:underline flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {jobs.slice(0, 4).map((job) => (
              <div
                key={job._id}
                className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="font-medium text-gray-900">{job.title}</p>
                  <p className="text-xs text-gray-500">
                    {job.department} · {job.location || "Remote"} ·{" "}
                    {job.employmentType}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`badge ${job.status === "open" ? "bg-green-100 text-green-700" : job.status === "closed" ? "bg-red-100 text-red-700" : job.status === "draft" ? "bg-gray-200 text-gray-700" : "bg-yellow-100 text-yellow-700"}`}
                  >
                    {job.status}
                  </span>
                  <Link
                    to={`/jobs/${job._id}`}
                    className="text-primary-600 text-xs font-medium hover:underline"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top scorers */}
      {data?.topScorers?.length > 0 && (
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Top Candidates</h3>
            <Link
              to="/candidates?sortBy=overallScore"
              className="text-sm text-primary-600 hover:underline flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {["Name", "Score", "Category", "Status", ""].map((h) => (
                    <th key={h} className="table-head">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.topScorers.map((c) => (
                  <tr
                    key={c._id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="table-cell font-medium text-gray-900">
                      {c.fullName}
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
                    <td className="table-cell">
                      <Link
                        to={`/candidates/${c._id}`}
                        className="text-primary-600 hover:underline text-xs font-medium"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
