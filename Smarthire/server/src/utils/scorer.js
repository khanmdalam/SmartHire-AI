/**
 * Candidate scorer — produces a 0-100 score from parsed resume data.
 * Weights: Skills 35%, Experience 30%, Education 15%, ATS/Completeness 20%
 */

const DEGREE_RANK = { phd: 4, doctorate: 4, master: 3, mba: 3, ms: 3, ma: 3, bachelor: 2, bs: 2, ba: 2, 'b.tech': 2, 'm.tech': 3, associate: 1, diploma: 1, certificate: 1 };
const CATEGORY_THRESHOLDS = { highly_recommended: 80, recommended: 60, maybe: 40 };

function scoreSkills(skills, jobDesc) {
  if (!skills?.length) return 0;

  let score = Math.min(skills.length * 4, 60); // up to 60 pts for quantity (15 skills = 60)

  // Job description keyword match bonus
  if (jobDesc) {
    const descLower = jobDesc.toLowerCase();
    const matched   = skills.filter(s => descLower.includes(s.name.toLowerCase()));
    score += Math.min(matched.length * 5, 40); // up to 40 pts for matches
  }

  // Proficiency bonus
  const profBonus = { expert: 4, advanced: 3, intermediate: 1, beginner: 0 };
  skills.forEach(s => { score += profBonus[s.proficiency] || 1; });

  return Math.min(Math.round(score), 100);
}

function scoreExperience(experience, totalYears, jobTitle) {
  if (!experience?.length && !totalYears) return 0;

  let score = 0;

  // Years of experience
  const years = totalYears || 0;
  if      (years >= 10) score += 80;
  else if (years >= 7)  score += 70;
  else if (years >= 5)  score += 60;
  else if (years >= 3)  score += 50;
  else if (years >= 1)  score += 35;
  else                  score += 15;

  // Number of positions
  score += Math.min((experience?.length || 0) * 3, 15);

  // Job title relevance
  if (jobTitle && experience?.length) {
    const titleLower = jobTitle.toLowerCase();
    const hasRelevant = experience.some(e =>
      e.title?.toLowerCase().includes(titleLower.split(' ')[0]) ||
      titleLower.includes((e.title || '').toLowerCase().split(' ')[0])
    );
    if (hasRelevant) score += 10;
  }

  // Current job bonus
  if (experience?.some(e => e.isCurrent)) score += 5;

  return Math.min(Math.round(score), 100);
}

function scoreEducation(education) {
  if (!education?.length) return 20; // neutral if no info

  let score = 0;
  let highestRank = 0;

  education.forEach(edu => {
    const degLower = (edu.degree || '').toLowerCase();
    for (const [key, rank] of Object.entries(DEGREE_RANK)) {
      if (degLower.includes(key) && rank > highestRank) highestRank = rank;
    }
    if (edu.institution) score += 10;
  });

  // Degree rank score
  const rankScore = { 4: 80, 3: 70, 2: 55, 1: 40, 0: 25 };
  score += rankScore[highestRank] || 25;

  return Math.min(Math.round(score), 100);
}

function scoreATS(parsed) {
  let score = 0;
  const fields = [
    { key: 'fullName',    pts: 10 },
    { key: 'email',       pts: 15 },
    { key: 'phone',       pts: 10 },
    { key: 'summary',     pts: 10 },
    { key: 'skills',      pts: 15, isArray: true },
    { key: 'experience',  pts: 15, isArray: true },
    { key: 'education',   pts: 10, isArray: true },
    { key: 'linkedinUrl', pts: 5  },
    { key: 'githubUrl',   pts: 5  },
    { key: 'certifications', pts: 5, isArray: true },
  ];

  fields.forEach(f => {
    const val = parsed[f.key];
    if (f.isArray ? (val?.length > 0) : !!val) score += f.pts;
  });

  return Math.min(score, 100);
}

function getCategory(overallScore) {
  if (overallScore >= CATEGORY_THRESHOLDS.highly_recommended) return 'highly_recommended';
  if (overallScore >= CATEGORY_THRESHOLDS.recommended)        return 'recommended';
  if (overallScore >= CATEGORY_THRESHOLDS.maybe)              return 'maybe';
  return 'not_recommended';
}

function scoreResume(parsed, jobTitle, jobDesc) {
  const skillScore      = scoreSkills(parsed.skills, jobDesc);
  const experienceScore = scoreExperience(parsed.experience, parsed.totalExperienceYears, jobTitle);
  const educationScore  = scoreEducation(parsed.education);
  const atsScore        = scoreATS(parsed);

  // Weighted average
  const overallScore = Math.round(
    skillScore      * 0.35 +
    experienceScore * 0.30 +
    educationScore  * 0.15 +
    atsScore        * 0.20
  );

  return {
    overallScore,
    skillScore,
    experienceScore,
    educationScore,
    atsScore,
    category: getCategory(overallScore),
  };
}

module.exports = { scoreResume };
