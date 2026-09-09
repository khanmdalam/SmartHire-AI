import { useState, useEffect } from 'react';
import { reportAPI, candidateAPI } from '../api';
import Badge from '../components/common/Badge';
import { PageLoader } from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import toast from 'react-hot-toast';
import { Plus, Trash2, Eye, Loader2, ClipboardList } from 'lucide-react';

const REPORT_TYPES = ['candidate','screening','batch','analytics'];

export default function ReportsPage() {
  const [reports,  setReports]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [genOpen,  setGenOpen]  = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [current,  setCurrent]  = useState(null);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = useState({ title: '', type: 'candidate' });

  const fetchReports = async () => {
    setLoading(true);
    try { const res = await reportAPI.getAll(); setReports(res.data.data); }
    catch { toast.error('Failed to load reports'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchReports(); }, []);

  const handleGenerate = async () => {
    if (!form.title) { toast.error('Report title is required'); return; }
    setGenerating(true);
    try {
      await reportAPI.generate({ title: form.title, type: form.type });
      toast.success('Report generated');
      setGenOpen(false);
      setForm({ title: '', type: 'candidate' });
      fetchReports();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleView = async (id) => {
    try {
      const res = await reportAPI.getOne(id);
      setCurrent(res.data.data);
      setViewOpen(true);
    } catch { toast.error('Failed to load report'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this report?')) return;
    try {
      await reportAPI.delete(id);
      toast.success('Report deleted');
      fetchReports();
    } catch { toast.error('Delete failed'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-500 mt-0.5">{reports.length} reports</p>
        </div>
        <button onClick={() => setGenOpen(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Generate Report
        </button>
      </div>

      <div className="card overflow-hidden">
        {loading ? <PageLoader /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {['Title','Type','Status','Records','Created By','Date','Actions'].map(h => (
                    <th key={h} className="table-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <ClipboardList className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                      <p className="text-gray-400 text-sm">No reports yet. Generate your first report.</p>
                    </td>
                  </tr>
                ) : reports.map(r => (
                  <tr key={r._id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-cell font-medium text-gray-900">{r.title}</td>
                    <td className="table-cell">
                      <span className="badge bg-indigo-100 text-indigo-700 capitalize">{r.type}</span>
                    </td>
                    <td className="table-cell">
                      <span className={`badge ${r.status==='ready'?'bg-green-100 text-green-800':r.status==='error'?'bg-red-100 text-red-700':'bg-yellow-100 text-yellow-700'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="table-cell text-gray-500">{Array.isArray(r.data) ? r.data.length : '—'}</td>
                    <td className="table-cell text-gray-500">{r.createdBy?.name || '—'}</td>
                    <td className="table-cell text-xs text-gray-400">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="table-cell">
                      <div className="flex gap-1">
                        <button onClick={() => handleView(r._id)} className="p-1.5 rounded hover:bg-blue-50 text-blue-600">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(r._id)} className="p-1.5 rounded hover:bg-red-50 text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Modal */}
      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate Report" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Report Title</label>
            <input className="input" value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))} placeholder="e.g. Weekly Candidate Summary" />
          </div>
          <div>
            <label className="label">Report Type</label>
            <select className="input" value={form.type} onChange={e => setForm(f=>({...f,type:e.target.value}))}>
              {REPORT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setGenOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleGenerate} disabled={generating}>
              {generating ? <><Loader2 className="w-4 h-4 animate-spin" />Generating…</> : 'Generate'}
            </button>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title={current?.title} size="xl">
        {current && (
          <div className="space-y-5">
            {/* Summary */}
            {current.summary && Object.keys(current.summary).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(current.summary).map(([k,v]) => (
                  <div key={k} className="bg-gray-50 rounded-lg p-3 text-center">
                    <p className="text-lg font-bold text-gray-900">{v}</p>
                    <p className="text-xs text-gray-500 capitalize">{k.replace(/([A-Z])/g,' $1').trim()}</p>
                  </div>
                ))}
              </div>
            )}
            {/* Data table */}
            {Array.isArray(current.data) && current.data.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {Object.keys(current.data[0]).filter(k=>k!=='_id'&&k!=='__v').map(k => (
                        <th key={k} className="table-head capitalize">{k.replace(/([A-Z])/g,' $1').trim()}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {current.data.slice(0,50).map((row, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        {Object.entries(row).filter(([k])=>k!=='_id'&&k!=='__v').map(([k,v]) => (
                          <td key={k} className="table-cell">
                            {v instanceof Date || (typeof v==='string' && /^\d{4}-\d{2}/.test(v))
                              ? new Date(v).toLocaleDateString()
                              : typeof v === 'number' ? v
                              : String(v||'—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {current.data.length > 50 && <p className="text-xs text-gray-400 mt-2 text-center">Showing first 50 of {current.data.length} records</p>}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
