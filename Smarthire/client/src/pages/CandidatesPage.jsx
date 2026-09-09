import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { candidateAPI } from '../api';
import Badge from '../components/common/Badge';
import { ScoreRing } from '../components/common/ScoreRing';
import Pagination from '../components/common/Pagination';
import { PageLoader } from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import toast from 'react-hot-toast';
import { Search, Filter, Trash2, Eye, CheckSquare, RefreshCw } from 'lucide-react';

const STATUSES   = ['','new','in_review','shortlisted','interviewed','hired','rejected'];
const CATEGORIES = ['','highly_recommended','recommended','maybe','not_recommended'];

export default function CandidatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [candidates, setCandidates] = useState([]);
  const [pagination, setPagination] = useState({ page:1, pages:1, total:0, limit:10 });
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState([]);
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('shortlisted');

  const search   = searchParams.get('search')   || '';
  const status   = searchParams.get('status')   || '';
  const category = searchParams.get('category') || '';
  const page     = parseInt(searchParams.get('page')) || 1;
  const sortBy   = searchParams.get('sortBy') || 'createdAt';

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await candidateAPI.getAll({ search, status, category, page, limit: 10, sortBy, order: sortBy === 'overallScore' ? 'desc' : 'desc' });
      setCandidates(res.data.data);
      setPagination(res.data.pagination);
    } catch { toast.error('Failed to load candidates'); }
    finally   { setLoading(false); }
  }, [search, status, category, page, sortBy]);

  useEffect(() => { fetchCandidates(); }, [fetchCandidates]);

  const setParam = (key, val) => {
    const p = new URLSearchParams(searchParams);
    if (val) p.set(key, val); else p.delete(key);
    p.delete('page');
    setSearchParams(p);
  };

  const toggleSelect = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  const toggleAll    = () => setSelected(s => s.length === candidates.length ? [] : candidates.map(c => c._id));

  const handleBulkUpdate = async () => {
    try {
      await candidateAPI.bulkStatus({ ids: selected, status: bulkStatus });
      toast.success(`${selected.length} candidates updated`);
      setSelected([]);
      setBulkModal(false);
      fetchCandidates();
    } catch { toast.error('Bulk update failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this candidate?')) return;
    try {
      await candidateAPI.delete(id);
      toast.success('Candidate deleted');
      fetchCandidates();
    } catch { toast.error('Delete failed'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Candidates</h1>
          <p className="text-sm text-gray-500 mt-0.5">{pagination.total} total candidates</p>
        </div>
        <div className="flex gap-2">
          {selected.length > 0 && (
            <button onClick={() => setBulkModal(true)} className="btn-secondary">
              <CheckSquare className="w-4 h-4" /> Bulk Update ({selected.length})
            </button>
          )}
          <button onClick={fetchCandidates} className="btn-secondary">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input className="input pl-9" placeholder="Search name, email…" defaultValue={search}
            onChange={e => setParam('search', e.target.value)} />
        </div>
        <select className="input w-auto" value={status} onChange={e => setParam('status', e.target.value)}>
          {STATUSES.map(s => <option key={s} value={s}>{s ? s.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()) : 'All Status'}</option>)}
        </select>
        <select className="input w-auto" value={category} onChange={e => setParam('category', e.target.value)}>
          {CATEGORIES.map(c => <option key={c} value={c}>{c ? c.replace(/_/g,' ').replace(/\b\w/g,x=>x.toUpperCase()) : 'All Categories'}</option>)}
        </select>
        <select className="input w-auto" value={sortBy} onChange={e => setParam('sortBy', e.target.value)}>
          <option value="createdAt">Newest</option>
          <option value="overallScore">Highest Score</option>
          <option value="fullName">Name A-Z</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? <PageLoader /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-head w-10">
                      <input type="checkbox" checked={selected.length === candidates.length && candidates.length > 0}
                        onChange={toggleAll} className="rounded" />
                    </th>
                    {['Candidate','Score','Category','Status','Applied For','Actions'].map(h => (
                      <th key={h} className="table-head">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {candidates.length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center text-gray-400 text-sm">No candidates found</td></tr>
                  ) : candidates.map(c => (
                    <tr key={c._id} className="hover:bg-gray-50 transition-colors">
                      <td className="table-cell">
                        <input type="checkbox" checked={selected.includes(c._id)} onChange={() => toggleSelect(c._id)} className="rounded" />
                      </td>
                      <td className="table-cell">
                        <div>
                          <p className="font-medium text-gray-900">{c.fullName}</p>
                          <p className="text-xs text-gray-400">{c.email}</p>
                          {c.currentTitle && <p className="text-xs text-gray-400">{c.currentTitle}</p>}
                        </div>
                      </td>
                      <td className="table-cell"><ScoreRing score={c.overallScore} size="sm" /></td>
                      <td className="table-cell"><Badge value={c.category} /></td>
                      <td className="table-cell"><Badge value={c.status} /></td>
                      <td className="table-cell text-gray-500 text-xs">{c.appliedFor || '—'}</td>
                      <td className="table-cell">
                        <div className="flex gap-2">
                          <Link to={`/candidates/${c._id}`} className="p-1.5 rounded hover:bg-blue-50 text-blue-600">
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button onClick={() => handleDelete(c._id)} className="p-1.5 rounded hover:bg-red-50 text-red-500">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total}
              limit={pagination.limit} onPage={p => setParam('page', p)} />
          </>
        )}
      </div>

      {/* Bulk modal */}
      <Modal open={bulkModal} onClose={() => setBulkModal(false)} title={`Update ${selected.length} candidates`} size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">New Status</label>
            <select className="input" value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}>
              {STATUSES.filter(Boolean).map(s => (
                <option key={s} value={s}>{s.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setBulkModal(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleBulkUpdate}>Update</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
