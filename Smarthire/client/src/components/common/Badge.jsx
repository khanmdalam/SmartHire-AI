import clsx from 'clsx';

const variants = {
  highly_recommended: 'bg-green-100 text-green-800',
  recommended:        'bg-blue-100  text-blue-800',
  maybe:              'bg-yellow-100 text-yellow-800',
  not_recommended:    'bg-red-100   text-red-800',
  // status
  new:          'bg-gray-100   text-gray-700',
  in_review:    'bg-blue-100   text-blue-700',
  shortlisted:  'bg-indigo-100 text-indigo-700',
  interviewed:  'bg-purple-100 text-purple-700',
  hired:        'bg-green-100  text-green-800',
  rejected:     'bg-red-100    text-red-700',
  // screening
  passed:  'bg-green-100  text-green-800',
  failed:  'bg-red-100    text-red-700',
  pending: 'bg-gray-100   text-gray-600',
  // generic
  admin:     'bg-purple-100 text-purple-700',
  hr:        'bg-blue-100   text-blue-700',
  recruiter: 'bg-gray-100   text-gray-700',
  active:    'bg-green-100  text-green-700',
  inactive:  'bg-red-100    text-red-700',
};

const labels = {
  highly_recommended: 'Highly Recommended',
  not_recommended:    'Not Recommended',
  in_review:          'In Review',
};

export default function Badge({ value, className }) {
  const key = (value || '').toString().toLowerCase().replace(' ', '_');
  const colorClass = variants[key] || 'bg-gray-100 text-gray-700';
  const label = labels[key] || (value || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return (
    <span className={clsx('badge', colorClass, className)}>
      {label}
    </span>
  );
}
