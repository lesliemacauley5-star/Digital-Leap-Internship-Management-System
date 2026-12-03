// Populates SQLite (local) or PostgreSQL (Render) with realistic fictional
// Sierra Leonean data for COMP 217 demonstration and testing.
const bcrypt = require('bcryptjs');
const { initDatabase, queryOne, withTransaction, closeDb } = require('./database');

function addDays(iso, days) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function seedDatabase() {
  await initDatabase();

  const existing = await queryOne('SELECT COUNT(*) AS c FROM users');
  if (existing && Number(existing.c) > 0) {
    return { skipped: true };
  }

  const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;
  const demoPass = bcrypt.hashSync('Leap@2026!', rounds);

  const semesterStart = '2026-09-07';
  const semesterEnd = addDays(semesterStart, 16 * 7 - 1);
  const reportDeadline = addDays(semesterStart, 15 * 7 - 3);

  const totalLogs = await withTransaction(async (tx) => {
    // 1. Settings
    const settingsData = [
      ['semester_start_date', semesterStart, 'Monday of Week 1 for the current LEAP semester.'],
      ['semester_label', 'Semester 8 — 2026/2027', 'Display label for printed forms and PDF headers.'],
      ['report_deadline', reportDeadline, 'Week 15 Friday deadline for final internship report submission.'],
      ['min_credits', '78', 'Minimum credits required for internship eligibility.'],
      ['min_gpa', '2.00', 'Minimum GPA required for internship eligibility.'],
      ['pass_mark', '50', 'Minimum passing mark (%) in both Module 1 and Module 2.'],
    ];
    for (const row of settingsData) {
      await tx.execute('INSERT INTO settings (key, value, description) VALUES (?, ?, ?)', row);
    }

    // 2. Faculties & Programmes
    const fictId = (await tx.execute('INSERT INTO faculties (code, name) VALUES (?, ?)', ['FICT', 'Faculty of Information and Communication Technology'])).lastInsertRowid;
    const fbmId = (await tx.execute('INSERT INTO faculties (code, name) VALUES (?, ?)', ['FBM', 'Faculty of Business Management and Globalisation'])).lastInsertRowid;

    const bscSeId = (await tx.execute('INSERT INTO programmes (faculty_id, code, name, award) VALUES (?, ?, ?, ?)', [fictId, 'BSC-SE', 'BSc (Hons) in Software Engineering with Multimedia', 'BSc (Hons)'])).lastInsertRowid;
    const bscBitId = (await tx.execute('INSERT INTO programmes (faculty_id, code, name, award) VALUES (?, ?, ?, ?)', [fictId, 'BSC-BIT', 'BSc (Hons) in Business Information Technology', 'BSc (Hons)'])).lastInsertRowid;
    const dipItId = (await tx.execute('INSERT INTO programmes (faculty_id, code, name, award) VALUES (?, ?, ?, ?)', [fictId, 'DIP-IT', 'Diploma in Information Technology', 'Diploma'])).lastInsertRowid;
    const baBmId = (await tx.execute('INSERT INTO programmes (faculty_id, code, name, award) VALUES (?, ?, ?, ?)', [fbmId, 'BA-BM', 'BA (Hons) in Business Management', 'BA (Hons)'])).lastInsertRowid;

    // 3. Host Organisations
    const orgSql = 'INSERT INTO organizations (name, sector, org_type, address, town, phone, fax, email, contact_person, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    const orgs = {
      orange: (await tx.execute(orgSql, ['Orange Sierra Leone', 'Telecommunications', 'Private company', '25 Rawdon Street, Central Freetown', 'Freetown', '+232 76 600 100', '+232 22 221 001', 'internships@orange-sl.example', 'Mohamed Turay', 'Approved'])).lastInsertRowid,
      rcb: (await tx.execute(orgSql, ['Rokel Commercial Bank', 'Banking & Finance', 'Bank', '25-27 Siaka Stevens Street', 'Freetown', '+232 76 611 220', '+232 22 222 501', 'hr@rokelbank.example', 'Isatu Koroma', 'Approved'])).lastInsertRowid,
      dti: (await tx.execute(orgSql, ['Directorate of Science, Technology and Innovation (DSTI)', 'Public Digital Infrastructure', 'Government agency', 'State House Annex, Tower Hill', 'Freetown', '+232 78 400 310', null, 'fellows@dsti.gov.example', 'Alusine Sesay', 'Approved'])).lastInsertRowid,
      saloneTech: (await tx.execute(orgSql, ['SaloneTech Solutions Ltd', 'Software & Systems', 'Private company', '14 Wilkinson Road', 'Freetown', '+232 77 320 450', null, 'careers@salonetech.example', 'Mariama Bangura', 'Approved'])).lastInsertRowid,
      ayv: (await tx.execute(orgSql, ['AYV Media Empire', 'Broadcasting & Digital Media', 'Media house', '3 Wesley Street, Freetown', 'Freetown', '+232 79 210 800', null, 'studio@ayv.example', 'Sahr Musa', 'Approved'])).lastInsertRowid,
      leapHub: (await tx.execute(orgSql, ['LEAP On-Campus Innovation Hub (LUCT)', 'Entrepreneurship & Applied ICT', 'University', 'Hill Station Campus, Limkokwing University', 'Freetown', '+232 76 500 900', null, 'leap-hub@limkokwing.edu.sl', 'Ing. Sheku D. Kamara', 'Approved'])).lastInsertRowid,
    };

    // 4. Staff Users
    const userSql = 'INSERT INTO users (email, password_hash, full_name, role, phone, faculty_id, organization_id) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const adminId = (await tx.execute(userSql, ['admin@limkokwing.edu.sl', demoPass, 'Dr. Abdulai Conteh', 'admin', '+232 76 100 001', fictId, null])).lastInsertRowid;
    const coordId = (await tx.execute(userSql, ['coordinator@limkokwing.edu.sl', demoPass, 'Aminata Kargbo', 'coordinator', '+232 76 100 002', fictId, null])).lastInsertRowid;

    const mentor1Id = (await tx.execute(userSql, ['mentor1@limkokwing.edu.sl', demoPass, 'Ing. Sheku Dinneh Kamara', 'mentor', '+232 76 200 101', fictId, null])).lastInsertRowid;
    const mentor2Id = (await tx.execute(userSql, ['mentor2@limkokwing.edu.sl', demoPass, 'Sheik Umar Kanu', 'mentor', '+232 78 200 102', fictId, null])).lastInsertRowid;
    const mentor3Id = (await tx.execute(userSql, ['mentor3@limkokwing.edu.sl', demoPass, 'Hawa Mansaray', 'mentor', '+232 79 200 103', fbmId, null])).lastInsertRowid;

    const supOrangeId = (await tx.execute(userSql, ['supervisororange-sl@gmail.com', demoPass, 'Mohamed Turay', 'supervisor', '+232 76 600 105', null, orgs.orange])).lastInsertRowid;
    const supRcbId = (await tx.execute(userSql, ['supervisorrokelbank@gmail.com', demoPass, 'Isatu Koroma', 'supervisor', '+232 76 611 225', null, orgs.rcb])).lastInsertRowid;
    const supDstiId = (await tx.execute(userSql, ['supervisordsti@gmail.com', demoPass, 'Alusine Sesay', 'supervisor', '+232 78 400 315', null, orgs.dti])).lastInsertRowid;
    const supSaloneId = (await tx.execute(userSql, ['supervisorsalonetech@gmail.com', demoPass, 'Mariama Bangura', 'supervisor', '+232 77 320 455', null, orgs.saloneTech])).lastInsertRowid;

    // 5. 12 Realistic Fictional Sierra Leonean Students
    const studentDefs = [
      { email: 'leslie.macauley@gmail.com', name: 'Leslie M. Macauley', no: '905001001', prog: bscSeId, credits: 96, gpa: 3.68, prob: 0, fund: 'Scholarship', addr: '18 Spur Road, Wilberforce, Freetown', org: orgs.dti, track: 'External', mentor: mentor1Id, sup: supDstiId, supName: 'Alusine Sesay', supPos: 'Lead Systems Architect', roleTitle: 'Junior Systems Analyst Intern', dept: 'Digital Public Infrastructure', status: 'Active', weeks: 8 },
      { email: 'fatmata.jalloh@gmail.com', name: 'Fatmata Jalloh', no: '905001002', prog: bscSeId, credits: 92, gpa: 3.45, prob: 0, fund: 'Government grant', addr: '42 Lumley Beach Road, Freetown', org: orgs.orange, track: 'External', mentor: mentor1Id, sup: supOrangeId, supName: 'Mohamed Turay', supPos: 'Network Operations Lead', roleTitle: 'Software & API Intern', dept: 'Digital Services', status: 'Completed', weeks: 12 },
      { email: 'ibrahim.sillah@gmail.com', name: 'Ibrahim Sillah', no: '905001003', prog: bscBitId, credits: 88, gpa: 3.12, prob: 0, fund: 'Self-sponsored', addr: '9 Kissy Road, East End, Freetown', org: orgs.rcb, track: 'External', mentor: mentor2Id, sup: supRcbId, supName: 'Isatu Koroma', supPos: 'IT Audit Manager', roleTitle: 'Database & BI Intern', dept: 'Information Systems', status: 'Completed', weeks: 12 },
      { email: 'kadiatu.kamara@gmail.com', name: 'Kadiatu Kamara', no: '905001004', prog: bscSeId, credits: 84, gpa: 2.95, prob: 0, fund: 'Self-sponsored', addr: '5 Regent Road, Hill Station, Freetown', org: orgs.saloneTech, track: 'External', mentor: mentor2Id, sup: supSaloneId, supName: 'Mariama Bangura', supPos: 'Engineering Manager', roleTitle: 'Full-Stack Developer Intern', dept: 'Web Engineering', status: 'Active', weeks: 6 },
      { email: 'samuel.koker@gmail.com', name: 'Samuel Koker', no: '905001005', prog: dipItId, credits: 80, gpa: 2.65, prob: 0, fund: 'Loan', addr: '21 Congo Cross, Freetown', org: orgs.leapHub, track: 'In-house', mentor: mentor1Id, sup: supDstiId, supName: 'Ing. Sheku D. Kamara', supPos: 'LEAP Hub Mentor', roleTitle: 'Campus Accelerator Developer', dept: 'LEAP Product Studio', status: 'Active', weeks: 5 },
      { email: 'zainab.sesay@gmail.com', name: 'Zainab Sesay', no: '905001006', prog: baBmId, credits: 90, gpa: 3.30, prob: 0, fund: 'Scholarship', addr: '12 Aberdeen Road, Freetown', org: orgs.rcb, track: 'External', mentor: mentor3Id, sup: supRcbId, supName: 'Isatu Koroma', supPos: 'Operations Lead', roleTitle: 'Retail Banking Intern', dept: 'Customer Operations', status: 'Active', weeks: 5 },
      { email: 'abubakarr.koroma@gmail.com', name: 'Abubakarr Koroma', no: '905001007', prog: bscBitId, credits: 82, gpa: 2.40, prob: 0, fund: 'Self-sponsored', addr: '33 Wellington Industrial Estate, Freetown', org: orgs.orange, track: 'External', mentor: mentor2Id, sup: supOrangeId, supName: 'Mohamed Turay', supPos: 'Infrastructure Manager', roleTitle: 'IT Support Intern', dept: 'Enterprise Support', status: 'Completed', weeks: 12, failCase: true },
      { email: 'mariatu.fofanah@gmail.com', name: 'Mariatu Fofanah', no: '905001008', prog: bscSeId, credits: 86, gpa: 3.18, prob: 0, fund: 'Government grant', addr: '7 Murray Town, Freetown', org: orgs.ayv, track: 'External', mentor: mentor1Id, sup: supSaloneId, supName: 'Sahr Musa', supPos: 'Digital Media Director', roleTitle: 'Web & Media Tech Intern', dept: 'Digital Broadcasting', status: 'Pending', weeks: 0 },
      { email: 'david.mansaray@gmail.com', name: 'David Mansaray', no: '905001009', prog: dipItId, credits: 78, gpa: 2.15, prob: 0, fund: 'Self-sponsored', addr: '15 Brookfields, Freetown', org: orgs.leapHub, track: 'In-house', mentor: mentor2Id, sup: supDstiId, supName: 'Sheik Umar Kanu', supPos: 'LEAP Hub Supervisor', roleTitle: 'In-house QA & Support Intern', dept: 'LEAP Hub', status: 'Approved', weeks: 0 },
      { email: 'hassan.tarawally@gmail.com', name: 'Hassan Tarawally', no: '905001010', prog: bscSeId, credits: 64, gpa: 2.85, prob: 0, fund: 'Self-sponsored', addr: '28 Fourah Bay Road, Freetown', ineligible: true },
      { email: 'binta.bah@gmail.com', name: 'Binta Bah', no: '905001011', prog: baBmId, credits: 81, gpa: 1.78, prob: 0, fund: 'Loan', addr: '11 Calaba Town, Freetown', ineligible: true },
      { email: 'joseph.kallon@gmail.com', name: 'Joseph Kallon', no: '905001012', prog: bscBitId, credits: 80, gpa: 2.05, prob: 1, fund: 'Self-sponsored', addr: '44 Goderich Street, Freetown', ineligible: true },
    ];

    const sampleTasks = [
      'Reviewed system requirements with host team and mapped entity relationships for internal tracker.',
      'Configured local test environment, verified database migrations, and documented setup steps.',
      'Built responsive form validation views and tested input edge cases with supervisor feedback.',
      'Assisted IT support desk with network diagnostics and logged resolved tickets in the register.',
      'Prepared weekly progress brief and presented sprint deliverables during the Friday team stand-up.',
    ];
    const sampleSkills = [
      'SQL normalisation, ER modelling, Git branching',
      'Express routing, server-side validation, SQLite indexing',
      'Client requirements interviewing, technical documentation',
      'Security testing, role-based access control verification',
      'Team communication, sprint reporting, workplace etiquette',
    ];

    let logsCount = 0;

    for (const s of studentDefs) {
      const uid = (await tx.execute(userSql, [s.email, demoPass, s.name, 'student', '+232 76 300 ' + s.no.slice(-3), s.prog === baBmId ? fbmId : fictId, null])).lastInsertRowid;
      const sid = (await tx.execute(
        'INSERT INTO students (user_id, student_no, programme_id, credits_completed, gpa, on_probation, funding_status, permanent_address, postal_address) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [uid, s.no, s.prog, s.credits, s.gpa, s.prob, s.fund, s.addr, 'P.O. Box 104, Freetown']
      )).lastInsertRowid;

      if (s.ineligible) continue;

      const isApproved = s.status !== 'Pending';
      const pid = (await tx.execute(`
        INSERT INTO placements (student_id, organization_id, track, placement_choice, position_title, department,
          mentor_id, supervisor_id, supervisor_name, supervisor_position, start_date, end_date, motivation, status,
          coordinator_comment, approved_by, approved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        sid, s.org, s.track, s.track === 'In-house' ? 'Committee' : 'Own',
        s.roleTitle, s.dept, s.mentor, s.sup, s.supName, s.supPos,
        semesterStart, semesterEnd,
        `Seeking practical experience in ${s.dept} aligned with my degree programme.`,
        s.status,
        isApproved ? 'Eligibility verified. Placement approved for Semester 8 LEAP.' : null,
        isApproved ? coordId : null,
        isApproved ? addDays(semesterStart, -5) + ' 10:00:00' : null,
      ])).lastInsertRowid;

      if (s.status === 'Active' || s.status === 'Completed') {
        const formSql = 'INSERT INTO forms (placement_id, form_code, data_json, status, submitted_by, submitted_at, certified_by, certified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
        await tx.execute(formSql, [pid, 'A2', JSON.stringify({ agreed_rules: true, student_name: s.name, student_no: s.no, signed_date: semesterStart }), 'Submitted', uid, semesterStart + ' 09:00:00', null, null]);
        await tx.execute(formSql, [pid, 'A3', JSON.stringify({ choice: s.track === 'In-house' ? 'Committee' : 'Own', acknowledged: true, signed_date: semesterStart }), 'Submitted', uid, semesterStart + ' 09:15:00', null, null]);
        await tx.execute(formSql, [pid, 'B', JSON.stringify({ commencing_date: semesterStart, certifier_name: s.supName, certifier_designation: s.supPos }), 'Certified', uid, addDays(semesterStart, 2) + ' 11:00:00', s.sup, addDays(semesterStart, 3) + ' 14:00:00']);
        await tx.execute(formSql, [pid, 'C', JSON.stringify({ host_supervisor: s.supName, designation: s.supPos, department: s.dept }), 'Submitted', uid, addDays(semesterStart, 4) + ' 15:00:00', null, null]);
      }

      if (s.weeks > 0) {
        const weeksToSeed = Math.min(s.weeks, 5);
        for (let w = 1; w <= weeksToSeed; w++) {
          const daysThisWeek = w === weeksToSeed ? 3 : 4;
          let weekHours = 0;
          const summaryParts = [];
          for (let d = 0; d < daysThisWeek; d++) {
            const logDate = addDays(semesterStart, (w - 1) * 7 + d);
            const isRecent = (s.status === 'Active' && w === weeksToSeed && d >= daysThisWeek - 2);
            const logStatus = isRecent ? (d === daysThisWeek - 1 ? 'Draft' : 'Submitted') : 'Approved';
            const hours = d === 4 ? 7.5 : 8.0;
            const task = sampleTasks[(w + d) % sampleTasks.length];
            const skill = sampleSkills[(w + d) % sampleSkills.length];
            await tx.execute(`
              INSERT INTO daily_logs (placement_id, log_date, week_no, hours_worked, tasks_performed, lessons_learned,
                skills_gained, progress_notes, challenges, own_performance, strengths, weaknesses, improvements,
                meeting_notes, status, supervisor_comment, signed_by, signed_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              pid, logDate, w, hours, task,
              'Applied classroom analysis techniques to live organisational workflows.',
              skill, `Week ${w} deliverable progressed on schedule.`,
              'Initial access permissions took a day to provision; escalated politely via supervisor.',
              'Completed assigned tasks accurately and asked clarifying questions early.',
              'Attention to detail and clear documentation.',
              'Need to estimate testing time more conservatively.',
              'Review test checklist before submitting pull requests.',
              d === 0 ? `Brief check-in with ${s.supName} on Week ${w} priorities.` : '',
              logStatus,
              logStatus === 'Approved' ? 'Good progress and punctual attendance. Signed off.' : null,
              logStatus === 'Approved' ? s.sup : null,
              logStatus === 'Approved' ? addDays(logDate, 1) + ' 16:30:00' : null,
            ]);
            weekHours += hours;
            summaryParts.push(task);
            logsCount++;
          }
          await tx.execute(
            'INSERT INTO weekly_summaries (placement_id, week_no, summary_text, total_hours, days_logged) VALUES (?, ?, ?, ?, ?)',
            [pid, w, `Week ${w} summary: ${summaryParts.slice(0, 2).join(' ')}`, weekHours, daysThisWeek]
          );
        }

        if (s.weeks >= 3) {
          await tx.execute(
            'INSERT INTO supervision_records (placement_id, mentor_id, record_type, week_no, record_date, method, notes, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [pid, s.mentor, 'Week3_Contact', 3, addDays(semesterStart, 18), 'Phone', `Spoke with ${s.supName} and ${s.name}. Intern has settled into ${s.dept} well.`, null]
          );
        }
        if (s.weeks >= 6) {
          const d1Scores = s.failCase
            ? { punctuality: 2, attitude: 2, initiative: 2, instructions: 2, quality: 2, knowledge: 2, communication: 2, teamwork: 2, conduct: 2, learning: 2 }
            : { punctuality: 5, attitude: 5, initiative: 4, instructions: 5, quality: 4, knowledge: 4, communication: 5, teamwork: 5, conduct: 5, learning: 5 };
          const d1Pct = s.failCase ? 40 : 92;
          await tx.execute(
            'INSERT INTO evaluations (placement_id, form_type, evaluator_id, scores_json, total_pct, is_adverse, comments) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [pid, 'D1', s.sup, JSON.stringify(d1Scores), d1Pct, s.failCase ? 1 : 0, s.failCase ? 'Frequent lateness and incomplete weekly logs. Improvement plan discussed.' : 'Strong technical aptitude and professional conduct at midpoint.']
          );
        }
        if (s.weeks >= 8) {
          await tx.execute(
            'INSERT INTO supervision_records (placement_id, mentor_id, record_type, week_no, record_date, method, notes, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [pid, s.mentor, 'Site_Visit', 8, addDays(semesterStart, 52), 'In person', `Visited ${s.name} on site. Observed workstation, reviewed daily log book, and held midpoint conference with ${s.supName}.`, s.failCase ? 4 : 9]
          );
        }
        if (s.status === 'Completed') {
          const evalSql = 'INSERT INTO evaluations (placement_id, form_type, evaluator_id, scores_json, total_pct, is_adverse, comments) VALUES (?, ?, ?, ?, ?, ?, ?)';
          const assessSql = `
            INSERT INTO assessments (placement_id, m1_form_d_pct, m1_self_eval_pct, m1_logbook_pct, m1_total_pct,
              m2_intro_pct, m2_org_pct, m2_position_pct, m2_difficulties_pct, m2_environment_pct, m2_evaluation_pct,
              m2_conclusion_pct, m2_layout_pct, m2_total_pct, overall_outcome, fail_reason, graded_by, graded_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `;
          if (s.failCase) {
            await tx.execute(evalSql, [pid, 'D2', s.sup, JSON.stringify({ punctuality: 2, attitude: 2, initiative: 2, instructions: 2, quality: 2, knowledge: 2, communication: 2, teamwork: 2, conduct: 2, learning: 2 }), 36, 1, 'Adverse evaluation: intern did not meet attendance or deliverable expectations.']);
            await tx.execute(evalSql, [pid, 'SELF', uid, JSON.stringify({ objectives: 3, theory: 3, skills: 3, time: 2, comms: 3, team: 3, conduct: 3, overall: 3 }), 58, 0, 'Faced personal time management challenges during the placement.']);
            await tx.execute(assessSql, [pid, 36, 58, 44, 42.2, 50, 48, 45, 50, 52, 46, 50, 48, 47.95, 'Fail', 'Adverse Form D2 evaluation (36%) and both modules below 50% pass mark.', s.mentor, addDays(semesterStart, 108) + ' 14:00:00']);
          } else {
            await tx.execute(evalSql, [pid, 'D2', s.sup, JSON.stringify({ punctuality: 5, attitude: 5, initiative: 5, instructions: 5, quality: 4, knowledge: 5, communication: 5, teamwork: 5, conduct: 5, learning: 5 }), 96, 0, 'Outstanding intern. Delivered production-ready work and demonstrated strong initiative.']);
            await tx.execute(evalSql, [pid, 'SELF', uid, JSON.stringify({ objectives: 5, theory: 4, skills: 5, time: 5, comms: 5, team: 5, conduct: 5, overall: 5 }), 95, 0, 'The placement bridged my COMP 217 design coursework with real enterprise engineering.']);
            await tx.execute(assessSql, [pid, 96, 95, 88, 91.9, 85, 84, 88, 80, 82, 86, 84, 88, 85.25, 'Pass', null, s.mentor, addDays(semesterStart, 108) + ' 11:30:00']);
          }
        }
      }
    }

    // 6. Initial Audit Trail entries
    const auditSql = 'INSERT INTO audit_logs (actor_user_id, actor_role, action, entity, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?)';
    await tx.execute(auditSql, [adminId, 'admin', 'SYSTEM_SEED', 'settings', null, 'Initialised Digital-Leap-Internship-Management-System reference and demonstration data.', '127.0.0.1']);
    await tx.execute(auditSql, [coordId, 'coordinator', 'PLACEMENT_APPROVED', 'placements', 1, 'Verified 96 credits and 3.68 GPA for Leslie M. Macauley; approved External placement at DSTI.', '127.0.0.1']);
    await tx.execute(auditSql, [mentor1Id, 'mentor', 'ASSESSMENT_GRADED', 'assessments', 1, 'Finalised Form E assessment for Fatmata Jalloh (Pass: M1 91.9%, M2 85.25%).', '127.0.0.1']);

    // 7. Tailored position-based bios & headlines for all seeded participants
    const allUsers = await tx.queryAll(`
      SELECT u.id, u.full_name, u.role, f.name AS faculty_name, o.name AS organization_name
      FROM users u
      LEFT JOIN faculties f ON f.id = u.faculty_id
      LEFT JOIN organizations o ON o.id = u.organization_id
    `);
    for (const u of allUsers) {
      let headline = '';
      let bio = '';
      let skills = '';
      let interests = '';
      let location = 'Freetown, Sierra Leone';

      if (u.role === 'admin') {
        headline = `System Administrator & Academic Management · ${u.faculty_name || 'LUCT'}`;
        bio = `${u.full_name} oversees platform governance, institutional analytics, and quality assurance for the Digital LEAP Internship Management System at Limkokwing University of Creative Technology, Sierra Leone.`;
        skills = 'Academic Governance, Quality Assurance, Institutional Analytics, Data Security, Policy Oversight';
        interests = 'Higher Education Innovation, Digital Transformation, Mentorship';
        location = 'Hill Station Campus, Freetown';
      } else if (u.role === 'coordinator') {
        headline = `LEAP Internship Coordinator · ${u.faculty_name || 'LUCT'}`;
        bio = `${u.full_name} coordinates the Limkokwing Entrepreneurship Acceleration Platform (LEAP) internship programme, verifying student eligibility, vetting host organisations, and matching Semester 8 interns with mentors and supervisors.`;
        skills = 'Internship Coordination, Industry Partnerships, Eligibility Verification, Student Advising, Programme Management';
        interests = 'Youth Employability, Entrepreneurship, Career Coaching';
        location = 'Hill Station Campus, Freetown';
      } else if (u.role === 'mentor') {
        headline = `Academic Supervisor (Mentor) · ${u.faculty_name || 'LUCT'}`;
        bio = `${u.full_name} serves as an Academic Supervisor (Mentor) in the ${u.faculty_name || 'University'}, guiding LEAP interns through Week 3 check-ins, Weeks 7–11 on-site visits, daily log book reviews, and Form E assessments.`;
        skills = 'Academic Supervision, Competency Assessment, Research Guidance, Systems Design, Technical Mentoring';
        interests = 'Applied Research, Student Development, Industry-Academia Collaboration';
        location = 'Hill Station Campus, Freetown';
      } else if (u.role === 'supervisor') {
        const pl = await tx.queryOne('SELECT supervisor_position FROM placements WHERE supervisor_id = ? LIMIT 1', [u.id]);
        headline = `${(pl && pl.supervisor_position) || 'Host Organisation Supervisor'} · ${u.organization_name || 'Partner Organisation'}`;
        bio = `${u.full_name} is a Host Organisation Supervisor at ${u.organization_name || 'a partner organisation'}, mentoring Limkokwing LEAP interns on real-world projects, signing off daily log books, and submitting Form D1 & D2 performance evaluations.`;
        skills = 'Workplace Supervision, Team Leadership, Performance Evaluation, Operational Delivery, Coaching';
        interests = 'Talent Development, Industry Innovation, Community Impact';
      } else if (u.role === 'student') {
        const stu = await tx.queryOne('SELECT s.id, p.name AS programme_name FROM students s JOIN programmes p ON p.id = s.programme_id WHERE s.user_id = ?', [u.id]);
        const pl = stu ? await tx.queryOne('SELECT pl.position_title, pl.department, o.name AS org_name FROM placements pl JOIN organizations o ON o.id = pl.organization_id WHERE pl.student_id = ? LIMIT 1', [stu.id]) : null;
        if (pl) {
          headline = `${pl.position_title} · ${pl.org_name}`;
          bio = `${u.full_name} is a ${stu.programme_name} student at Limkokwing University of Creative Technology, Sierra Leone, participating in LEAP as a ${pl.position_title} in ${pl.department} at ${pl.org_name}. Passionate about turning academic knowledge into practical impact.`;
          skills = 'Problem Solving, Documentation, Teamwork, Technical Communication, Project Delivery';
          interests = 'Digital Innovation, Continuous Learning, Professional Growth';
        } else {
          headline = `${(stu && stu.programme_name) || 'Undergraduate'} Student · Limkokwing University`;
          bio = `${u.full_name} is a ${(stu && stu.programme_name) || 'Limkokwing'} student preparing for work-integrated learning through the Digital LEAP Internship Management System and building core career skills.`;
          skills = 'Analytical Thinking, Communication, Teamwork, Digital Literacy';
          interests = 'Career Readiness, Technology & Innovation, Lifelong Learning';
        }
      }
      await tx.execute('UPDATE users SET headline = ?, bio = ?, skills = ?, interests = ?, location = ? WHERE id = ?', [headline, bio, skills, interests, location, u.id]);
    }

    return logsCount;
  });

  return { skipped: false, totalLogs };
}

if (require.main === module) {
  seedDatabase()
    .then(async (res) => {
      if (res.skipped) {
        console.log('Database already contains data. Run "npm run reset-db" to rebuild from scratch.');
      } else {
        console.log(`Seeded Digital-Leap-Internship-Management-System successfully (${res.totalLogs} daily log entries).`);
      }
      await closeDb();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await closeDb();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
