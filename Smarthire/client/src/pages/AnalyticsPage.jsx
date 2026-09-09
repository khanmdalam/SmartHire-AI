import { useState, useEffect } from 'react';
import { analyticsAPI } from '../api';
import { PageLoader } from '../components/common/Spinner';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Legend
} from 'recharts';

const COLORS = ['#3b82f6','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899'];

export default function AnalyticsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [skills,    setSkills]    = useState([]);
  const [pipeline,  setPipeline]  = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getDashboard(),
      analyticsAPI.getSkills(),
      analyticsAPI.getPipeline(),
    ]).then(([d, s, p]) => {
      setDashboard(d.data.data);
      setSkills(s.data.data.slice(0, 15));
      setPipeline(p.data.data);
    }).catch(console.error)
    .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const catData = Object.entries(dashboard?.categoryDistribution || {}).map(([k, v]) => ({
    name: k.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase()),
    value: v,
  }));

  const statusData = Object.entries(dashboard?.statusDistribution || {}).map(([k, v]) => ({
    name: k.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase()),
    value: v,
  }));

  const monthlyData = (dashboard?.monthlyTrend || []).map(m => ({
    name: `${m._id.year}-${String(m._id.month).padStart(2,'0')}`,
    count: m.count,
    avgScore: Math.round(m.avgScore || 0),
  }));

  const scoreRanges = (dashboard?.scoreDistribution || []).map(b => ({
    range: b._id === 'other' ? '80-100' : `${b._id}-${b._id+19}`,
    count: b.count,
  }));

  const topSkillsChart = skills.slice(0, 10).map(s => ({ name: s.name, count: s.count }));

  const pipelineChart = pipeline.map(p => ({
    status: p.status?.replace(/_/g,' ') || p.status,
    count:  p.count,
    avgScore: p.avgScore,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Hiring pipeline insights and trends</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Candidates', value: dashboard?.overview?.totalCandidates ?? 0, color: 'text-blue-600' },
          { label: 'Total Resumes',    value: dashboard?.overview?.totalResumes    ?? 0, color: 'text-indigo-600' },
          { label: 'Average Score',    value: `${dashboard?.overview?.avgScore ?? 0}%`, color: 'text-green-600' },
          { label: 'Hired',            value: dashboard?.overview?.hired          ?? 0, color: 'text-emerald-600' },
        ].map(k => (
          <div key={k.label} className="card p-5">
            <p className="text-sm text-gray-500">{k.label}</p>
            <p className={`text-3xl font-bold mt-1 ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly trend */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Monthly Upload Trend</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#3b82f6" radius={[4,4,0,0]} name="Resumes" />
              <Bar dataKey="avgScore" fill="#22c55e" radius={[4,4,0,0]} name="Avg Score" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category pie */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Category Distribution</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={catData} cx="50%" cy="50%" innerRadius={60} outerRadius={90}
                dataKey="value" paddingAngle={3}
                label={({ name, percent }) => `${(percent*100).toFixed(0)}%`}>
                {catData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Score distribution */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Score Distribution</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={scoreRanges}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" name="Candidates" radius={[4,4,0,0]}>
                {scoreRanges.map((entry, i) => {
                  const lower = parseInt(entry.range);
                  const color = lower >= 80 ? '#22c55e' : lower >= 60 ? '#3b82f6' : lower >= 40 ? '#f59e0b' : '#ef4444';
                  return <Cell key={i} fill={color} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pipeline status */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Hiring Pipeline Status</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={pipelineChart} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="status" tick={{ fontSize: 11 }} width={80} />
              <Tooltip />
              <Bar dataKey="count" fill="#8b5cf6" radius={[0,4,4,0]} name="Candidates" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top skills */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-semibold text-gray-800 mb-4">Top 10 Skills in Candidate Pool</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={topSkillsChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-35} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#06b6d4" radius={[4,4,0,0]} name="Candidates with skill" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
