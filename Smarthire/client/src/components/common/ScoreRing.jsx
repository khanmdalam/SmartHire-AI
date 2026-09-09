import clsx from 'clsx';

function ScoreRing({ score, size = 'md' }) {
  const sizes = { sm: 'w-10 h-10 text-xs', md: 'w-14 h-14 text-sm', lg: 'w-20 h-20 text-lg' };
  const color  = score >= 80 ? 'text-green-600'  : score >= 60 ? 'text-blue-600' : score >= 40 ? 'text-yellow-600' : 'text-red-600';
  const border = score >= 80 ? 'border-green-400' : score >= 60 ? 'border-blue-400' : score >= 40 ? 'border-yellow-400' : 'border-red-400';
  return (
    <div className={clsx('rounded-full border-4 flex items-center justify-center font-bold', sizes[size], border, color)}>
      {score}
    </div>
  );
}

function ScoreBar({ label, score, color = 'bg-primary-500' }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-600 mb-1">
        <span>{label}</span>
        <span className="font-medium">{score}</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={clsx('h-full rounded-full transition-all', color)} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export { ScoreRing, ScoreBar };
export default ScoreRing;
