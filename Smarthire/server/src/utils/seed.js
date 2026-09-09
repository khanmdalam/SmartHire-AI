require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const User      = require('../models/User');
const Candidate = require('../models/Candidate');
const Resume    = require('../models/Resume');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb+srv://AnsariBoy:Ansari2004@fresh-mart.afa2tbh.mongodb.net/smarthire');
  console.log('Connected to MongoDB');

  // Clear
  await User.deleteMany({});
  await Candidate.deleteMany({});
  await Resume.deleteMany({});
  console.log('Cleared existing data');

  // Users
  const users = await User.insertMany([
    { name: 'Admin User',     email: 'admin@smarthire.com',     password: await bcrypt.hash('Admin@1234', 10),     role: 'admin',     isActive: true },
    { name: 'HR Manager',     email: 'hr@smarthire.com',        password: await bcrypt.hash('Hr@1234',    10),     role: 'hr',        isActive: true },
    { name: 'Recruiter One',  email: 'recruiter@smarthire.com', password: await bcrypt.hash('Rec@1234',   10),     role: 'recruiter', isActive: true },
  ]);
  console.log('✅ Created 3 users');

  // Sample candidates
  const hr = users.find(u => u.role === 'hr');
  const skillSets = [
    [{ name:'React', category:'framework', proficiency:'expert' },{ name:'Node.js', category:'technical', proficiency:'advanced' },{ name:'MongoDB', category:'technical', proficiency:'advanced' },{ name:'Docker', category:'tool', proficiency:'intermediate' }],
    [{ name:'Python', category:'technical', proficiency:'expert' },{ name:'Machine Learning', category:'technical', proficiency:'advanced' },{ name:'TensorFlow', category:'technical', proficiency:'intermediate' },{ name:'SQL', category:'technical', proficiency:'advanced' }],
    [{ name:'Java', category:'technical', proficiency:'expert' },{ name:'Spring', category:'framework', proficiency:'advanced' },{ name:'AWS', category:'tool', proficiency:'advanced' },{ name:'Kubernetes', category:'tool', proficiency:'intermediate' }],
    [{ name:'TypeScript', category:'technical', proficiency:'advanced' },{ name:'Angular', category:'framework', proficiency:'advanced' },{ name:'PostgreSQL', category:'technical', proficiency:'intermediate' },{ name:'Git', category:'tool', proficiency:'expert' }],
    [{ name:'Go', category:'technical', proficiency:'advanced' },{ name:'Kubernetes', category:'tool', proficiency:'expert' },{ name:'Terraform', category:'tool', proficiency:'advanced' },{ name:'Linux', category:'tool', proficiency:'expert' }],
  ];

  const candidateData = [
    { fullName: 'Alice Johnson',  email: 'alice@example.com',   currentTitle: 'Senior React Developer',   totalYears: 6, status: 'shortlisted', score: 88, category: 'highly_recommended', skills: skillSets[0] },
    { fullName: 'Bob Williams',   email: 'bob@example.com',     currentTitle: 'ML Engineer',              totalYears: 4, status: 'in_review',   score: 74, category: 'recommended',        skills: skillSets[1] },
    { fullName: 'Carol Davis',    email: 'carol@example.com',   currentTitle: 'Java Backend Engineer',    totalYears: 8, status: 'interviewed', score: 82, category: 'highly_recommended', skills: skillSets[2] },
    { fullName: 'David Chen',     email: 'david@example.com',   currentTitle: 'Full Stack Developer',     totalYears: 3, status: 'new',         score: 65, category: 'recommended',        skills: skillSets[3] },
    { fullName: 'Emma Wilson',    email: 'emma@example.com',    currentTitle: 'DevOps Engineer',          totalYears: 5, status: 'shortlisted', score: 79, category: 'recommended',        skills: skillSets[4] },
    { fullName: 'Frank Miller',   email: 'frank@example.com',   currentTitle: 'Junior Developer',         totalYears: 1, status: 'new',         score: 42, category: 'maybe',              skills: skillSets[0].slice(0,2) },
    { fullName: 'Grace Lee',      email: 'grace@example.com',   currentTitle: 'Data Scientist',           totalYears: 5, status: 'hired',       score: 91, category: 'highly_recommended', skills: skillSets[1] },
    { fullName: 'Henry Brown',    email: 'henry@example.com',   currentTitle: 'Backend Developer',        totalYears: 2, status: 'rejected',    score: 38, category: 'not_recommended',    skills: skillSets[3].slice(0,1) },
  ];

  for (const cd of candidateData) {
    const resume = await Resume.create({
      uploadedBy: hr._id,
      fileName:   `${cd.fullName.replace(' ','_')}_resume.pdf`,
      fileUrl:    `/uploads/sample_${Date.now()}.pdf`,
      fileSize:   Math.floor(Math.random() * 500000 + 100000),
      mimeType:   'application/pdf',
      status:     'parsed',
      fullName:   cd.fullName,
      email:      cd.email,
      phone:      `+1 555-${Math.floor(1000 + Math.random()*9000)}`,
      skills:     cd.skills,
      totalExperienceYears: cd.totalYears,
      overallScore:    cd.score,
      skillScore:      Math.min(cd.score + 5, 100),
      experienceScore: Math.max(cd.score - 5, 0),
      educationScore:  Math.min(cd.score + 2, 100),
      atsScore:        cd.score,
      category:        cd.category,
      summary: `Experienced ${cd.currentTitle} with ${cd.totalYears} years of hands-on experience.`,
      experience: [{
        company: 'Tech Corp', title: cd.currentTitle,
        startDate: '2020-01', isCurrent: cd.status !== 'hired' && cd.status !== 'rejected',
        durationMonths: cd.totalYears * 12,
      }],
      education: [{ institution: 'State University', degree: 'Bachelor of Science', fieldOfStudy: 'Computer Science', endYear: 2020 }],
      jobTitle: 'Software Engineer',
    });

    const candidate = await Candidate.create({
      fullName:    cd.fullName,
      email:       cd.email,
      phone:       `+1 555-${Math.floor(1000 + Math.random()*9000)}`,
      currentTitle:cd.currentTitle,
      summary:     `Experienced ${cd.currentTitle} with ${cd.totalYears} years of experience.`,
      overallScore: cd.score,
      category:    cd.category,
      status:      cd.status,
      appliedFor:  'Software Engineer',
      source:      'upload',
      latestResume: resume._id,
      resumes:     [resume._id],
      addedBy:     hr._id,
      screeningResult: {
        status:   cd.score >= 70 ? 'passed' : cd.score >= 50 ? 'maybe' : 'failed',
        score:    cd.score,
        checkedAt: new Date(),
        criteriaMatched: ['Experience meets requirement', 'Required skills found'],
        criteriaMissed:  cd.score < 70 ? ['Score below threshold'] : [],
      },
    });

    resume.candidate = candidate._id;
    await resume.save();
  }

  console.log('✅ Created 8 sample candidates with resumes');
  console.log('\n🎉 Seed complete!\n');
  console.log('Default login credentials:');
  console.log('  Admin:     admin@smarthire.com    / Admin@1234');
  console.log('  HR:        hr@smarthire.com       / Hr@1234');
  console.log('  Recruiter: recruiter@smarthire.com / Rec@1234\n');

  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
