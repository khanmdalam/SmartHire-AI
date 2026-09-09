import { useState, useEffect } from 'react';
import { adminAPI } from '../api';
import Badge from '../components/common/Badge';
import { PageLoader } from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import toast from 'react-hot-toast';
import { Plus, Trash2, Edit3, Loader2, Users, FileText, Database, Shield } from 'lucide-react';

const ROLES = ['admin','hr','recruiter'];

export default function AdminPage() {
  const [users,   setUsers]   = useState([]);
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal,   setModal]   = useState(null); // 'create' | 'edit'
  const [editing, setEditing] = useState(null);
  const [saving,  setSaving]  = useState(false);
  const [form, setForm] = useState({ name:'', email:'', password:'', role:'recruiter', isActive:true });

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [u, s] = await Promise.all([adminAPI.getUsers(), adminAPI.getStats()]);
      setUsers(u.data.data);
      setStats(s.data.data);
    } catch { toast.error('Failed to load admin data'); }
    finally   { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const openCreate = () => {
    setForm({ name:'', email:'', password:'', role:'recruiter', isActive:true });
    setEditing(null);
    setModal('create');
  };

  const openEdit = (u) => {
    setForm({ name: u.name, email: u.email, password:'', role: u.role, isActive: u.isActive });
    setEditing(u);
    setModal('edit');
  };

  const handleSave = async () => {
    if (modal === 'create' && (!form.name || !form.email || !form.password))
      return toast.error('Name, email and password are required');
    setSaving(true);
    try {
      if (modal === 'create') {
        await adminAPI.createUser(form);
        toast.success('User created');
      } else {
        const payload = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
        await adminAPI.updateUser(editing._id, payload);
        toast.success('User updated');
      }
      setModal(null);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this user?')) return;
    try {
      await adminAPI.deleteUser(id);
      toast.success('User deleted');
      fetchAll();
    } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
        <p className="text-sm text-gray-500 mt-1">Manage users and system settings</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label:'Total Users',      value: stats.users,      icon: Users,    color:'bg-purple-500' },
            { label:'Total Candidates', value: stats.candidates, icon: Shield,   color:'bg-blue-500' },
            { label:'Total Resumes',    value: stats.resumes,    icon: FileText, color:'bg-indigo-500' },
          ].map(s => (
            <div key={s.label} className="card p-5 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.color}`}>
                <s.icon className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                <p className="text-sm text-gray-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Users table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">Users ({users.length})</h2>
          <button onClick={openCreate} className="btn-primary text-sm">
            <Plus className="w-4 h-4" /> Add User
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                {['Name','Email','Role','Status','Last Login','Actions'].map(h => (
                  <th key={h} className="table-head">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map(u => (
                <tr key={u._id} className="hover:bg-gray-50 transition-colors">
                  <td className="table-cell font-medium text-gray-900">{u.name}</td>
                  <td className="table-cell text-gray-500">{u.email}</td>
                  <td className="table-cell"><Badge value={u.role} /></td>
                  <td className="table-cell"><Badge value={u.isActive ? 'active' : 'inactive'} /></td>
                  <td className="table-cell text-xs text-gray-400">
                    {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}
                  </td>
                  <td className="table-cell">
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-blue-50 text-blue-600">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(u._id)} className="p-1.5 rounded hover:bg-red-50 text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'create' ? 'Add New User' : 'Edit User'} size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input className="input" value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} placeholder="John Doe" />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" value={form.email} onChange={e => setForm(f=>({...f,email:e.target.value}))} placeholder="john@company.com" />
          </div>
          {modal === 'create' && (
            <div>
              <label className="label">Password</label>
              <input type="password" className="input" value={form.password} onChange={e => setForm(f=>({...f,password:e.target.value}))} placeholder="Min 6 characters" />
            </div>
          )}
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role} onChange={e => setForm(f=>({...f,role:e.target.value}))}>
              {ROLES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase()+r.slice(1)}</option>)}
            </select>
          </div>
          {modal === 'edit' && (
            <div className="flex items-center gap-3">
              <input type="checkbox" id="isActive" checked={form.isActive} onChange={e => setForm(f=>({...f,isActive:e.target.checked}))} className="rounded" />
              <label htmlFor="isActive" className="text-sm text-gray-700 font-medium">Active Account</label>
            </div>
          )}
          <div className="flex gap-2 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</> : (modal === 'create' ? 'Create User' : 'Save Changes')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
