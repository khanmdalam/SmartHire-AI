import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { resumeAPI } from '../api';
import toast from 'react-hot-toast';
import { Upload, FileText, X, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import clsx from 'clsx';

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED  = ['.pdf','.doc','.docx','.txt'];

export default function UploadPage() {
  const navigate  = useNavigate();
  const inputRef  = useRef();
  const [file, setFile]       = useState(null);
  const [drag, setDrag]       = useState(false);
  const [jobTitle, setJobTitle]       = useState('');
  const [jobDescription, setJobDesc]  = useState('');
  const [uploading, setUploading]     = useState(false);
  const [result,    setResult]        = useState(null);
  const [error,     setError]         = useState('');

  const validate = (f) => {
    const ext = '.' + f.name.split('.').pop().toLowerCase();
    if (!ALLOWED.includes(ext)) { setError(`File type not allowed. Use: ${ALLOWED.join(', ')}`); return false; }
    if (f.size > MAX_SIZE)      { setError('File is too large. Max 10 MB.');                     return false; }
    return true;
  };

  const pick = (f) => {
    if (!f) return;
    setError('');
    setResult(null);
    if (validate(f)) setFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    pick(e.dataTransfer.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { setError('Please select a file first.'); return; }

    const fd = new FormData();
    fd.append('resume', file);
    fd.append('jobTitle', jobTitle);
    fd.append('jobDescription', jobDescription);

    setUploading(true);
    setError('');
    try {
      const res = await resumeAPI.upload(fd);
      setResult(res.data.data);
      setFile(null);
      toast.success('Resume uploaded and parsed successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Please try again.');
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Resume</h1>
        <p className="text-sm text-gray-500 mt-1">Upload a resume to automatically parse and score the candidate</p>
      </div>

      {result ? (
        /* Success state */
        <div className="card p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Upload Successful!</h2>
            <p className="text-gray-500 text-sm mt-1">Resume has been parsed and candidate profile created</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Candidate</span>
              <span className="font-medium">{result.candidate?.fullName || result.resume?.fullName || '—'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Email</span>
              <span className="font-medium">{result.candidate?.email || result.resume?.email || '—'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Overall Score</span>
              <span className="font-bold text-primary-600">{result.resume?.overallScore ?? '—'} / 100</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Category</span>
              <span className="font-medium capitalize">{(result.resume?.category || '—').replace(/_/g,' ')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Skills found</span>
              <span className="font-medium">{result.resume?.skills?.length ?? 0}</span>
            </div>
          </div>
          <div className="flex gap-3 justify-center pt-2">
            {result.candidate && (
              <button onClick={() => navigate(`/candidates/${result.candidate._id}`)} className="btn-primary">
                View Candidate
              </button>
            )}
            <button onClick={() => { setResult(null); setFile(null); }} className="btn-secondary">
              Upload Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={handleDrop}
            onClick={() => !file && inputRef.current?.click()}
            className={clsx(
              'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors',
              drag  ? 'border-primary-400 bg-primary-50' :
              file  ? 'border-green-400 bg-green-50 cursor-default' :
                      'border-gray-300 hover:border-primary-400 hover:bg-gray-50'
            )}
          >
            <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.txt" className="hidden"
              onChange={e => pick(e.target.files[0])} />

            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileText className="w-8 h-8 text-green-500 flex-shrink-0" />
                <div className="text-left">
                  <p className="font-medium text-gray-800">{file.name}</p>
                  <p className="text-xs text-gray-400">{(file.size/1024).toFixed(1)} KB</p>
                </div>
                <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null); setError(''); }}
                  className="ml-2 p-1 rounded hover:bg-red-50 text-red-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="font-medium text-gray-700">Drop your resume here, or <span className="text-primary-600">browse</span></p>
                <p className="text-xs text-gray-400 mt-1">PDF, DOC, DOCX, TXT — max 10 MB</p>
              </>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Optional job context */}
          <div className="card p-5 space-y-4">
            <p className="text-sm font-medium text-gray-700">Job Context <span className="text-gray-400 font-normal">(optional — improves scoring)</span></p>
            <div>
              <label className="label">Job Title</label>
              <input className="input" placeholder="e.g. Senior React Developer"
                value={jobTitle} onChange={e => setJobTitle(e.target.value)} />
            </div>
            <div>
              <label className="label">Job Description</label>
              <textarea className="input" rows={4} placeholder="Paste the job description here…"
                value={jobDescription} onChange={e => setJobDesc(e.target.value)} />
            </div>
          </div>

          <button type="submit" disabled={uploading || !file} className="btn-primary w-full justify-center py-3 text-base">
            {uploading
              ? <><Loader2 className="w-5 h-5 animate-spin" /> Uploading & Parsing…</>
              : <><Upload className="w-5 h-5" /> Upload Resume</>}
          </button>
        </form>
      )}
    </div>
  );
}
