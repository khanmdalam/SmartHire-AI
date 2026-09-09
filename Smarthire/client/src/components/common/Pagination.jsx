export default function Pagination({ page, pages, total, limit, onPage }) {
  if (pages <= 1) return null;
  const from = (page - 1) * limit + 1;
  const to   = Math.min(page * limit, total);

  const visiblePages = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) {
    visiblePages.push(i);
  }

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-white rounded-b-xl">
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium">{from}</span>–<span className="font-medium">{to}</span> of{' '}
        <span className="font-medium">{total}</span>
      </p>
      <div className="flex gap-1">
        <button onClick={() => onPage(page - 1)} disabled={page === 1}
          className="px-2 py-1 rounded text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed">
          ‹
        </button>
        {visiblePages[0] > 1 && <><button onClick={() => onPage(1)} className="px-2 py-1 rounded text-sm hover:bg-gray-100">1</button><span className="px-1 text-gray-400">…</span></>}
        {visiblePages.map(p => (
          <button key={p} onClick={() => onPage(p)}
            className={`px-2.5 py-1 rounded text-sm font-medium ${p === page ? 'bg-primary-600 text-white' : 'hover:bg-gray-100 text-gray-700'}`}>
            {p}
          </button>
        ))}
        {visiblePages[visiblePages.length - 1] < pages && <><span className="px-1 text-gray-400">…</span><button onClick={() => onPage(pages)} className="px-2 py-1 rounded text-sm hover:bg-gray-100">{pages}</button></>}
        <button onClick={() => onPage(page + 1)} disabled={page === pages}
          className="px-2 py-1 rounded text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed">
          ›
        </button>
      </div>
    </div>
  );
}
