/**
 * Resume text parser — pure JavaScript, no external AI needed.
 * Extracts: name, email, phone, links, summary, skills, experience,
 * education, projects, certifications, languages, total experience years.
 */

const SKILL_KEYWORDS = [
  // Languages
  'javascript','typescript','python','java','c++','c#','ruby','go','rust','swift','kotlin','php','scala','r','matlab',
  // Frontend
  'react','vue','angular','svelte','next.js','nuxt','html','css','sass','tailwind','bootstrap','jquery','webpack','vite',
  // Backend
  'node.js','express','django','flask','fastapi','spring','laravel','rails','asp.net','graphql','rest api','grpc',
  // Databases
  'mongodb','postgresql','mysql','sqlite','redis','elasticsearch','dynamodb','cassandra','oracle','sql server',
  // Cloud & DevOps
  'aws','azure','gcp','docker','kubernetes','terraform','ansible','jenkins','github actions','ci/cd','nginx','linux',
  // Data & AI
  'machine learning','deep learning','tensorflow','pytorch','pandas','numpy','scikit-learn','spark','hadoop','tableau',
  // Tools
  'git','jira','confluence','figma','postman','swagger','vs code','intellij',
];

const SECTION_HEADERS = {
  summary:      /^(summary|profile|about|objective|professional summary|career objective)/i,
  skills:       /^(skills|technical skills|core competencies|expertise|technologies)/i,
  experience:   /^(experience|work experience|employment|work history|professional experience|career)/i,
  education:    /^(education|academic|qualifications|degree)/i,
  certifications: /^(certifications|certificates|courses|training|credentials)/i,
  languages:    /^(languages|language skills)/i,
  projects:     /^(projects|personal projects|key projects)/i,
};

const EMAIL_RE    = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE    = /(\+?\d{1,3}[\s\-.]?)?\(?\d{3}\)?[\s\-.]?\d{3}[\s\-.]?\d{4}/g;
const LINKEDIN_RE = /linkedin\.com\/in\/[a-zA-Z0-9\-_]+/i;
const GITHUB_RE   = /github\.com\/[a-zA-Z0-9\-_]+/i;
const URL_RE      = /https?:\/\/[^\s]+/gi;
const DATE_RE     = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,]+\d{4}|\b(19|20)\d{2}\b/gi;
const YEAR_RE     = /\b(19|20)\d{2}\b/g;

function extractEmail(text) {
  const m = text.match(EMAIL_RE);
  return m ? m[0].toLowerCase() : null;
}

function extractPhone(text) {
  const m = text.match(PHONE_RE);
  return m ? m[0].trim() : null;
}

function extractLinks(text) {
  const linkedin = (text.match(LINKEDIN_RE) || [])[0] || null;
  const github   = (text.match(GITHUB_RE)   || [])[0] || null;
  const allUrls  = text.match(URL_RE)        || [];
  return { linkedinUrl: linkedin, githubUrl: github, allUrls };
}

function extractName(lines) {
  // Try first non-empty line that looks like a name (2-4 words, no @, no /)
  for (const line of lines.slice(0, 8)) {
    const clean = line.trim();
    if (!clean) continue;
    if (clean.includes('@') || clean.includes('/') || clean.includes('|')) continue;
    if (clean.length < 3 || clean.length > 60) continue;
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 5 && /^[A-Za-z]/.test(clean)) {
      // Make sure it doesn't look like a section header
      const isHeader = Object.values(SECTION_HEADERS).some(r => r.test(clean));
      if (!isHeader) return clean;
    }
  }
  return null;
}

function detectSections(lines) {
  const sections = {};
  let currentSection = 'header';
  let currentLines   = [];

  for (const line of lines) {
    const trimmed = line.trim();
    let matched = null;
    for (const [sectionName, pattern] of Object.entries(SECTION_HEADERS)) {
      if (pattern.test(trimmed) && trimmed.length < 60) {
        matched = sectionName;
        break;
      }
    }
    if (matched) {
      if (currentLines.length) sections[currentSection] = (sections[currentSection] || []).concat(currentLines);
      currentSection = matched;
      currentLines   = [];
    } else {
      currentLines.push(trimmed);
    }
  }
  if (currentLines.length) sections[currentSection] = (sections[currentSection] || []).concat(currentLines);
  return sections;
}

function extractSkills(text, skillsSection) {
  const src = skillsSection ? skillsSection.join(' ') : text;
  const found = [];
  const lower = src.toLowerCase();

  for (const skill of SKILL_KEYWORDS) {
    // word boundary check
    const re = new RegExp(`\\b${skill.replace('.', '\\.').replace('+', '\\+')}\\b`, 'i');
    if (re.test(lower)) {
      found.push({ name: capitaliseSkill(skill), category: categoriseSkill(skill), proficiency: 'intermediate' });
    }
  }

  // Also extract comma/pipe separated items from skills section
  if (skillsSection) {
    const raw = skillsSection.join(', ');
    const items = raw.split(/[,|•·\n\t]+/).map(s => s.trim()).filter(s => s.length > 1 && s.length < 40);
    items.forEach(item => {
      const exists = found.some(f => f.name.toLowerCase() === item.toLowerCase());
      if (!exists && /^[A-Za-z]/.test(item)) {
        found.push({ name: item, category: 'technical', proficiency: 'intermediate' });
      }
    });
  }

  // Deduplicate
  const seen = new Set();
  return found.filter(s => {
    const key = s.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function capitaliseSkill(skill) {
  const map = {
    'javascript':'JavaScript','typescript':'TypeScript','python':'Python','java':'Java',
    'c++':'C++','c#':'C#','ruby':'Ruby','go':'Go','rust':'Rust','swift':'Swift','kotlin':'Kotlin',
    'php':'PHP','scala':'Scala','react':'React','vue':'Vue.js','angular':'Angular','svelte':'Svelte',
    'next.js':'Next.js','nuxt':'Nuxt.js','html':'HTML','css':'CSS','sass':'SASS','tailwind':'Tailwind CSS',
    'bootstrap':'Bootstrap','jquery':'jQuery','webpack':'Webpack','vite':'Vite','node.js':'Node.js',
    'express':'Express.js','django':'Django','flask':'Flask','fastapi':'FastAPI','spring':'Spring',
    'laravel':'Laravel','rails':'Rails','graphql':'GraphQL','rest api':'REST API','grpc':'gRPC',
    'mongodb':'MongoDB','postgresql':'PostgreSQL','mysql':'MySQL','sqlite':'SQLite','redis':'Redis',
    'elasticsearch':'Elasticsearch','dynamodb':'DynamoDB','aws':'AWS','azure':'Azure','gcp':'GCP',
    'docker':'Docker','kubernetes':'Kubernetes','terraform':'Terraform','ansible':'Ansible',
    'jenkins':'Jenkins','ci/cd':'CI/CD','nginx':'Nginx','linux':'Linux',
    'machine learning':'Machine Learning','deep learning':'Deep Learning','tensorflow':'TensorFlow',
    'pytorch':'PyTorch','pandas':'Pandas','numpy':'NumPy','git':'Git','figma':'Figma',
    'sql server':'SQL Server','github actions':'GitHub Actions',
  };
  return map[skill] || skill.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function categoriseSkill(skill) {
  const frontend = ['react','vue','angular','svelte','next.js','nuxt','html','css','sass','tailwind','bootstrap','jquery','webpack','vite'];
  const backend  = ['node.js','express','django','flask','fastapi','spring','laravel','rails','asp.net','graphql','rest api','grpc'];
  const db       = ['mongodb','postgresql','mysql','sqlite','redis','elasticsearch','dynamodb','cassandra','oracle','sql server'];
  const cloud    = ['aws','azure','gcp','docker','kubernetes','terraform','ansible','jenkins','github actions','ci/cd','nginx','linux'];
  const data     = ['machine learning','deep learning','tensorflow','pytorch','pandas','numpy','scikit-learn','spark','hadoop','tableau','r','matlab'];
  const tools    = ['git','jira','confluence','figma','postman','swagger','vs code','intellij'];

  if (frontend.includes(skill)) return 'framework';
  if (backend.includes(skill))  return 'framework';
  if (db.includes(skill))       return 'technical';
  if (cloud.includes(skill))    return 'tool';
  if (data.includes(skill))     return 'technical';
  if (tools.includes(skill))    return 'tool';
  return 'technical';
}

function extractExperience(expLines) {
  const entries = [];
  let current   = null;
  const descLines = [];

  const jobTitleWords = ['engineer','developer','manager','analyst','designer','architect','lead','senior','junior','intern','consultant','director','officer','head','vp','president','specialist','coordinator'];
  const datePatterns = /(\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4})\s*[-–—to]+\s*(\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4}|present|current)/i;

  for (const line of expLines) {
    if (!line.trim()) continue;
    const dateMatch = line.match(datePatterns);
    const looksLikeTitle = jobTitleWords.some(w => line.toLowerCase().includes(w));

    if (dateMatch || looksLikeTitle) {
      if (current) {
        current.description = descLines.join(' ');
        entries.push(current);
        descLines.length = 0;
      }
      current = {
        company:   '',
        title:     '',
        startDate: '',
        endDate:   '',
        isCurrent: false,
        description: '',
        durationMonths: 0,
      };

      if (dateMatch) {
        const start = dateMatch[1];
        const end   = dateMatch[3];
        current.startDate = start;
        current.endDate   = end;
        current.isCurrent = /present|current/i.test(end);
        current.durationMonths = estimateDuration(start, end);
        // Rest of line is likely title or company
        const rest = line.replace(dateMatch[0], '').replace(/[|\-–—]/g, ' ').trim();
        const parts = rest.split(/\s*[|@at]\s*/i);
        current.title   = parts[0]?.trim() || '';
        current.company = parts[1]?.trim() || '';
      } else {
        current.title = line.trim();
      }
    } else if (current && !current.company && line.trim().length < 80) {
      if (!current.company) current.company = line.trim();
      else descLines.push(line.trim());
    } else if (current) {
      descLines.push(line.trim());
    }
  }
  if (current) { current.description = descLines.join(' '); entries.push(current); }
  return entries;
}

function estimateDuration(start, end) {
  try {
    const parseDate = (s) => {
      if (!s) return null;
      const months = { jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11 };
      const m = s.toLowerCase().match(/([a-z]+)\s+(\d{4})/);
      if (m) return new Date(parseInt(m[2]), months[m[1].slice(0,3)] || 0);
      const y = s.match(/\d{4}/);
      return y ? new Date(parseInt(y[0]), 0) : null;
    };
    const s = parseDate(start);
    const e = /present|current/i.test(end) ? new Date() : parseDate(end);
    if (!s || !e) return 0;
    return Math.max(0, Math.round((e - s) / (1000 * 60 * 60 * 24 * 30)));
  } catch { return 0; }
}

function extractEducation(eduLines) {
  const entries = [];
  let current   = null;
  const degreeWords = ['bachelor','master','phd','doctorate','associate','diploma','certificate','bs','ms','ba','ma','mba','b.tech','m.tech','b.e','m.e'];

  for (const line of eduLines) {
    if (!line.trim()) continue;
    const hasDegree = degreeWords.some(w => line.toLowerCase().includes(w));
    const hasYear   = YEAR_RE.test(line);

    if (hasDegree || hasYear) {
      if (current) entries.push(current);
      current = { institution: '', degree: '', fieldOfStudy: '', startYear: null, endYear: null, gpa: null };

      const years = line.match(YEAR_RE);
      if (years) {
        current.startYear = parseInt(years[0]);
        current.endYear   = parseInt(years[years.length - 1]);
      }
      const gpaMatch = line.match(/gpa[:\s]+([0-9.]+)/i);
      if (gpaMatch) current.gpa = gpaMatch[1];

      const clean = line.replace(YEAR_RE, '').replace(/gpa[:\s]+[0-9.]+/i, '').trim();
      const parts = clean.split(/[,|\-–—]/);
      if (hasDegree) {
        current.degree      = parts[0]?.trim() || '';
        current.fieldOfStudy= parts[1]?.trim() || '';
      } else {
        current.institution = parts[0]?.trim() || '';
      }
    } else if (current) {
      if (!current.institution) current.institution = line.trim();
      else if (!current.degree) current.degree       = line.trim();
    }
  }
  if (current) entries.push(current);
  return entries;
}

function extractCertifications(certLines) {
  return certLines
    .filter(l => l.trim().length > 5)
    .map(l => {
      const parts = l.split(/[,|\-–—]/);
      return { name: parts[0]?.trim() || l.trim(), issuer: parts[1]?.trim() || '', year: (l.match(YEAR_RE) || [])[0] || '' };
    });
}

function calcTotalExperience(experiences) {
  const total = experiences.reduce((sum, e) => sum + (e.durationMonths || 0), 0);
  return Math.round(total / 12 * 10) / 10;
}

function parseResumeText(text) {
  if (!text || text.trim().length < 10) return {};

  const lines    = text.split('\n').map(l => l.trim()).filter(Boolean);
  const sections = detectSections(lines);

  const email    = extractEmail(text);
  const phone    = extractPhone(text);
  const links    = extractLinks(text);
  const fullName = extractName(lines);
  const skills   = extractSkills(text, sections.skills);
  const experience    = extractExperience(sections.experience || []);
  const education     = extractEducation(sections.education  || []);
  const projects      = (sections.projects || []).filter(Boolean);
  const certifications= extractCertifications(sections.certifications || []);
  const languages     = (sections.languages || [])
    .filter(l => l.trim())
    .map(l => ({ name: l.split(/[,|\-–—:]/)[0].trim(), proficiency: 'conversational' }));
  const summary = (sections.summary || []).join(' ').trim() || '';
  const totalExperienceYears = calcTotalExperience(experience);

  // Extract location (heuristic: line near top containing city/state patterns)
  let location = null;
  for (const line of lines.slice(0, 10)) {
    if (/\b[A-Z][a-z]+,\s*[A-Z]{2}\b/.test(line) || /\b(new york|san francisco|los angeles|chicago|london|bangalore|remote)\b/i.test(line)) {
      location = line.trim();
      break;
    }
  }

  return {
    fullName, email, phone, location,
    linkedinUrl: links.linkedinUrl ? `https://${links.linkedinUrl}` : null,
    githubUrl:   links.githubUrl   ? `https://${links.githubUrl}`   : null,
    summary, skills, experience, education, projects, certifications, languages,
    totalExperienceYears,
  };
}

module.exports = { parseResumeText };
